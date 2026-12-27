'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput}) => {
const safe = (n) => (n || 'image').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-');
const extOf = (f) => {
  const e = (f?.name?.match(/\.([^.]+)$/) || [])[1]?.toLowerCase();
  return e === 'jpeg' ? 'jpg' : e || 'png';
};
const mimeOf = (f) => (f?.type === 'image/jpeg' ? 'image/jpeg' : 'image/png');
const createCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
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
async function mozjpegAt(canvas, quality, trellis = true) {
  const m = await import('./vendor/jsquash-browser/jpeg.js?v=3');

  const data = canvas
    .getContext('2d', { willReadFrequently: true })
    .getImageData(0, 0, canvas.width, canvas.height);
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
  if (type === 'image/jpeg') return mozjpegAt(canvas, 95);
  const raw = await toBlob(canvas, 'image/png'),
    optimized = await oxipng(raw);
  return optimized.size < raw.size ? optimized : raw;
}
async function cropJpeg(canvas) {
  try {
    return await mozjpegAt(canvas, 95, false);
  } catch {
    return toBlob(canvas, 'image/jpeg', 0.98);
  }
}

// Selection can change before decoding completes. Only the current selection may paint.
function bindImageInput(root, onReady, invalidate, onError = toast) {
  const input = root.querySelector('#f');
  let selection = 0;
  input.onchange = async () => {
    const current = ++selection;
    const file = input.files[0];
    const isCurrent = () => root.isConnected && current === selection && input.files[0] === file;
    invalidate();
    if (!file) return;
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

const MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/avif': 'avif',
};

const setText = (node, text, state = '') => {
  node.textContent = text;
  node.dataset.state = state;
};
const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.readAsDataURL(file);
  });
const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('无法预览该图片'));
    image.src = url;
  });

function detectMime(bytes, binary) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (binary.slice(0, 6) === 'GIF87a' || binary.slice(0, 6) === 'GIF89a') return 'image/gif';
  if (binary.slice(0, 4) === 'RIFF' && binary.slice(8, 12) === 'WEBP') return 'image/webp';
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp';
  if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) return 'image/x-icon';
  if (binary.slice(4, 12) === 'ftypavif' || binary.slice(4, 12) === 'ftypavis') return 'image/avif';
  try {
    const head = new TextDecoder()
      .decode(bytes.slice(0, 1024))
      .replace(/^\uFEFF/, '')
      .trimStart();
    if (/^<\?xml[\s\S]*?<svg\b/i.test(head) || /^<svg\b/i.test(head)) return 'image/svg+xml';
  } catch {}
  return '';
}

function decodeBase64(value) {
  let source = String(value || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
  if (!source) throw new Error('请粘贴 Base64 或 Data URL');

  let declaredMime = '';
  const dataMatch = source.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,([\s\S]+)$/i);
  if (dataMatch) {
    declaredMime = (dataMatch[1] || '').toLowerCase();
    source = dataMatch[2];
  } else if (/^data:/i.test(source)) throw new Error('仅支持 Base64 编码的 Data URL');

  let payload = source.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (payload.length * 0.75 > MAX_FILE_BYTES) throw new Error('解码后的图片不能超过 40MB');
  while (payload.length % 4) payload += '=';

  let binary = '';
  try {
    binary = atob(payload);
  } catch {
    throw new Error('Base64 内容格式无效');
  }
  if (!binary.length) throw new Error('Base64 内容为空');

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  const detected = detectMime(bytes, binary);
  const mime = declaredMime.startsWith('image/') ? declaredMime : detected;
  if (!mime) throw new Error('无法识别图片格式，请使用包含 MIME 类型的 Data URL');
  if (!mime.startsWith('image/')) throw new Error('该 Base64 不是图片内容');

  const blob = new Blob([bytes], { type: mime });
  const normalizedPayload = btoa(binary);
  return { blob, mime, payload: normalizedPayload, dataUrl: `data:${mime};base64,${normalizedPayload}` };
}

function imageBase64(root) {
  root.innerHTML = `
      <div class="form-grid image-base64-grid">
        <section class="panel image-base64-panel">
          <div class="image-base64-heading"><div><b>图片 → Base64</b><small>选择图片后自动转换</small></div><span>编码</span></div>
          <label class="drop-zone image-base64-drop" for="imageBase64File">
            <span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持常见图片格式，单张不超过 40MB</small>
            <input id="imageBase64File" type="file" accept="image/*">
          </label>
          <div id="imageBase64SourcePreview" class="image-base64-preview empty">尚未选择图片</div>
          <label>输出内容</label>
          <select id="imageBase64Mode"><option value="data">Data URL（含格式前缀）</option><option value="raw">纯 Base64</option></select>
          <textarea id="imageBase64Output" class="image-base64-text" readonly placeholder="转换结果会显示在这里"></textarea>
          <div id="imageBase64EncodeMeta" class="image-base64-meta">等待选择图片</div>
          <div class="actions">
            <button id="copyImageBase64" class="primary" type="button">复制结果</button>
            <button id="downloadImageBase64" class="secondary" type="button">下载文本</button>
            <button id="clearImageBase64" class="secondary" type="button">清空</button>
          </div>
        </section>

        <section class="panel image-base64-panel">
          <div class="image-base64-heading"><div><b>Base64 → 图片</b><small>支持 Data URL 和纯 Base64</small></div><span>解码</span></div>
          <label for="base64ImageInput">Base64 / Data URL</label>
          <textarea id="base64ImageInput" class="image-base64-text" placeholder="粘贴 data:image/png;base64,... 或纯 Base64 内容"></textarea>
          <div class="actions image-base64-primary-actions">
            <button id="decodeBase64Image" class="primary" type="button">转换并预览</button>
            <button id="pasteBase64Image" class="secondary" type="button">粘贴</button>
            <button id="clearBase64Image" class="secondary" type="button">清空</button>
          </div>
          <div id="base64ImagePreview" class="image-base64-preview empty">图片预览会显示在这里</div>
          <div id="base64ImageDecodeMeta" class="image-base64-meta">等待输入 Base64</div>
          <div class="actions">
            <button id="downloadDecodedImage" class="primary" type="button" disabled>下载图片</button>
            <button id="copyNormalizedBase64" class="secondary" type="button" disabled>复制标准 Data URL</button>
          </div>
        </section>
      </div>
      <pre id="imageBase64CopySource" class="output" hidden></pre>`;

  const fileInput = root.querySelector('#imageBase64File');
  const mode = root.querySelector('#imageBase64Mode');
  const encodeOutput = root.querySelector('#imageBase64Output');
  const encodeMeta = root.querySelector('#imageBase64EncodeMeta');
  const sourcePreview = root.querySelector('#imageBase64SourcePreview');
  const decodeInput = root.querySelector('#base64ImageInput');
  const decodeMeta = root.querySelector('#base64ImageDecodeMeta');
  const decodedPreview = root.querySelector('#base64ImagePreview');
  const downloadDecoded = root.querySelector('#downloadDecodedImage');
  const copyNormalized = root.querySelector('#copyNormalizedBase64');
  const copySource = root.querySelector('#imageBase64CopySource');

  let encoded = { dataUrl: '', raw: '', name: 'image' };
  let decoded = { blob: null, mime: '', dataUrl: '', name: 'decoded-image.png' };

  const syncEncodedOutput = () => {
    encodeOutput.value = mode.value === 'raw' ? encoded.raw : encoded.dataUrl;
    copySource.textContent = encodeOutput.value;
  };

  const clearSourcePreview = () => {
    sourcePreview.className = 'image-base64-preview empty';
    sourcePreview.textContent = '尚未选择图片';
  };
  const clearDecodedPreview = () => {
    decoded = { blob: null, mime: '', dataUrl: '', name: 'decoded-image.png' };
    decodedPreview.className = 'image-base64-preview empty';
    decodedPreview.textContent = '图片预览会显示在这里';
    downloadDecoded.disabled = true;
    copyNormalized.disabled = true;
  };

  const encodeFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setText(encodeMeta, '请选择图片文件', 'error');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      fileInput.value = '';
      setText(encodeMeta, '图片超过 40MB，已取消读取', 'error');
      return;
    }
    try {
      setText(encodeMeta, '正在读取图片…', 'loading');
      const dataUrl = await fileToDataUrl(file);
      const raw = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const image = await loadImage(dataUrl);
      encoded = { dataUrl, raw, name: (file.name || 'image').replace(/\.[^.]+$/, '') };
      syncEncodedOutput();
      sourcePreview.className = 'image-base64-preview';
      sourcePreview.innerHTML = '';
      const previewImage = document.createElement('img');
      previewImage.src = dataUrl;
      previewImage.alt = '原图预览';
      const info = document.createElement('div');
      info.innerHTML = `<b>${esc(file.name)}</b><small>${image.naturalWidth}×${image.naturalHeight} · ${formatBytes(file.size)}</small>`;
      sourcePreview.append(previewImage, info);
      setText(
        encodeMeta,
        `已生成 ${mode.value === 'raw' ? '纯 Base64' : 'Data URL'} · ${encodeOutput.value.length.toLocaleString()} 字符`,
        'success',
      );
    } catch (error) {
      console.error(error);
      setText(encodeMeta, error.message || '转换失败', 'error');
    }
  };

  const decodeValue = async () => {
    clearDecodedPreview();
    try {
      setText(decodeMeta, '正在解码并识别格式…', 'loading');
      const result = decodeBase64(decodeInput.value);
      const image = await loadImage(result.dataUrl);
      const extension = MIME_EXTENSIONS[result.mime] || 'png';
      decoded = { ...result, name: `decoded-image.${extension}` };
      decodedPreview.className = 'image-base64-preview';
      decodedPreview.innerHTML = '';
      const previewImage = image;
      previewImage.alt = 'Base64 图片预览';
      const info = document.createElement('div');
      info.innerHTML = `<b>${esc(result.mime)}</b><small>${image.naturalWidth}×${image.naturalHeight} · ${formatBytes(result.blob.size)}</small>`;
      decodedPreview.append(previewImage, info);
      downloadDecoded.disabled = false;
      copyNormalized.disabled = false;
      copySource.textContent = result.dataUrl;
      setText(decodeMeta, `识别成功 · ${result.mime} · ${formatBytes(result.blob.size)}`, 'success');
    } catch (error) {
      console.error(error);
      setText(decodeMeta, error.message || '解码失败', 'error');
    }
  };

  fileInput.addEventListener('change', () => encodeFile(fileInput.files?.[0]));
  mode.addEventListener('change', () => {
    syncEncodedOutput();
    if (encoded.dataUrl)
      setText(
        encodeMeta,
        `已切换为${mode.value === 'raw' ? '纯 Base64' : 'Data URL'} · ${encodeOutput.value.length.toLocaleString()} 字符`,
        'success',
      );
  });
  root.querySelector('#copyImageBase64').onclick = () =>
    encodeOutput.value ? copy(encodeOutput.value) : toast('请先选择图片');
  root.querySelector('#downloadImageBase64').onclick = () => {
    if (!encodeOutput.value) return toast('请先选择图片');
    download(
      `${encoded.name}-${mode.value === 'raw' ? 'base64' : 'data-url'}.txt`,
      new Blob([encodeOutput.value], { type: 'text/plain;charset=utf-8' }),
    );
  };
  root.querySelector('#clearImageBase64').onclick = () => {
    fileInput.value = '';
    encoded = { dataUrl: '', raw: '', name: 'image' };
    encodeOutput.value = '';
    copySource.textContent = '';
    clearSourcePreview();
    setText(encodeMeta, '等待选择图片');
  };

  root.querySelector('#decodeBase64Image').onclick = decodeValue;
  root.querySelector('#pasteBase64Image').onclick = async () => {
    try {
      decodeInput.value = await navigator.clipboard.readText();
      decodeInput.dispatchEvent(new Event('input', { bubbles: true }));
      await decodeValue();
    } catch {
      toast('无法读取剪贴板，请手动粘贴');
    }
  };
  root.querySelector('#clearBase64Image').onclick = () => {
    decodeInput.value = '';
    clearDecodedPreview();
    setText(decodeMeta, '等待输入 Base64');
    copySource.textContent = '';
  };
  downloadDecoded.onclick = () => decoded.blob && download(decoded.name, decoded.blob);
  copyNormalized.onclick = () => decoded.dataUrl && copy(decoded.dataUrl);

  decodeInput.addEventListener('paste', () =>
    setTimeout(() => {
      if (decodeInput.value.trim()) setText(decodeMeta, '内容已粘贴，点击“转换并预览”', 'info');
    }, 0),
  );
}

return {
"base64-image":{...{"id":"base64-image","name":"图片 Base64 互转","cat":"编码工具","icon":"图64"},render:imageBase64}
};
};
