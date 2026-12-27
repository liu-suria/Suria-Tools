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

function rotate(root) {
  root.innerHTML = `<div class="image-live-layout"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>上传后直接预览；点击方向立即更新</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="actions"><button class="secondary" data-op="left">左转 90°</button><button class="secondary" data-op="right">右转 90°</button><button class="secondary" data-op="180">旋转 180°</button><button class="secondary" data-op="x">水平翻转</button><button class="secondary" data-op="y">垂直翻转</button></div><div class="actions"><button id="reset" class="secondary">恢复原方向</button><button id="dl" class="primary" disabled>下载结果</button></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>实时预览</h3><p id="meta">请选择图片</p></div></div><div id="preview" class="image-live-preview empty-state">上传图片后直接显示</div></section></div>`;
  const q = (s) => root.querySelector(s);
  let file,
    img,
    rot = 0,
    fx = 1,
    fy = 1,
    out,
    name,
    job = 0;
  const draw = async () => {
    if (!img) return;
    const swap = rot === 90 || rot === 270,
      c = createCanvas(swap ? img.naturalHeight : img.naturalWidth, swap ? img.naturalWidth : img.naturalHeight),
      x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2);
    x.scale(fx, fy);
    x.rotate((rot * Math.PI) / 180);
    x.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    q('#preview').className = 'image-live-preview';
    q('#preview').innerHTML = '';
    q('#preview').append(c);
    setResult(root, null);
    q('#dl').disabled = true;
    q('#meta').textContent = '正在生成下载文件…';
    const current = ++job,
      b = await encode(c, mimeOf(file));
    if (!root.isConnected || current !== job) return;
    out = b;
    name = `${safe(file.name)}-rotated.${extOf(b)}`;
    q('#meta').textContent = `${c.width}×${c.height} · ${formatBytes(b.size)} · ${extOf(b).toUpperCase()}`;
    q('#dl').disabled = false;
    setResult(root, out);
  };
  bindImageInput(
    root,
    (selected, image) => {
      checkDimensions(image.naturalWidth, image.naturalHeight);
      file = selected;
      img = image;
      rot = 0;
      fx = fy = 1;
      return draw();
    },
    () => {
      job++;
      out = null;
      img = null;
      setResult(root, null);
      q('#dl').disabled = true;
      q('#preview').className = 'image-live-preview empty-state';
      q('#preview').textContent = '上传图片后直接显示';
      q('#meta').textContent = '请选择图片';
    },
  );
  root.querySelectorAll('[data-op]').forEach(
    (b) =>
      (b.onclick = () => {
        const op = b.dataset.op;
        if (op === 'left') rot = (rot + 270) % 360;
        else if (op === 'right') rot = (rot + 90) % 360;
        else if (op === '180') rot = (rot + 180) % 360;
        else if (op === 'x') fx *= -1;
        else fy *= -1;
        draw();
      }),
  );
  q('#reset').onclick = () => {
    rot = 0;
    fx = fy = 1;
    draw();
  };
  q('#dl').onclick = () => out && download(name, out);
}
function watermark(root) {
  root.innerHTML = `<div class="image-live-layout"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>单个位置或满屏水印，参数变化实时预览</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="control-grid"><label>水印文字<input id="text" value="Suria Tools"></label><label>模式<select id="mode"><option value="single">单个位置</option><option value="tile">满屏水印</option></select></label><label class="watermark-position-row">位置<select id="pos"><option value="tl">左上</option><option value="tc">上中</option><option value="tr">右上</option><option value="cl">左中</option><option value="center">居中</option><option value="cr">右中</option><option value="bl">左下</option><option value="bc">下中</option><option value="br" selected>右下</option></select></label><label>字号<input id="font" type="number" min="8" value="36"></label><label>透明度 <output id="ao">35%</output><input id="alpha" type="range" min="5" max="100" value="35"></label><label>角度 <output id="go">-25°</output><input id="angle" type="range" min="-90" max="90" value="-25"></label><label class="watermark-density-row" hidden>密度 <output id="do">5</output><input id="density" type="range" min="1" max="10" value="5"></label><label>颜色<input id="color" type="color" value="#ffffff"></label></div><div class="actions"><button id="reset" class="secondary">重置参数</button><button id="dl" class="primary" disabled>下载结果</button></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>实时预览</h3><p id="meta">请选择图片</p></div></div><div id="preview" class="image-live-preview empty-state">上传图片后直接显示</div></section></div>`;
  const q = (s) => root.querySelector(s);
  let file,
    img,
    out,
    name,
    job = 0,
    raf;
  const render = async () => {
    if (!img) return;
    const c = createCanvas(img.naturalWidth, img.naturalHeight),
      x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const text = q('#text').value || 'Suria Tools',
      font = Math.max(8, +q('#font').value || 36),
      alpha = (+q('#alpha').value || 35) / 100,
      angle = +q('#angle').value || 0,
      color = q('#color').value;
    x.font = `600 ${font}px sans-serif`;
    x.fillStyle = color;
    x.globalAlpha = alpha;
    x.strokeStyle = 'rgba(0,0,0,.38)';
    x.lineWidth = Math.max(1, font / 14);
    x.textBaseline = 'middle';
    if (q('#mode').value === 'tile') {
      const density = +q('#density').value || 5,
        gx = Math.max(font * 2.8, (12 - density) * font * 1.05),
        gy = Math.max(font * 2.2, (12 - density) * font * 0.82),
        d = Math.hypot(c.width, c.height);
      x.save();
      x.translate(c.width / 2, c.height / 2);
      x.rotate((angle * Math.PI) / 180);
      x.textAlign = 'center';
      for (let py = -d; py <= d; py += gy)
        for (let px = -d; px <= d; px += gx) {
          x.strokeText(text, px, py);
          x.fillText(text, px, py);
        }
      x.restore();
    } else {
      const pad = Math.max(20, font * 0.75),
        map = {
          tl: [pad, pad, 'left'],
          tc: [c.width / 2, pad, 'center'],
          tr: [c.width - pad, pad, 'right'],
          cl: [pad, c.height / 2, 'left'],
          center: [c.width / 2, c.height / 2, 'center'],
          cr: [c.width - pad, c.height / 2, 'right'],
          bl: [pad, c.height - pad, 'left'],
          bc: [c.width / 2, c.height - pad, 'center'],
          br: [c.width - pad, c.height - pad, 'right'],
        },
        p = map[q('#pos').value];
      x.save();
      x.translate(p[0], p[1]);
      x.rotate((angle * Math.PI) / 180);
      x.textAlign = p[2];
      x.strokeText(text, 0, 0);
      x.fillText(text, 0, 0);
      x.restore();
    }
    x.globalAlpha = 1;
    q('#preview').className = 'image-live-preview';
    q('#preview').innerHTML = '';
    q('#preview').append(c);
    setResult(root, null);
    q('#dl').disabled = true;
    q('#meta').textContent = '正在生成下载文件…';
    const current = ++job,
      b = await encode(c, mimeOf(file));
    if (!root.isConnected || current !== job) return;
    out = b;
    name = `${safe(file.name)}-watermark.${extOf(b)}`;
    q('#meta').textContent =
      `${c.width}×${c.height} · ${formatBytes(b.size)} · ${q('#mode').value === 'tile' ? '满屏水印' : '单个水印'}`;
    q('#dl').disabled = false;
    setResult(root, out);
  };
  const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(render);
    },
    sync = () => {
      const tile = q('#mode').value === 'tile';
      q('.watermark-density-row').hidden = !tile;
      q('.watermark-position-row').hidden = tile;
      schedule();
    };
  bindImageInput(
    root,
    (selected, image) => {
      checkDimensions(image.naturalWidth, image.naturalHeight);
      file = selected;
      img = image;
      return render();
    },
    () => {
      job++;
      out = null;
      img = null;
      setResult(root, null);
      q('#dl').disabled = true;
      q('#preview').className = 'image-live-preview empty-state';
      q('#preview').textContent = '上传图片后直接显示';
      q('#meta').textContent = '请选择图片';
      cancelAnimationFrame(raf);
    },
  );
  ['text', 'pos', 'font', 'color'].forEach((id) => (q(`#${id}`).oninput = schedule));
  q('#mode').onchange = sync;
  q('#alpha').oninput = () => {
    q('#ao').textContent = `${q('#alpha').value}%`;
    schedule();
  };
  q('#angle').oninput = () => {
    q('#go').textContent = `${q('#angle').value}°`;
    schedule();
  };
  q('#density').oninput = () => {
    q('#do').textContent = q('#density').value;
    schedule();
  };
  q('#reset').onclick = () => {
    q('#text').value = 'Suria Tools';
    q('#mode').value = 'single';
    q('#pos').value = 'br';
    q('#font').value = 36;
    q('#alpha').value = 35;
    q('#ao').textContent = '35%';
    q('#angle').value = -25;
    q('#go').textContent = '-25°';
    q('#density').value = 5;
    q('#do').textContent = '5';
    q('#color').value = '#ffffff';
    sync();
  };
  q('#dl').onclick = () => out && download(name, out);
}
function grid(root) {
  root.innerHTML = `<div class="image-studio"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>上传后自动生成九张预览，可单独下载或打包 ZIP</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="control-grid"><label>切图方式<select id="mode"><option value="square">居中正方形九宫格</option><option value="full">完整图片 3×3</option></select></label><label>输出格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><button id="zip" class="primary" disabled>打包 ZIP 下载</button></section><section class="studio-panel"><div class="studio-heading"><div><h3>九宫格预览</h3><p id="sum">请选择图片</p></div></div><div id="out" class="grid-preview empty-state">上传后自动显示九张预览</div></section></div>`;
  const q = (s) => root.querySelector(s);
  let file,
    img,
    outs = [],
    urls = [],
    run = 0;
  root.addEventListener(
    'dispose',
    () => {
      run++;
      urls.forEach(URL.revokeObjectURL);
    },
    { once: true },
  );
  const generate = async () => {
    if (!img || !file) return;
    const id = ++run;
    urls.forEach(URL.revokeObjectURL);
    urls = [];
    outs = [];
    setResult(root, null);
    q('#zip').disabled = true;
    q('#out').className = 'grid-preview';
    q('#out').innerHTML = '<div class="processing">正在生成九宫格预览…</div>';
    const mode = q('#mode').value,
      type = q('#type').value === 'same' ? mimeOf(file) : q('#type').value;
    let sx = 0,
      sy = 0,
      sw = img.naturalWidth,
      sh = img.naturalHeight;
    if (mode === 'square') {
      const s = Math.min(sw, sh);
      sx = (sw - s) / 2;
      sy = (sh - s) / 2;
      sw = sh = s;
    }
    const pw = Math.floor(sw / 3),
      ph = Math.floor(sh / 3),
      items = [];
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 3; col++) {
        const c = createCanvas(pw, ph),
          x = c.getContext('2d');
        x.drawImage(img, sx + col * pw, sy + r * ph, pw, ph, 0, 0, pw, ph);
        const b = await encode(c, type);
        if (!root.isConnected || id !== run) return;
        const name = `${safe(file.name)}-${r * 3 + col + 1}.${extOf(b)}`,
          u = URL.createObjectURL(b);
        urls.push(u);
        outs.push({ blob: b, name });
        items.push(
          `<article><img src="${u}" alt="第${r * 3 + col + 1}张"><strong>第 ${r * 3 + col + 1} 张</strong><small>${formatBytes(b.size)}</small><div class="grid-actions"><button class="secondary" data-i="${outs.length - 1}">下载此图</button></div></article>`,
        );
      }
    q('#out').innerHTML = items.join('');
    q('#out')
      .querySelectorAll('[data-i]')
      .forEach((b) => (b.onclick = () => download(outs[+b.dataset.i].name, outs[+b.dataset.i].blob)));
    q('#sum').textContent = `已生成 9 张 · 单张 ${pw}×${ph}`;
    q('#zip').disabled = false;
    setResult(root, outs.map(item => item.name).join('\n'));
  };
  bindImageInput(
    root,
    (selected, image) => {
      checkDimensions(image.naturalWidth, image.naturalHeight);
      file = selected;
      img = image;
      return generate();
    },
    () => {
      run++;
      img = null;
      urls.forEach(URL.revokeObjectURL);
      urls = [];
      outs = [];
      q('#out').className = 'grid-preview empty-state';
      q('#out').textContent = '上传后自动显示九张预览';
      q('#sum').textContent = '请选择图片';
      setResult(root, null);
      q('#zip').disabled = true;
    },
  );
  q('#mode').onchange = generate;
  q('#type').onchange = generate;
  q('#zip').onclick = async () => {
    if (!outs.length) return;
    const files = [];
    for (const o of outs) files.push({ name: o.name, data: new Uint8Array(await o.blob.arrayBuffer()) });
    download(`${safe(file.name)}-nine-grid.zip`, zipStore(files));
  };
}
function crop(root) {
  root.innerHTML = `<div class="image-studio"><section class="studio-panel"><label class="drop-zone crop-drop-zone" for="f"><span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持 JPG、PNG、WebP；全程在浏览器本地处理</small><div id="cropUploadPreview" class="crop-upload-preview hidden"><img alt="已选择图片"></div><b id="cropUploadName" class="crop-upload-name hidden"></b><span id="cropUploadMeta" class="crop-upload-meta hidden"></span><input id="f" type="file" accept="image/*"></label><div class="control-grid"><label>比例<select id="ratio"><option value="free">自由</option><option value="1">1:1</option><option value="1.333333">4:3</option><option value="1.777778">16:9</option><option value="0.75">3:4</option><option value="0.5625">9:16</option><option value="manual">手动输入</option></select></label><label>格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><div id="manualCropSize" class="control-grid hidden"><label>裁剪宽度<input id="cropW" type="number" min="1"></label><label>裁剪高度<input id="cropH" type="number" min="1"></label></div><div class="actions"><button id="reset" class="secondary">重置选区</button><button id="go" class="primary">生成裁剪图</button></div></section><section class="studio-panel"><div id="stage" class="crop-stage"><canvas id="canvas"></canvas><div id="box" class="crop-box hidden"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div><div id="meta" class="output">请选择图片</div><div id="out" class="pro-preview empty-state">裁剪后可预览</div><button id="dl" class="secondary hidden">下载裁剪图</button></section></div>`;
  const q = (s) => root.querySelector(s);
  let file,
    img,
    b = { x: 0, y: 0, w: 0, h: 0 },
    drag,
    out,
    name,
    url,
    run = 0;
  setResult(root, null);
  const emptyPreview = q('#out').textContent;
  const emptyMeta = q('#meta').textContent;
  function clearCrop() {
    setResult(root, null);
    run++;
    out = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    q('#dl').classList.add('hidden');
    q('#out').className = 'pro-preview empty-state';
    q('#out').textContent = emptyPreview;
    q('#meta').textContent = emptyMeta;
  }
  function apply() {
    if (!img) return;
    const r = q('#ratio').value;
    if (r === 'manual') {
      const mw = Math.min(
          img.naturalWidth,
          Math.max(1, Math.round(+q('#cropW').value || (b.w * img.naturalWidth) / q('#canvas').width)),
        ),
        mh = Math.min(
          img.naturalHeight,
          Math.max(1, Math.round(+q('#cropH').value || (b.h * img.naturalHeight) / q('#canvas').height)),
        );
      q('#cropW').value = mw;
      q('#cropH').value = mh;
      const n = mw / mh;
      if (b.w / b.h > n) b.w = b.h * n;
      else b.h = b.w / n;
      b.w = Math.min(b.w, q('#canvas').width - b.x);
      b.h = Math.min(b.h, q('#canvas').height - b.y);
      return;
    }
    if (r === 'free') return;
    const n = +r;
    if (b.w / b.h > n) b.w = b.h * n;
    else b.h = b.w / n;
  }
  function draw() {
    const e = q('#box'),
      c = q('#canvas');
    e.classList.remove('hidden');
    Object.assign(e.style, {
      left: `${c.offsetLeft + b.x}px`,
      top: `${c.offsetTop + b.y}px`,
      width: `${b.w}px`,
      height: `${b.h}px`,
    });
  }
  function fit() {
    const c = q('#canvas'),
      scale = Math.min(1, Math.max(300, q('#stage').clientWidth - 24) / img.naturalWidth, 520 / img.naturalHeight);
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    b = { x: c.width * 0.1, y: c.height * 0.1, w: c.width * 0.8, h: c.height * 0.8 };
    apply();
    draw();
  }
  bindImageInput(
    root,
    (selected, image) => {
      checkDimensions(image.naturalWidth, image.naturalHeight);
      file = selected;
      img = image;
      const preview = q('#cropUploadPreview'),
        nameEl = q('#cropUploadName'),
        meta = q('#cropUploadMeta');
      img.alt = preview.querySelector('img').alt;
      preview.querySelector('img').replaceWith(img);
      nameEl.textContent = file.name;
      meta.textContent = `${img.naturalWidth} × ${img.naturalHeight} · ${formatBytes(file.size)}`;
      preview.classList.remove('hidden');
      nameEl.classList.remove('hidden');
      meta.classList.remove('hidden');
      q('#manualCropSize').classList.toggle('hidden', q('#ratio').value !== 'manual');
      q('#cropW').max = img.naturalWidth;
      q('#cropH').max = img.naturalHeight;
      return fit();
    },
    () => {
      img = null;
      clearCrop();
    },
  );
  q('#ratio').onchange = () => {
    const manual = q('#ratio').value === 'manual';
    q('#manualCropSize').classList.toggle('hidden', !manual);
    if (manual && img) {
      q('#cropW').value = Math.min(img.naturalWidth, Math.round((b.w * img.naturalWidth) / q('#canvas').width));
      q('#cropH').value = Math.min(img.naturalHeight, Math.round((b.h * img.naturalHeight) / q('#canvas').height));
    }
    apply();
    draw();
  };
  q('#cropW').oninput = () => {
    if (img && q('#ratio').value === 'manual') {
      apply();
      draw();
    }
  };
  q('#cropH').oninput = () => {
    if (img && q('#ratio').value === 'manual') {
      apply();
      draw();
    }
  };
  q('#reset').onclick = () => img && fit();
  const dragStart = (e, type) => {
    if (type === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    drag = { sx: e.clientX, sy: e.clientY, start: { ...b }, h: e.target.dataset.h || 'move', type };
    if (type === 'mouse') {
      window.addEventListener('mousemove', dragMove);
      window.addEventListener('mouseup', dragEnd);
    } else {
      try {
        q('#box').setPointerCapture(e.pointerId);
      } catch {}
    }
  };
  const dragMove = (e) => {
    if (!drag || (e.pointerType && drag.type === 'mouse')) return;
    const c = q('#canvas'),
      rect = c.getBoundingClientRect(),
      scaleX = c.width / rect.width,
      scaleY = c.height / rect.height,
      dx = (e.clientX - drag.sx) * scaleX,
      dy = (e.clientY - drag.sy) * scaleY,
      s = drag.start;
    let nx = s.x,
      ny = s.y,
      nw = s.w,
      nh = s.h;
    if (drag.h === 'move') {
      nx = Math.max(0, Math.min(c.width - s.w, s.x + dx));
      ny = Math.max(0, Math.min(c.height - s.h, s.y + dy));
      b = { ...s, x: nx, y: ny };
    } else {
      if (drag.h.includes('e')) nw = Math.max(20, Math.min(c.width - s.x, s.w + dx));
      if (drag.h.includes('s')) nh = Math.max(20, Math.min(c.height - s.y, s.h + dy));
      if (drag.h.includes('w')) {
        nx = Math.max(0, Math.min(s.x + s.w - 20, s.x + dx));
        nw = s.x + s.w - nx;
      }
      if (drag.h.includes('n')) {
        ny = Math.max(0, Math.min(s.y + s.h - 20, s.y + dy));
        nh = s.y + s.h - ny;
      }
      b = { x: nx, y: ny, w: nw, h: nh };
      apply();
      b.w = Math.min(b.w, c.width - b.x);
      b.h = Math.min(b.h, c.height - b.y);
    }
    draw();
  };
  const dragEnd = () => {
    if (!drag) return;
    const type = drag.type;
    drag = null;
    if (type === 'mouse') {
      window.removeEventListener('mousemove', dragMove);
      window.removeEventListener('mouseup', dragEnd);
    }
  };
  root.addEventListener(
    'dispose',
    () => {
      dragEnd();
      if (url) URL.revokeObjectURL(url);
    },
    { once: true },
  );
  q('#box').onmousedown = (e) => dragStart(e, 'mouse');
  q('#box').onpointerdown = (e) => {
    if (e.pointerType === 'mouse') return;
    dragStart(e, 'pointer');
  };
  q('#box').onpointermove = (e) => {
    if (drag?.type === 'pointer') dragMove(e);
  };
  q('#box').onpointerup = () => {
    if (drag?.type === 'pointer') dragEnd();
  };
  q('#box').onpointercancel = () => {
    if (drag?.type === 'pointer') dragEnd();
  };
  q('#go').onclick = async () => {
    if (!img) return toast('请选择图片');
    const current = ++run;
    const pc = q('#canvas'),
      sx = img.naturalWidth / pc.width,
      sy = img.naturalHeight / pc.height,
      manual = q('#ratio').value === 'manual',
      ow = manual
        ? Math.min(img.naturalWidth, Math.max(1, Math.round(+q('#cropW').value || 1)))
        : Math.max(1, Math.round(b.w * sx)),
      oh = manual
        ? Math.min(img.naturalHeight, Math.max(1, Math.round(+q('#cropH').value || 1)))
        : Math.max(1, Math.round(b.h * sy)),
      c = createCanvas(ow, oh),
      x = c.getContext('2d');
    x.drawImage(img, b.x * sx, b.y * sy, b.w * sx, b.h * sy, 0, 0, ow, oh);
    const format = q('#type').value;
    const type = format === 'same' ? mimeOf(file) : format;
    const blob = type === 'image/jpeg' ? await cropJpeg(c) : await toBlob(c, 'image/png');
    if (!root.isConnected || current !== run || file !== q('#f').files[0]) return;
    out = blob;
    name = `${safe(file.name)}-crop.${extOf(blob)}`;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(out);
    q('#out').className = 'pro-preview';
    q('#out').innerHTML = `<img src="${url}">`;
    q('#meta').textContent = `${ow}×${oh} · ${formatBytes(out.size)}`;
    q('#dl').classList.remove('hidden');
    setResult(root, out);
  };
  q('#dl').onclick = () => out && download(name, out);
}
function parseExif(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return {};
  let p = 2;
  while (p + 4 < v.byteLength) {
    const m = v.getUint16(p);
    const len = v.getUint16(p + 2);
    if (m === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
      const t = p + 10,
        little = v.getUint16(t) === 0x4949,
        rd16 = (o) => v.getUint16(o, little),
        rd32 = (o) => v.getUint32(o, little),
        base = t,
        ifd = base + rd32(base + 4),
        out = {};
      const readAscii = (o, n) => new TextDecoder().decode(new Uint8Array(buf, o, n)).replace(/\0+$/, '');
      function walk(off) {
        const n = rd16(off);
        for (let i = 0; i < n; i++) {
          const e = off + 2 + i * 12,
            tag = rd16(e),
            type = rd16(e + 2),
            count = rd32(e + 4),
            size = type === 2 ? 1 : type === 3 ? 2 : type === 4 ? 4 : type === 5 ? 8 : 1,
            val = size * count <= 4 ? e + 8 : base + rd32(e + 8);
          if (type === 2) {
            const s = readAscii(val, count);
            if (tag === 0x010f) out.make = s;
            if (tag === 0x0110) out.model = s;
            if (tag === 0x0132) out.modify = s;
            if (tag === 0x9003) out.date = s;
            if (tag === 0xa434) out.lens = s;
          }
          if (tag === 0x8769) walk(base + rd32(e + 8));
        }
      }
      walk(ifd);
      return out;
    }
    p += 2 + len;
  }
  return {};
}
function imageInfo(root) {
  root.innerHTML = `<div class="image-studio"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>读取尺寸、格式、透明度、EXIF 相机与拍摄信息</small><input id="f" type="file" accept="image/*"></label><div id="preview" class="pro-preview empty-state">请选择图片</div></section><section class="studio-panel"><div class="studio-heading"><div><h3>图片全部信息</h3><p>未记录的信息会明确标注</p></div></div><div id="table" class="info-table"></div></section></div>`;
  const q = (s) => root.querySelector(s);
  bindImageInput(
    root,
    async (f, i, isCurrent) => {
      const { name, type, size, lastModified } = f;
      const bytes = await f.arrayBuffer();
      if (!isCurrent()) return;
      const ex = parseExif(bytes),
        rows = [
          ['文件名', name],
          ['格式', type || '未知'],
          ['文件大小', formatBytes(size)],
          ['像素尺寸', `${i.naturalWidth}×${i.naturalHeight}`],
          ['宽高比', (i.naturalWidth / i.naturalHeight).toFixed(4)],
          ['相机品牌', ex.make || '未记录'],
          ['相机型号', ex.model || '未记录'],
          ['镜头', ex.lens || '未记录'],
          ['拍摄时间', ex.date || ex.modify || '未记录'],
          ['拍摄地点', '未记录或未解析到 GPS'],
          ['最后修改时间', new Date(lastModified).toLocaleString()],
        ];
      q('#preview').className = 'pro-preview';
      i.alt = '图片预览';
      q('#preview').replaceChildren(i);
      setResult(root, rows.map(row => row.join('：')).join('\n'));
      q('#table').innerHTML = rows.map(([a, b]) => `<div>${a}</div><div>${esc(b)}</div>`).join('');
    },
    () => {
      setResult(root, null);
      q('#table').replaceChildren();
      q('#preview').replaceChildren();
    },
  );
}
const imageFile = (f) => f && /^image\/(jpeg|png|webp|gif|bmp)$/i.test(f.type);
function fileDrop(id, multiple = true) {
  return `<label class="drop-zone" for="${id}"><span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持 JPG、PNG、WebP${multiple ? '，可多选' : ''}；全程在浏览器本地处理</small><input id="${id}" type="file" accept="image/*" ${multiple ? 'multiple' : ''}></label>`;
}

function iconSizeEditor(root) {
  const presets = [16, 32, 48, 64, 96, 128, 180, 192, 256, 512];
  root.innerHTML = `<div class="image-studio">
      <section class="studio-panel">${fileDrop('iconFile', false)}
        <div class="control-grid">
          <label>裁剪方式<select id="iconFit"><option value="contain">完整显示</option><option value="cover">居中裁剪</option><option value="stretch">拉伸填充</option></select></label>
          <label>内边距 <output id="paddingText">8%</output><input id="iconPadding" type="range" min="0" max="35" value="8"></label>
          <label>圆角 <output id="radiusText">18%</output><input id="iconRadius" type="range" min="0" max="50" value="18"></label>
          <label>背景色<input id="iconBg" type="color" value="#ffffff"></label>
          <label class="check-row"><input id="iconTransparent" type="checkbox"> 透明背景</label>
        </div>
        <div><label class="field-label">常用尺寸</label><div class="size-chips">${presets.map((n) => `<label><input type="checkbox" value="${n}" ${[32, 64, 128, 180, 192, 512].includes(n) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
        <div class="inline-fields"><label>自定义尺寸<input id="customIconSize" type="number" min="8" max="2048" placeholder="例如 1024"></label><button id="addIconSize" class="secondary">添加尺寸</button></div>
        <div class="actions"><button id="generateIcons" class="primary">生成图标</button><button id="clearIcons" class="secondary">清空</button></div>
      </section>
      <section class="studio-panel"><div class="studio-heading"><div><h3>预览与导出</h3><p id="iconSummary">可生成网站 favicon、PWA 和 App 常用图标</p></div><button id="downloadAllIcons" class="secondary hidden">逐个下载全部</button></div><div id="iconResults" class="icon-result-grid empty-state">请选择一张图片</div></section>
    </div>`;
  const file = root.querySelector('#iconFile'),
    results = root.querySelector('#iconResults'),
    summary = root.querySelector('#iconSummary'),
    padding = root.querySelector('#iconPadding'),
    radius = root.querySelector('#iconRadius');
  const initialSummary = summary.textContent;
  let run = 0;
  let outputs = [];
  function clearIcons() {
    setResult(root, null);
    run++;
    outputs.forEach((o) => URL.revokeObjectURL(o.url));
    outputs = [];
    results.className = 'icon-result-grid empty-state';
    results.textContent = '请选择一张图片';
    summary.textContent = initialSummary;
    root.querySelector('#downloadAllIcons').classList.add('hidden');
  }
  root.addEventListener('dispose', clearIcons, { once: true });
  file.onchange = clearIcons;
  file.addEventListener('file-rejected', clearIcons);
  padding.oninput = () => (root.querySelector('#paddingText').textContent = `${padding.value}%`);
  radius.oninput = () => (root.querySelector('#radiusText').textContent = `${radius.value}%`);
  root.querySelector('#addIconSize').onclick = () => {
    const n = Math.round(Number(root.querySelector('#customIconSize').value));
    if (n < 8 || n > 2048) return toast('尺寸需为 8–2048');
    const box = root.querySelector('.size-chips');
    if ([...box.querySelectorAll('input')].some((x) => Number(x.value) === n)) return toast('该尺寸已存在');
    box.insertAdjacentHTML(
      'beforeend',
      `<label><input type="checkbox" value="${n}" checked><span>${n}</span></label>`,
    );
  };
  root.querySelector('#clearIcons').onclick = () => {
    file.value = '';
    clearIcons();
  };
  root.querySelector('#generateIcons').onclick = async () => {
    const f = file.files[0];
    if (!imageFile(f)) return toast('请选择图片');
    const sizes = [...root.querySelectorAll('.size-chips input:checked')]
      .map((x) => Number(x.value))
      .sort((a, b) => a - b);
    if (!sizes.length) return toast('至少选择一个尺寸');
    clearIcons();
    const current = run;
    const isCurrent = () => root.isConnected && current === run && f === file.files[0];
    const base = safe(f.name),
      fit = root.querySelector('#iconFit').value,
      pad = Number(padding.value) / 100,
      rad = Number(radius.value) / 100,
      bg = root.querySelector('#iconBg').value,
      transparent = root.querySelector('#iconTransparent').checked;
    const img = await loadImageFile(f);
    if (!isCurrent()) return;
    const icons = [];
    for (const size of sizes) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      const rr = size * rad;
      x.beginPath();
      x.roundRect(0, 0, size, size, rr);
      x.clip();
      if (!transparent) {
        x.fillStyle = bg;
        x.fillRect(0, 0, size, size);
      }
      const area = size * (1 - pad * 2);
      let dw = area,
        dh = area;
      if (fit !== 'stretch') {
        const scale =
          fit === 'cover'
            ? Math.max(area / img.naturalWidth, area / img.naturalHeight)
            : Math.min(area / img.naturalWidth, area / img.naturalHeight);
        dw = img.naturalWidth * scale;
        dh = img.naturalHeight * scale;
      }
      x.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
      const blob = await toBlob(c, 'image/png');
      if (!isCurrent()) return;
      icons.push({ blob, name: `${base}-${size}x${size}.png`, size });
    }
    outputs = icons.map((icon) => ({ ...icon, url: URL.createObjectURL(icon.blob) }));
    results.className = 'icon-result-grid';
    results.innerHTML = outputs
      .map(
        (o, i) =>
          `<article><div class="icon-preview"><img src="${o.url}" alt="${o.size} 图标"></div><strong>${o.size} × ${o.size}</strong><small>${formatBytes(o.blob.size)}</small><button class="secondary" data-icon-download="${i}">下载 PNG</button></article>`,
      )
      .join('');
    results.querySelectorAll('[data-icon-download]').forEach(
      (b) =>
        (b.onclick = () => {
          const o = outputs[Number(b.dataset.iconDownload)];
          download(o.name, o.blob);
        }),
    );
    summary.textContent = `已生成 ${outputs.length} 个尺寸，全部为高清 PNG`;
    root.querySelector('#downloadAllIcons').classList.remove('hidden');
    setResult(root, outputs.map(item => item.name).join('\n'));
  };
  root.querySelector('#downloadAllIcons').onclick = () => {
    const current = run;
    outputs.forEach((o, i) =>
      setTimeout(() => {
        if (current === run && root.isConnected) download(o.name, o.blob);
      }, i * 160),
    );
  };
}

function svgPngTool(el) {
  el.innerHTML = panel('SVG 文本', 'PNG 预览');
  el.querySelector('#controls').innerHTML = '<button id="go" class="primary">转换</button>';
  let run = 0;
  el.querySelector('#go').onclick = async () => {
    const current = ++run;
    setResult(el, null);
    el.querySelector('#outActions').replaceChildren();
    try {
      const source = new Blob([el.querySelector('#input').value], { type: 'image/svg+xml' });
      const img = await loadImageFile(source, 'SVG 内容无效');
      const c = createCanvas(img.width || 512, img.height || 512);
      c.getContext('2d').drawImage(img, 0, 0);
      const blob = await toBlob(c, 'image/png');
      if (!el.isConnected || run !== current) return;
      el.querySelector('#output').replaceChildren(c);
      setResult(el, blob);
      el.querySelector('#outActions').innerHTML = '<button id="dl" class="secondary">下载 PNG</button>';
      el.querySelector('#dl').onclick = () => download('svg.png', blob);
    } catch (error) {
      if (run === current) el.querySelector('#output').textContent = error.message;
    }
  };
}

return {
"image-rotate":{...{"id":"image-rotate","name":"图片旋转翻转","cat":"图片工具","icon":"⟳"},render:rotate},
"image-watermark":{...{"id":"image-watermark","name":"图片加水印","cat":"图片工具","icon":"印"},render:watermark},
"image-crop":{...{"id":"image-crop","name":"图片裁剪","cat":"图片工具","icon":"✂"},render:crop},
"nine-grid":{...{"id":"nine-grid","name":"九宫格切图","cat":"图片工具","icon":"九"},render:grid},
"icon-size-editor":{...{"id":"icon-size-editor","name":"应用图标生成器","cat":"图片工具","icon":"APP"},render:iconSizeEditor},
"image-info":{...{"id":"image-info","name":"全能图片查看","cat":"图片工具","icon":"ⓘ"},render:imageInfo},
"svg-png":{...{"id":"svg-png","name":"SVG 转 PNG","cat":"图片工具","icon":"SVG"},render:svgPngTool}
};
};
