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
