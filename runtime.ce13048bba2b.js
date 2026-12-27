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

const TARGET_TOLERANCE = 200 * 1024;
const withinTarget = (size, target) => Math.abs(size - target) <= TARGET_TOLERANCE;
function suggestBytes(width, height, type, original) {
  const mp = Math.max(0.1, (width * height) / 1e6);
  let kb;
  if (type === 'image/jpeg') {
    kb =
      mp <= 0.5
        ? 120
        : mp <= 1
          ? 180
          : mp <= 2
            ? 280
            : mp <= 4
              ? 450
              : mp <= 8
                ? 750
                : mp <= 12
                  ? 1050
                  : mp <= 20
                    ? 1500
                    : 2100;
  } else {
    kb =
      mp <= 0.5
        ? 180
        : mp <= 1
          ? 280
          : mp <= 2
            ? 450
            : mp <= 4
              ? 700
              : mp <= 8
                ? 1100
                : mp <= 12
                  ? 1550
                  : mp <= 20
                    ? 2200
                    : 3000;
  }
  const suggested = Math.max(50 * 1024, Math.min(kb * 1024, Math.round(original * 0.65)));
  return Math.min(original, suggested);
}
function quantizedCanvas(source, levels) {
  if (levels >= 256) return source;
  const c = createCanvas(source.width, source.height),
    x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(source, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height),
    a = d.data,
    scale = (levels - 1) / 255;
  for (let i = 0; i < a.length; i += 4) {
    a[i] = Math.round(a[i] * scale) / scale;
    a[i + 1] = Math.round(a[i + 1] * scale) / scale;
    a[i + 2] = Math.round(a[i + 2] * scale) / scale;
  }
  x.putImageData(d, 0, 0);
  return c;
}
async function encodeJpegTarget(canvas, target, onProgress) {
  const pixels = jpegPixels(canvas);
  const cache = new Map();
  const at = async (q) => {
    q = Math.max(1, Math.min(98, Math.round(q)));
    if (cache.has(q)) return cache.get(q);
    const b = await mozjpegAt(pixels, q);
    cache.set(q, b);
    onProgress?.(`正在试算 JPG 质量 ${q}% · ${formatBytes(b.size)}`);
    return b;
  };
  const samples = [];
  const record = async (q) => {
    const b = await at(q);
    const item = { q, size: b.size, blob: b };
    if (!samples.some((x) => x.q === q)) samples.push(item);
    return item;
  };
  const best = () =>
    samples.reduce((a, b) => (!a || Math.abs(a.size - target) > Math.abs(b.size - target) ? b : a), null);
  const pass = (item) => withinTarget(item.size, target);
  const probe = async (q) => {
    const item = await record(q);
    return pass(item) ? item : null;
  };
  let hit = await probe(75);
  if (hit) return { blob: hit.blob, label: 'MozJPEG 75%', quality: 75, fits: true, tolerance: true };
  const high = await record(98);
  if (pass(high)) return { blob: high.blob, label: 'MozJPEG 98%', quality: 98, fits: true, tolerance: true };
  const low = await record(1);
  if (pass(low)) return { blob: low.blob, label: 'MozJPEG 1%', quality: 1, fits: true, tolerance: true };
  let lo = 1,
    hi = 98;
  for (let i = 0; i < 6 && lo < hi; i++) {
    const ordered = [...samples].sort((a, b) => a.q - b.q),
      a = ordered[0],
      b = ordered.at(-1);
    let q =
      b.size !== a.size
        ? Math.round(a.q + ((target - a.size) * (b.q - a.q)) / (b.size - a.size))
        : Math.round((lo + hi) / 2);
    q = Math.max(lo + 1, Math.min(hi - 1, q));
    if (samples.some((x) => x.q === q)) q = Math.round((lo + hi) / 2);
    const item = await record(q);
    if (pass(item)) return { blob: item.blob, label: `MozJPEG ${q}%`, quality: q, fits: true, tolerance: true };
    if (item.size > target) hi = q - 1;
    else lo = q + 1;
  }
  const item = best();
  return {
    blob: item.blob,
    label: `MozJPEG ${item.q}%`,
    quality: item.q,
    fits: item.size <= target,
    tolerance: withinTarget(item.size, target),
  };
}
async function encodePngTarget(canvas, target, onProgress, checkCurrent) {
  const cache = new Map();
  const ensureBlob = (result) => {
    const blob = result?.blob ?? result;
    if (!(blob instanceof Blob))
      throw new TypeError(`PNG 编码结果不是 Blob: ${Object.prototype.toString.call(blob)}`);
    return blob;
  };
  const at = async (levels) => {
    levels = Math.max(2, Math.min(256, Math.round(levels)));
    if (cache.has(levels)) return cache.get(levels);
    const qc = quantizedCanvas(canvas, levels),
      raw = await toBlob(qc, 'image/png');
    checkCurrent();
    const optimized = await oxipng(raw, 3),
      b = optimized.size < raw.size ? optimized : raw;
    cache.set(levels, b);
    onProgress?.(`正在试算 PNG ${levels} 级颜色精度 · ${formatBytes(b.size)}`);
    return b;
  };
  const samples = [];
  const record = async (levels) => {
    const b = await at(levels);
    samples.push({ levels, size: b.size, blob: b });
    return samples.at(-1);
  };
  const bestOf = () =>
    samples.reduce(
      (best, item) => (!best || Math.abs(item.size - target) < Math.abs(best.size - target) ? item : best),
      null,
    );
  const nextProbe = (lo, hi) => {
    const used = new Set(samples.map((item) => item.levels));
    const midpoint = () => {
      for (let distance = 0; distance <= hi - lo; distance++) {
        const a = Math.floor((lo + hi) / 2) - distance,
          b = Math.floor((lo + hi) / 2) + distance;
        if (a > lo && a < hi && !used.has(a)) return a;
        if (b > lo && b < hi && !used.has(b)) return b;
      }
      return Math.max(lo + 1, Math.min(hi - 1, Math.floor((lo + hi) / 2)));
    };
    const ordered = samples.slice(-2);
    if (ordered.length === 2) {
      const [a, b] = ordered[0].levels < ordered[1].levels ? ordered : [ordered[1], ordered[0]];
      if (b.size !== a.size) {
        const predicted = a.levels + ((target - a.size) * (b.levels - a.levels)) / (b.size - a.size),
          candidate = Math.round(predicted);
        if (Number.isFinite(candidate) && candidate > lo && candidate < hi && !used.has(candidate))
          return candidate;
      }
    }
    return midpoint();
  };
  const full = await record(256);
  if (withinTarget(full.size, target))
    return { blob: ensureBlob(full), label: 'PNG 高保真 + OxiPNG', levels: 256, fits: true, tolerance: true };
  const minimum = await record(2);
  if (withinTarget(minimum.size, target))
    return {
      blob: ensureBlob(minimum),
      label: 'PNG 最低颜色精度 + OxiPNG',
      levels: 2,
      fits: true,
      tolerance: true,
    };
  let left = 2,
    right = 256;
  for (let i = 0; i < 9; i++) {
    const levels = nextProbe(left, right),
      sample = await record(levels),
      best = bestOf();
    if (withinTarget(sample.size, target))
      return {
        blob: ensureBlob(sample),
        label: `PNG ${levels} 级颜色精度 + OxiPNG`,
        levels,
        fits: true,
        tolerance: true,
      };
    if (sample.size > target) right = Math.min(right - 1, levels - 1);
    else left = Math.max(left + 1, levels + 1);
    if (left >= right) break;
  }
  const best = bestOf();
  return {
    blob: ensureBlob(best),
    label: `PNG ${best.levels} 级颜色精度 + OxiPNG`,
    levels: best.levels,
    fits: best.size <= target,
    tolerance: withinTarget(best.size, target),
  };
}
async function encodeOriginalQuality(canvas, type) {
  if (type === 'image/jpeg') return mozjpegAt(jpegPixels(canvas), 98);
  return toBlob(canvas, 'image/png');
}
function imageWorkbench(root) {
  root.innerHTML = `<div class="image-studio pro-image-workbench" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:18px;align-items:start">
  <section class="studio-panel pro-controls">
    <label class="drop-zone" for="f"><span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持 JPG、PNG、WebP，WebP 默认转为 PNG</small><input id="f" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <div class="pro-section"><div class="target-section-heading"><h3>图片尺寸修改</h3><label class="check-row target-edit-toggle"><input id="editDimension" type="checkbox" checked> 启用编辑</label></div><div class="target-edit-body"><fieldset id="dimensionFields" class="dimension-edit-fields"><div class="control-grid dimension-control-grid"><label class="dimension-label">宽度<input id="w" type="number" min="1"></label><label class="dimension-label">高度<input id="h" type="number" min="1"></label><label class="check-row ratio-inline"><input id="lock" type="checkbox" checked> 锁定比例</label></div><div class="dimension-edit-lock">启用编辑后可修改图片尺寸</div></fieldset></div></div>
    <div class="pro-section compact-edit-section target-section"><div class="target-section-heading"><h3>图片压缩</h3><label class="check-row target-edit-toggle"><input id="editCompress" type="checkbox" checked> 启用编辑</label></div><div class="target-edit-body"><fieldset id="compressFields" class="target-edit-fields"><div class="compress-inline-row"><label>期望文件大小<div class="inline-fields"><input id="target" type="number" min="1"><select id="unit"><option value="1024">KB</option><option value="1048576">MB</option></select></div></label><button id="recommended" class="secondary">恢复建议值</button></div><div id="hint" class="target-hint"></div><small class="target-policy">压缩结果将控制在目标文件大小 ±200 KB 范围内</small><div class="target-edit-lock">启用编辑后可设置期望文件大小并进行体积压缩</div></fieldset></div></div>
    <div class="pro-section compact-edit-section target-section"><div class="target-section-heading"><h3>更改格式</h3><label class="check-row target-edit-toggle"><input id="editFormat" type="checkbox"> 启用编辑</label></div><div class="target-edit-body"><fieldset id="formatFields" class="target-edit-fields"><div class="control-grid format-control-grid"><label>输出格式<select id="type"><option value="same">保持 JPG 或 PNG（WebP 转 PNG）</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><div class="target-edit-lock">启用编辑后可选择输出格式</div></fieldset></div></div>
    <div class="actions"><button id="go" class="primary" disabled>开始处理</button><button id="reset" class="secondary">重置参数</button></div><div id="actionStatus" class="pro-action-status">请先选择图片</div>
  </section><section class="studio-panel pro-preview-panel"><div class="studio-heading"><div><h3>处理后结果</h3><p id="sum">请选择图片</p></div></div><div id="out" class="pro-preview empty-state">生成后可预览</div><div id="rm" class="target-result-meta"></div><button id="dl" class="secondary hidden">下载结果</button></section></div>`;
  const q = (s) => root.querySelector(s);
  let file,
    img,
    ratio = 1,
    out,
    name,
    url,
    recommendedBytes = 0,
    run = 0,
    targetManuallySet = false;
  const dimensionEditing = () => q('#editDimension').checked;
  const compressionEditing = () => q('#editCompress').checked;
  const formatEditing = () => q('#editFormat').checked;
  const selectedType = () => (formatEditing() && q('#type').value !== 'same' ? q('#type').value : mimeOf(file));
  const syncEditState = () => {
    const sync = (toggle, fields, label) => {
      fields.disabled = !toggle.checked;
      toggle
        .closest('label')
        .setAttribute('aria-label', toggle.checked ? '已启用编辑' : `启用编辑后可编辑${label}`);
    };
    sync(q('#editDimension'), q('#dimensionFields'), '图片尺寸');
    sync(q('#editCompress'), q('#compressFields'), '图片压缩');
    sync(q('#editFormat'), q('#formatFields'), '更改格式');
  };
  const syncActionState = () => {
    const ready = !!img && !!file;
    q('#go').disabled = !ready;
    q('#actionStatus').textContent = ready ? '参数已就绪，点击开始处理' : '请先选择图片';
  };
  const invalidate = () => {
    run++;
    setResult(root, null);
    out = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    q('#dl').classList.add('hidden');
    q('#rm').innerHTML = '';
    if (img) {
      q('#sum').innerHTML = '参数已修改 · <span class="target-stale">请重新生成处理结果</span>';
    }
    if (q('#out')) {
      q('#out').className = 'pro-preview empty-state';
      q('#out').textContent = '参数修改后请重新生成';
    }
    syncActionState();
  };

  const setTarget = (bytes) => setTargetInput(root, bytes);
  const exportDimensions = () => dimensionEditing()
    ? [Number(q('#w').value), Number(q('#h').value)]
    : [img.naturalWidth, img.naturalHeight];
  const updateSuggestion = () => {
    if (!file || !img) return;
    recommendedBytes = suggestBytes(...exportDimensions(), selectedType(), file.size);
    if (!targetManuallySet) setTarget(recommendedBytes);
    q('#hint').textContent =
      `建议目标：${formatBytes(recommendedBytes)}。${targetManuallySet ? '当前已保留你的手动目标；点击“恢复建议值”可重新跟随尺寸变化。' : '修改尺寸或格式后会自动更新期望文件大小。'}`;
  };
  const reset = () => {
    if (!img) return;
    targetManuallySet = false;
    q('#w').value = img.naturalWidth;
    q('#h').value = img.naturalHeight;
    q('#type').value = 'same';
    updateSuggestion();
  };
  root.addEventListener(
    'dispose',
    () => {
      run++;
      if (url) URL.revokeObjectURL(url);
    },
    { once: true },
  );
  const accepts = (file) => /^image\/(jpeg|png|webp)$/.test(file.type);
  bindImageInput(
    root,
    (selected, image) => {
      checkDimensions(image.naturalWidth, image.naturalHeight);
      file = selected;
      img = image;
      ratio = img.naturalWidth / img.naturalHeight;
      reset();
      q('#sum').textContent = '图片已载入，可开始处理';
      syncActionState();
    },
    () => {
      img = null;
      file = null;
      invalidate();
      q('#sum').textContent = '请选择图片';
      q('#out').textContent = '生成后可预览';
      q('#hint').textContent = '';
      recommendedBytes = 0;
    },
    (message) => (q('#sum').textContent = message),
    accepts,
  );
  q('#w').oninput = () => {
    if (q('#lock').checked) q('#h').value = Math.round((+q('#w').value || 1) / ratio);
    updateSuggestion();
    invalidate();
  };
  q('#h').oninput = () => {
    if (q('#lock').checked) q('#w').value = Math.round((+q('#h').value || 1) * ratio);
    updateSuggestion();
    invalidate();
  };
  syncEditState();
  syncActionState();
  q('#editDimension').onchange = () => {
    syncEditState();
    updateSuggestion();
    invalidate();
  };
  q('#editCompress').onchange = () => {
    syncEditState();
    if (compressionEditing()) updateSuggestion();
    invalidate();
  };
  q('#editFormat').onchange = () => {
    syncEditState();
    updateSuggestion();
    invalidate();
  };
  q('#type').onchange = () => {
    invalidate();
    updateSuggestion();
  };
  q('#target').oninput = () => {
    targetManuallySet = true;
    invalidate();
  };
  q('#unit').onchange = () => {
    targetManuallySet = true;
    invalidate();
  };
  q('#recommended').onclick = () => {
    if (recommendedBytes) {
      targetManuallySet = false;
      setTarget(recommendedBytes);
      updateSuggestion();
      invalidate();
    }
  };
  q('#reset').onclick = () => {
    reset();
    invalidate();
  };
  bindImageDrop(q('.drop-zone'), q('#f'), (files) => {
    const selected = files.find(accepts);
    if (!selected) {
      q('#f').dispatchEvent(new CustomEvent('file-rejected', { detail: '请拖入 JPG、PNG 或 WebP 图片' }));
    }
    return selected ? [selected] : [];
  });
  q('#go').onclick = async () => {
    if (!img || !file) return toast('请选择图片');
    invalidate();
    const type = selectedType(),
      target = Math.max(1024, (+q('#target').value || 1) * (+q('#unit').value || 1024));
    const current = run;
    const compress = compressionEditing();
    q('#out').className = 'pro-preview';
    q('#out').textContent = compress ? '正在根据目标体积试算…' : '正在生成高质量结果…';
    q('#rm').innerHTML = '';
    q('#go').disabled = true;
    q('#dl').classList.add('hidden');
    // An in-flight encoder cannot be interrupted. Stop before starting the next expensive step.
    const checkCurrent = () => {
      if (current !== run) throw new DOMException('参数已修改', 'AbortError');
    };
    const progress = (message) => {
      checkCurrent();
      q('#out').textContent = message;
    };
    try {
      const [w, h] = exportDimensions();
      checkDimensions(w, h);
      const c = createCanvas(w, h);
      const x = c.getContext('2d');
      if (!x) throw new Error('无法创建画布，请缩小图片后重试');
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, w, h);
      const result = compress
        ? type === 'image/jpeg'
          ? await encodeJpegTarget(c, target, progress)
          : await encodePngTarget(c, target, progress, checkCurrent)
        : {
            blob: await encodeOriginalQuality(c, type),
            label: type === 'image/jpeg' ? 'MozJPEG 98%' : 'PNG 原始质量',
            fits: false,
            tolerance: false,
          };
      if (current !== run) return;
      out = result.blob;
      name = `${safe(file.name)}-target.${extOf(out)}`;
      url = URL.createObjectURL(out);
      q('#out').innerHTML = `<img src="${url}" alt="处理结果">`;
      const delta = out.size - target,
        within = withinTarget(out.size, target),
        status = !compress
          ? '未启用体积压缩'
          : within
            ? '误差在 200 KB 内，已通过'
            : result.fits
              ? '已达到且未超过目标'
              : '固定尺寸下无法压到目标';
      q('#rm').innerHTML =
        `<strong>${c.width}×${c.height} · ${formatBytes(out.size)}</strong><span>目标：${formatBytes(target)} · 差值：${delta >= 0 ? '+' : ''}${formatBytes(Math.abs(delta))}</span><span>${result.label} · ${status}</span>`;
      q('#sum').textContent =
        `原图 ${formatBytes(file.size)} → 结果 ${formatBytes(out.size)} · 减少 ${Math.max(0, Math.round((1 - out.size / file.size) * 100))}%`;
      q('#dl').classList.remove('hidden');
      setResult(root, out);
    } catch (e) {
      if (current !== run) return;
      q('#out').className = 'pro-preview empty-state';
      q('#out').textContent = `处理失败：${e.message}`;
    } finally {
      if (current === run) syncActionState();
    }
  };
  q('#dl').onclick = () => out && download(name, out);
}

return {
"image-workbench":{...{"id":"image-workbench","name":"专业图片工作台","cat":"图片工具","icon":"🖼"},render:imageWorkbench}
};
};
