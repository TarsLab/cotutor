/**
 * 园地寓言画笔共用。无字图集上半张是远景，下半张是画在白纸上的前景。
 * 只在开动画时提取一次外轮廓，保留衣袖、兽毛内部的白色和水彩的软边。
 */
export function ease(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

export function layer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}

export function figure(ink: HTMLImageElement, left: number, top: number, right: number) {
  const w = right - left, h = ink.naturalHeight - top;
  if (w < 1 || h < 1) throw new Error('ink');
  const c = layer(w, h);
  c.drawImage(ink, left, top, w, h, 0, 0, w, h);
  const pixels = c.getImageData(0, 0, w, h), p = pixels.data;
  // 由图框向内漫填。沿边的半透明水彩已经和纸白混合过，分离纸色后再叠到背景上。
  const queue = new Int32Array(w * h), seen = new Uint8Array(w * h);
  let end = 0;
  function visit(i: number) {
    if (seen[i]) return;
    seen[i] = 1;
    const k = 4 * i;
    const white = Math.min(p[k], p[k + 1], p[k + 2]);
    if (white < 170 && p[k + 3]) return;
    const alpha = ease(248, 170, white);
    p[k + 3] *= alpha;
    if (p[k + 3]) {
      for (let j = k; j < k + 3; j++) p[j] = 255 - (255 - p[j]) / alpha;
    }
    if (white > 214 || !p[k + 3]) queue[end++] = i;
  }
  for (let i = 0; i < w; i++) { visit(i); visit(w * (h - 1) + i); }
  for (let i = 0; i < h; i++) { visit(w * i); visit(w * i + w - 1); }
  for (let head = 0; head < end; head++) {
    const n = queue[head];
    if (n % w) visit(n - 1);
    if (n % w < w - 1) visit(n + 1);
    if (n >= w) visit(n - w);
    if (n < w * (h - 1)) visit(n + w);
  }
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let i = 0; i < w * h; i++) {
    if (p[4 * i + 3] < 120) continue;
    const x = i % w, y = Math.floor(i / w);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (x0 >= x1 || y0 >= y1) throw new Error('ink');
  const out = layer(x1 - x0 + 1, y1 - y0 + 1);
  out.putImageData(pixels, -x0, -y0);
  return out.canvas;
}
