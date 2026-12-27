'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {
const safe = (n) => (n || 'image').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-');
const extOf = (blob) => {
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[blob.type];
  if (!extension) throw new Error('无法识别导出格式，请更换格式后重试');
  return extension;
};
const MAX_SIDE = 12000;
const MAX_PIXELS = 24_000_000;
const mimeOf = (f) => (f?.type === 'image/jpeg' ? 'image/jpeg' : 'image/png');
function checkDimensions(w, h) {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1)
    throw new Error('宽度和高度必须为正整数');
  if (w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_PIXELS)
    throw new Error('图片过大，请缩小至单边不超过 12000 像素、总计不超过 2400 万像素后重试');
}
const createCanvas = (w, h) => {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  checkDimensions(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const toBlob = (c, t, q, message = '图片导出失败') =>
  new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(message))), t, q));
async function oxipng(blob, level = 3) {
  const m = await import('./vendor/oxipng/index.js?v=20260804-2');

  const out = await m.optimizePngBuffer(await blob.arrayBuffer(), {
    level,
    interlace: false,
    optimiseAlpha: false,
  });
  return new Blob([out], { type: 'image/png' });
}
const jpegPixels = (canvas) =>
  canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
async function mozjpegAt(data, quality, trellis = true) {
  const m = await import('./vendor/jsquash-browser/jpeg.js?v=3');
  const out = await m.default(data, {
    quality: Math.max(1, Math.min(100, Math.round(quality))),
    progressive: true,
    optimize_coding: true,
    ...(trellis && {
      quant_table: 3,
      trellis_multipass: true,
      trellis_opt_zero: true,
      trellis_opt_table: true,
      trellis_loops: 2,
      auto_subsample: true,
    }),
  });
  return new Blob([out], { type: 'image/jpeg' });
}
const setTargetInput = (root, bytes) => {
  const target = root.querySelector('#target'),
    unit = root.querySelector('#unit');
  if (bytes >= 1048576) {
    unit.value = '1048576';
    target.value = (bytes / 1048576).toFixed(2);
  } else {
    unit.value = '1024';
    target.value = Math.max(1, Math.round(bytes / 1024));
  }
};

async function loadImageFile(file, message = '图片读取失败') {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error(message));
      img.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function encode(canvas, type) {
  if (type === 'image/jpeg') return mozjpegAt(jpegPixels(canvas), 95);
  const raw = await toBlob(canvas, 'image/png'),
    optimized = await oxipng(raw);
  return optimized.size < raw.size ? optimized : raw;
}
async function cropJpeg(canvas) {
  try {
    return await mozjpegAt(jpegPixels(canvas), 95, false);
  } catch {
    return toBlob(canvas, 'image/jpeg', 0.98);
  }
}

// Selection can change before decoding completes. Only the current selection may paint.
function bindImageInput(root, onReady, invalidate, onError = toast, accepts = () => true) {
  const input = root.querySelector('#f');
  let selection = 0;
  input.addEventListener('file-rejected', () => {
    selection++;
    invalidate();
  });
  input.onchange = async () => {
    const current = ++selection;
    const file = input.files[0];
    const isCurrent = () => root.isConnected && current === selection && input.files[0] === file;
    invalidate();
    if (!file) return;
    if (!accepts(file)) {
      input.dispatchEvent(new CustomEvent('file-rejected', { detail: '请选择 JPG、PNG 或 WebP 图片' }));
      return;
    }
    try {
      const image = await loadImageFile(file);
      if (isCurrent()) await onReady(file, image, isCurrent);
    } catch (error) {
      if (isCurrent()) onError(error.message);
    }
  };
}

function bindImageDrop(zone, input, select) {
  for (const type of ['dragenter', 'dragover', 'dragleave', 'drop']) {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.classList.toggle('is-dragover', type === 'dragenter' || type === 'dragover');
      if (type !== 'drop') return;
      const files = select([...event.dataTransfer.files]);
      if (!files.length) return;
      const transfer = new DataTransfer();
      for (const file of files) transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
}

const stitchTool = (() => {
  const encode = (c, type, quality) => toBlob(c, type, quality, '图片导出失败，请更换格式或缩小尺寸');
  const MIN_TARGET_TOLERANCE = 10 * 1024;
  const MAX_TARGET_TOLERANCE = 200 * 1024;
  const targetTolerance = (target) =>
    Math.min(MAX_TARGET_TOLERANCE, Math.max(MIN_TARGET_TOLERANCE, Math.round(target * 0.08)));
  const withinTarget = (size, target) => Math.abs(size - target) <= targetTolerance(target);
  async function encodeLossyTarget(source, target, { type, min, max, label }, onProgress, isStale) {
    const pixels = type === 'image/jpeg' ? jpegPixels(source) : null;
    let low = min,
      high = max,
      bestUnder,
      best;
    for (let pass = 0; pass < 9 && low <= high; pass++) {
      const quality = pass === 0 ? Math.round((min + max) * 0.8) : Math.round((low + high) / 2),
        blob =
          type === 'image/jpeg' ? await mozjpegAt(pixels, quality) : await encode(source, type, quality / 100),
        sample = { quality, blob, size: blob.size };
      if (isStale()) return;
      onProgress(`正在试算 ${label} 质量 ${quality}% · ${formatBytes(sample.size)}`);
      if (!best || Math.abs(sample.size - target) < Math.abs(best.size - target)) best = sample;
      if (sample.size <= target && (!bestUnder || sample.quality > bestUnder.quality)) bestUnder = sample;
      if (withinTarget(sample.size, target))
        return { ...sample, label: `${label} ${quality}%`, fits: true, tolerance: true };
      if (sample.size > target) high = quality - 1;
      else low = quality + 1;
    }
    const result = bestUnder || best;
    return {
      ...result,
      label: `${label} ${result.quality}%`,
      fits: result.size <= target,
      tolerance: withinTarget(result.size, target),
    };
  }
  const encodeJpegTarget = (source, target, onProgress, isStale) =>
    encodeLossyTarget(source, target, { type: 'image/jpeg', min: 1, max: 98, label: 'MozJPEG' }, onProgress, isStale);
  const encodeWebpTarget = (source, target, onProgress, isStale) =>
    encodeLossyTarget(source, target, { type: 'image/webp', min: 1, max: 100, label: 'WebP' }, onProgress, isStale);
  async function encodePngTarget(source, target, onProgress, isStale) {
    const raw = await encode(source, 'image/png');
    if (isStale()) return;
    const optimized = await oxipng(raw);
    if (isStale()) return;
    const blob = optimized.size < raw.size ? optimized : raw;
    onProgress(`正在执行 PNG 无损优化 · ${formatBytes(blob.size)}`);
    return {
      blob,
      size: blob.size,
      label: 'PNG 无损 + OxiPNG',
      fits: blob.size <= target,
      tolerance: withinTarget(blob.size, target),
      lossless: true,
    };
  }

  function stitchTool(root) {
    root.innerHTML = `<div class="long-image-tool">
    <section class="studio-panel">
      <div class="stitch-section"><label class="drop-zone stitch-drop" id="drop"><span class="drop-icon">＋</span><strong>选择或拖入多张图片</strong><small>支持 JPG、PNG、WebP；图片只在当前浏览器处理</small><input id="files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div>
      <div class="stitch-section"><h3>图片顺序</h3><div id="list" class="stitch-list"><div class="stitch-note">添加图片后，可直接拖拽排序。</div></div></div>
      <div class="stitch-section"><h3>拼接设置</h3><div class="control-grid"><label>方向<select id="direction"><option value="vertical">纵向拼接</option><option value="horizontal">横向拼接</option></select></label><label id="sizeLabel">统一宽度<input id="size" type="number" min="1" max="12000" placeholder="默认按第一张图片"></label><label>图片间距<input id="gap" type="number" min="0" max="1000" value="0"></label><label>间距与背景色<input id="background" type="color" value="#ffffff"></label></div><p class="stitch-note">所有图片均按统一宽度或高度等比缩放，不会拉伸变形。PNG 可保留透明背景；导出 JPG 时将使用这里的背景色填充透明区域。</p></div>
      <div class="stitch-section"><h3>导出</h3><div class="control-grid"><label>格式<select id="format"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label></div></div>
      <div class="stitch-section"><div class="stitch-heading"><h3>图片压缩</h3><label class="check-row stitch-toggle"><input id="editCompress" type="checkbox" checked> 启用编辑</label></div><fieldset id="compressFields" class="stitch-compress-fields"><div class="stitch-compress-row"><label>期望文件大小<div class="inline-fields"><input id="target" type="number" min="1"><select id="unit"><option value="1024">KB</option><option value="1048576">MB</option></select></div></label><button id="recommended" type="button" class="secondary">恢复建议值</button></div><label class="stitch-scope-row">目标范围<select id="targetScope"><option value="total">全部分段总大小</option><option value="segment">每个分段文件</option></select></label><p id="targetHint" class="stitch-target-hint"></p><small id="targetToleranceHint"></small><div class="stitch-compress-lock">启用编辑后可设置期望文件大小并进行体积压缩</div></fieldset></div>
      <div class="stitch-section"><div class="actions"><button id="generate" class="primary" disabled>生成长图</button><button id="clear" class="secondary" disabled>清空图片</button></div><div id="status" class="stitch-status">请先添加至少两张图片</div></div>
    </section>
    <section class="studio-panel"><div class="studio-heading"><div><h3>拼接预览</h3><p id="summary">尚未添加图片</p></div></div><div id="preview" class="stitch-preview empty">生成后可预览</div><div id="result" class="stitch-result-list"></div><div id="outputActions" class="stitch-output-actions"></div></section>
  </div>`;
    const q = (s) => root.querySelector(s);
    let items = [],
      dragIndex = null,
      outputs = [],
      runId = 0,
      clearId = 0,
      pendingReads = 0,
      targetManuallySet = false;
    const invalidate = () => {
      setResult(root, null);
      ++runId;
      q('#generate').disabled = items.length < 2 || pendingReads > 0;
      q('#clear').disabled = !items.length && !pendingReads;
      outputs.forEach((output) => URL.revokeObjectURL(output.url));
      outputs = [];
      q('#result').innerHTML = '';
      q('#outputActions').innerHTML = '';
    };
    const setStatus = (text, error = false) => {
      q('#status').textContent = text;
      q('#status').classList.toggle('error', error);
    };
    const compressionEditing = () => q('#editCompress').checked;
    const targetBytes = () => Math.max(1024, (+q('#target').value || 1) * (+q('#unit').value || 1024));
    const targetScope = () => q('#targetScope').value;
    const syncCompressionState = () => {
      const enabled = compressionEditing();
      q('#compressFields').disabled = !enabled;
      if (enabled) updateSuggestion();
    };
    const dimensions = () => {
      const vertical = q('#direction').value === 'vertical',
        gap = Math.max(0, +q('#gap').value || 0);
      const fallback = items[0] && (vertical ? items[0].img.naturalWidth : items[0].img.naturalHeight);
      const requested = Math.max(1, Math.min(MAX_SIDE, +q('#size').value || fallback || 1));
      const entries = items.map((item) => {
        const sourceWidth = item.img.naturalWidth,
          sourceHeight = item.img.naturalHeight,
          scale = vertical ? requested / sourceWidth : requested / sourceHeight;
        return {
          ...item,
          width: Math.max(1, Math.round(sourceWidth * scale)),
          height: Math.max(1, Math.round(sourceHeight * scale)),
          x: 0,
          y: 0,
        };
      });
      // The canvas follows the actual rounded content edge, never a nominal target edge.
      const cross = vertical ? entries[0].width : entries[0].height;
      let cursor = 0;
      entries.forEach((item) => {
        if (vertical) {
          item.y = cursor;
          cursor += item.height + gap;
        } else {
          item.x = cursor;
          cursor += item.width + gap;
        }
      });
      const primary = Math.max(1, cursor - gap);
      return { vertical, entries, width: vertical ? cross : primary, height: vertical ? primary : cross, gap };
    };
    const renderList = () => {
      const list = q('#list');
      if (!items.length) {
        list.innerHTML = '<div class="stitch-note">添加图片后，可直接拖拽排序。</div>';
        return;
      }
      list.innerHTML = items
        .map(
          (item, index) =>
            `<article class="stitch-item" draggable="true" data-index="${index}"><img src="${item.url}" alt=""><div class="stitch-file"><b title="${esc(item.file.name)}">${esc(item.file.name)}</b><small>${item.img.naturalWidth} × ${item.img.naturalHeight} · ${formatBytes(item.file.size)}</small></div><div class="stitch-item-actions"><button class="stitch-icon" type="button" data-move="-1" title="上移" ${index ? '' : 'disabled'}>↑</button><button class="stitch-icon" type="button" data-move="1" title="下移" ${index < items.length - 1 ? '' : 'disabled'}>↓</button><button class="stitch-icon" type="button" data-remove title="移除">×</button></div></article>`,
        )
        .join('');
      list.querySelectorAll('.stitch-item').forEach((el) => {
        el.addEventListener('dragstart', () => {
          dragIndex = +el.dataset.index;
          el.classList.add('is-dragging');
        });
        el.addEventListener('dragend', () => {
          dragIndex = null;
          el.classList.remove('is-dragging');
        });
        el.addEventListener('dragover', (event) => event.preventDefault());
        el.addEventListener('drop', (event) => {
          event.preventDefault();
          const to = +el.dataset.index;
          if (dragIndex === null || dragIndex === to) return;
          const [item] = items.splice(dragIndex, 1);
          items.splice(to, 0, item);
          renderAll();
        });
      });
      list.querySelectorAll('[data-move]').forEach(
        (button) =>
          (button.onclick = () => {
            const from = +button.closest('[data-index]').dataset.index,
              to = from + +button.dataset.move;
            [items[from], items[to]] = [items[to], items[from]];
            renderAll();
          }),
      );
      list.querySelectorAll('[data-remove]').forEach(
        (button) =>
          (button.onclick = () => {
            const [removed] = items.splice(+button.closest('[data-index]').dataset.index, 1);
            URL.revokeObjectURL(removed.url);
            renderAll();
          }),
      );
    };
    const renderAll = () => {
      invalidate();
      renderList();
      const enough = items.length >= 2;
      if (!items.length) {
        q('#summary').textContent = '尚未添加图片';
        q('#preview').className = 'stitch-preview empty';
        q('#preview').textContent = '生成后可预览';
        setStatus('请先添加至少两张图片');
        return;
      }
      const d = dimensions(),
        pixels = d.width * d.height,
        segment = d.width > MAX_SIDE || d.height > MAX_SIDE || pixels > MAX_PIXELS;
      q('#summary').textContent =
        `${items.length} 张 · ${d.width} × ${d.height} · 原始画布约 ${formatBytes(pixels * 4)} 内存${segment ? ' · 将自动分段导出' : ''}`;
      q('#preview').className = 'stitch-preview empty';
      q('#preview').textContent = '参数已更新，点击生成长图';
      if (compressionEditing()) updateSuggestion();
      setStatus(
        enough ? (segment ? '尺寸较大，将自动分段导出 ZIP' : '参数已就绪，点击生成长图') : '至少添加两张图片',
      );
    };
    const estimatedTargetBytes = (d, type) => {
      const megapixels = Math.max(0.1, (d.width * d.height) / 1e6),
        bytesPerMegapixel = type === 'image/png' ? 900 * 1024 : type === 'image/webp' ? 220 * 1024 : 300 * 1024;
      return Math.max(100 * 1024, Math.round(megapixels * bytesPerMegapixel));
    };
    const updateSuggestion = () => {
      if (!items.length) return;
      const d = dimensions(),
        segments = buildSegments(d),
        totalEstimate = estimatedTargetBytes(d, q('#format').value),
        scope = targetScope();
      const recommendedBytes =
        scope === 'segment' && segments.length > 1
          ? Math.max(1024, Math.round(totalEstimate / segments.length))
          : totalEstimate;
      if (!targetManuallySet) setTargetInput(root, recommendedBytes);
      const target = targetBytes(),
        scopeText = segments.length > 1 ? (scope === 'total' ? '全部分段合计' : '每个分段文件') : '导出文件',
        basis =
          scope === 'segment' && segments.length > 1
            ? `总建议 ${formatBytes(totalEstimate)}，按平均每段估算`
            : `按最终 ${d.width} × ${d.height} 像素和 ${q('#format').value.replace('image/', '').toUpperCase()} 格式估算`;
      q('#targetHint').textContent =
        `建议目标：${formatBytes(recommendedBytes)}（${scopeText}）。${basis}。${targetManuallySet ? '当前已保留你的手动目标；点击“恢复建议值”可重新估算。' : '会随尺寸、格式和分段数更新。'}`;
      q('#targetToleranceHint').textContent =
        segments.length > 1 && scope === 'total'
          ? '每段按像素占比分配目标，并分别使用自适应误差（目标的 8%，最低 10 KB、最高 200 KB）。'
          : `压缩结果将控制在目标文件大小 ±${formatBytes(targetTolerance(target))} 范围内。`;
    };
    const addFiles = async (files) => {
      const accepted = [...files].filter((file) => /^image\/(jpeg|png|webp)$/.test(file.type));
      if (!accepted.length) {
        setStatus('请选择 JPG、PNG 或 WebP 图片', true);
        return;
      }
      const available = Math.max(0, 80 - items.length),
        selected = accepted.slice(0, available);
      if (!selected.length) {
        setStatus('最多可拼接 80 张图片', true);
        return;
      }
      const selection = clearId;
      ++pendingReads;
      invalidate();
      setStatus(`正在读取 ${selected.length} 张图片…`);
      const loaded = await Promise.allSettled(
        selected.map(async (file) => ({ file, img: await loadImageFile(file), url: URL.createObjectURL(file) })),
      );
      if (!root.isConnected || selection !== clearId) {
        for (const result of loaded) if (result.status === 'fulfilled') URL.revokeObjectURL(result.value.url);
        return;
      }
      --pendingReads;
      const failed = loaded.filter((result) => result.status === 'rejected').length;
      items.push(...loaded.filter((result) => result.status === 'fulfilled').map((result) => result.value));
      q('#files').value = '';
      renderAll();
      if (failed) setStatus(`${failed} 张图片无法读取，已跳过`, true);
      else if (accepted.length > selected.length) setStatus('最多可拼接 80 张图片，超出的图片未加入', true);
    };
    const drawPreview = (d) => {
      const scale = Math.min(1, 760 / Math.max(d.width, d.height));
      const c = createCanvas(Math.max(1, d.width * scale), Math.max(1, d.height * scale)),
        ctx = c.getContext('2d');
      if (q('#format').value !== 'image/png') {
        ctx.fillStyle = q('#background').value;
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.scale(scale, scale);
      d.entries.forEach((item) => ctx.drawImage(item.img, item.x, item.y, item.width, item.height));
      q('#preview').className = 'stitch-preview';
      q('#preview').innerHTML = '';
      q('#preview').append(c);
    };
    const buildSegments = (d) => {
      const primary = d.vertical ? d.height : d.width,
        cross = d.vertical ? d.width : d.height,
        limit = Math.max(1, Math.min(MAX_SIDE, Math.floor(MAX_PIXELS / cross))),
        segments = [];
      for (let start = 0; start < primary; start += limit)
        segments.push({ start, size: Math.min(limit, primary - start) });
      return segments;
    };
    const allocateSegmentTargets = (segments, d, total, scope) => {
      if (scope === 'segment' || segments.length === 1)
        return segments.map((segment) => ({ ...segment, target: total }));
      const cross = d.vertical ? d.width : d.height,
        totalPixels = cross * (d.vertical ? d.height : d.width);
      return segments.map((segment) => ({
        ...segment,
        target: Math.max(1, Math.round((total * (cross * segment.size)) / totalPixels)),
      }));
    };
    const generate = async () => {
      if (q('#generate').disabled) return;
      invalidate();
      const id = runId;
      const isStale = () => id !== runId || !root.isConnected;
      q('#generate').disabled = true;
      try {
        const d = dimensions(),
          cross = d.vertical ? d.width : d.height;
        if (cross > MAX_SIDE || cross > MAX_PIXELS)
          throw new Error(`拼接边为 ${cross}px，超出浏览器安全范围；请调小统一${d.vertical ? '宽度' : '高度'}`);
        drawPreview(d);
        const type = q('#format').value,
          encodeTarget =
            type === 'image/jpeg' ? encodeJpegTarget : type === 'image/png' ? encodePngTarget : encodeWebpTarget,
          compress = compressionEditing(),
          target = targetBytes(),
          scope = targetScope(),
          segments = allocateSegmentTargets(buildSegments(d), d, target, scope),
          base = `拼长图-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`;
        for (let index = 0; index < segments.length; index++) {
          const segment = segments[index],
            segmentTarget = segment.target,
            w = d.vertical ? d.width : segment.size,
            h = d.vertical ? segment.size : d.height,
            c = createCanvas(w, h),
            ctx = c.getContext('2d');
          if (type !== 'image/png') {
            ctx.fillStyle = q('#background').value;
            ctx.fillRect(0, 0, w, h);
          }
          if (d.vertical) ctx.translate(0, -segment.start);
          else ctx.translate(-segment.start, 0);
          d.entries.forEach((item) => ctx.drawImage(item.img, item.x, item.y, item.width, item.height));
          setStatus(
            compress
              ? `正在压缩第 ${index + 1}/${segments.length} 张…`
              : `正在生成第 ${index + 1}/${segments.length} 张…`,
          );
          const progress = (message) => setStatus(`${message} · 第 ${index + 1}/${segments.length} 张`);
          const result = compress
            ? await encodeTarget(c, segmentTarget, progress, isStale)
            : type === 'image/jpeg'
              ? { blob: await mozjpegAt(jpegPixels(c), 98), label: 'MozJPEG 98%', fits: false }
              : type === 'image/webp'
                ? { blob: await encode(c, type, 0.92), label: 'WebP 92%', fits: false }
                : { blob: await encode(c, type), label: 'PNG 原始质量', fits: false };
          const ext = extOf(result.blob);
          const name =
            segments.length === 1 ? `${base}.${ext}` : `${base}-${String(index + 1).padStart(2, '0')}.${ext}`;
          if (isStale()) return;
          outputs.push({
            name,
            blob: result.blob,
            url: URL.createObjectURL(result.blob),
            label: result.label,
            target: segmentTarget,
            compress,
            lossless: result.lossless,
            tolerance: result.tolerance,
          });
          await new Promise(requestAnimationFrame);
          if (isStale()) return;
        }
        const totalSize = outputs.reduce((sum, output) => sum + output.blob.size, 0),
          allocatedTarget = outputs.reduce((sum, output) => sum + output.target, 0),
          totalMeta =
            outputs.length > 1 && compress
              ? `<p class="stitch-note">分段合计：${formatBytes(totalSize)} · ${scope === 'total' ? '总目标' : '每段目标合计'} ${formatBytes(scope === 'total' ? target : allocatedTarget)} · 差值 ${totalSize - (scope === 'total' ? target : allocatedTarget) >= 0 ? '+' : ''}${formatBytes(Math.abs(totalSize - (scope === 'total' ? target : allocatedTarget)))}</p>`
              : '';
        q('#result').innerHTML =
          totalMeta +
          outputs
            .map((output, index) => {
              const delta = output.blob.size - output.target,
                status = !output.compress
                  ? '未启用体积压缩'
                  : output.tolerance
                    ? '误差在自适应范围内，已通过'
                    : output.lossless
                      ? output.blob.size <= output.target
                        ? 'PNG 无损优化，已小于目标'
                        : 'PNG 仅无损优化，未达到目标；改用 WebP/JPG 可继续压缩'
                      : output.blob.size <= output.target
                        ? '已低于目标，受质量档位限制'
                        : '最低质量仍高于目标';
              return `<button class="secondary" type="button" data-output="${index}">下载 ${esc(output.name)} · ${formatBytes(output.blob.size)}<span class="stitch-result-meta">${esc(output.label)} · ${status}${output.compress ? ` · 目标 ${formatBytes(output.target)}，差值 ${delta >= 0 ? '+' : ''}${formatBytes(Math.abs(delta))}` : ''}</span></button>`;
            })
            .join('');
        q('#result')
          .querySelectorAll('[data-output]')
          .forEach(
            (button) =>
              (button.onclick = () => {
                const output = outputs[+button.dataset.output];
                download(output.name, output.blob);
              }),
          );
        if (outputs.length > 1) {
          const files = await Promise.all(
            outputs.map(async (output) => ({
              name: output.name,
              data: new Uint8Array(await output.blob.arrayBuffer()),
            })),
          );
          if (isStale()) return;
          const zip = zipStore(files);
          const button = document.createElement('button');
          button.className = 'primary';
          button.type = 'button';
          button.textContent = '下载全部分段（ZIP）';
          button.onclick = () => download(`${base}.zip`, zip);
          q('#outputActions').append(button);
        }
        setResult(root, outputs.length === 1 ? outputs[0].blob : outputs.map(item => item.name).join('\n'));
        setStatus(outputs.length === 1 ? '生成完成，可下载结果' : '生成完成，长图已按尺寸自动分段');
      } catch (error) {
        if (!isStale()) setStatus(error.message || '生成失败，请缩小尺寸后重试', true);
      } finally {
        if (!isStale()) q('#generate').disabled = false;
      }
    };
    q('#files').onchange = (event) => addFiles(event.target.files);
    bindImageDrop(q('#drop'), q('#files'), (files) => files);
    root.addEventListener(
      'dispose',
      () => {
        items.forEach((item) => URL.revokeObjectURL(item.url));
        invalidate();
      },
      { once: true },
    );
    q('#clear').onclick = () => {
      ++clearId;
      pendingReads = 0;
      items.forEach((item) => URL.revokeObjectURL(item.url));
      items = [];
      renderAll();
    };
    q('#generate').onclick = generate;
    q('#editCompress').onchange = () => {
      syncCompressionState();
      renderAll();
    };
    function changeTarget(manual) {
      targetManuallySet = manual;
      invalidate();
      updateSuggestion();
      if (items.length >= 2) setStatus('参数已就绪，点击生成长图');
    }
    q('#target').oninput = q('#unit').onchange = () => changeTarget(true);
    q('#targetScope').onchange = q('#recommended').onclick = () => changeTarget(false);
    ['direction', 'size', 'gap', 'background', 'format'].forEach((id) =>
      q(`#${id}`).addEventListener(id === 'size' || id === 'gap' ? 'input' : 'change', () => {
        q('#sizeLabel').firstChild.textContent = q('#direction').value === 'vertical' ? '统一宽度' : '统一高度';
        renderAll();
      }),
    );
    syncCompressionState();
    renderAll();
  }

  return stitchTool;
})();

return {
"long-image-stitch":{...{"id":"long-image-stitch","name":"拼长图","cat":"图片工具","icon":"▤"},render:stitchTool}
};
};
