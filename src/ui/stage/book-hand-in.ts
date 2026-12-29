/**
 * 数学「自己写」交卷和向老师提问共用卷面。按当前排版重绘题干、教具和原笔，
 * 从内容的实际位置取作答框。屏幕截图会截掉滚动区，还会把同一份答案的放大格再拍一遍。
 */
import type { HandInPaper } from '../../schema/index.ts';

type Context = CanvasRenderingContext2D;
type Layer = { rect: DOMRect; paint(ctx: Context): void };

// 保留图元到屏幕的变换。转动的图尺每个刻度都有自己的原点，数字和刻度线要一起转。
function vector(ctx: Context, svg: SVGSVGElement) {
  for (const el of svg.querySelectorAll<SVGGraphicsElement>('rect,path,polygon,ellipse,circle,text')) {
    if (el.closest('[data-paper-nav]')) continue;
    const m = el.getScreenCTM();
    if (!m) continue;
    const path = new Path2D(el.getAttribute('d') ?? '');
    if (el instanceof SVGPolygonElement) {
      // 剪开的纸有自己的闭合轮廓，保留实际留下的那一块。
      for (let i=0; i<el.points.numberOfItems; i++) {
        const { x, y } = el.points.getItem(i);
        if (i===0) path.moveTo(x,y);
        else path.lineTo(x,y);
      }
      path.closePath();
    } else if (el instanceof SVGRectElement) {
      path.roundRect(el.x.baseVal.value, el.y.baseVal.value, el.width.baseVal.value, el.height.baseVal.value, el.rx.baseVal.value);
    } else if (el instanceof SVGCircleElement) {
      path.arc(el.cx.baseVal.value, el.cy.baseVal.value, el.r.baseVal.value, 0, Math.PI * 2);
    } else if (el instanceof SVGEllipseElement) {
      path.ellipse(el.cx.baseVal.value, el.cy.baseVal.value, el.rx.baseVal.value, el.ry.baseVal.value, 0, 0, Math.PI * 2);
    }
    ctx.save();
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    if (el instanceof SVGTextElement) {
      const style = getComputedStyle(el);
      ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      ctx.textAlign = style.textAnchor === 'middle' ? 'center' : style.textAnchor === 'end' ? 'right' : 'left';
      const text = el.textContent ?? '', x = Number(el.getAttribute('x')), y = Number(el.getAttribute('y'));
      // 双圈刻度先描浅色边再填字，避免交卷图里的起边穿过 0° 和 180°。
      if (style.paintOrder.startsWith('stroke') && style.stroke !== 'none') {
        ctx.strokeStyle = style.stroke;
        ctx.lineWidth = parseFloat(style.strokeWidth);
        ctx.lineJoin = 'round';
        ctx.strokeText(text, x, y);
      }
      ctx.fillStyle = style.fill;
      ctx.fillText(text, x, y);
      ctx.restore();
      continue;
    }
    const fill = el.getAttribute('fill') ?? (el instanceof SVGEllipseElement || el instanceof SVGCircleElement ? getComputedStyle(el).fill : null);
    const stroke = el.getAttribute('stroke');
    if (fill && fill !== 'none') { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) {
      ctx.lineWidth = Number(el.getAttribute('stroke-width')) || 1;
      ctx.lineCap = ctx.lineJoin = 'round';
      const dash = el.getAttribute('stroke-dasharray');
      if (dash) ctx.setLineDash(dash.split(' ').map(Number));
      ctx.strokeStyle = stroke; ctx.stroke(path);
    }
    ctx.restore();
  }
}

function blank(ctx: Context, el: SVGSVGElement, { x, y, width: w, height: h }: DOMRect) {
  if (el.closest('.bk-lesson-gap,.bk-division-gap,.bk-grid-answers,.bk-study-line,.bk-product-line,.bk-practice-chart')) return;
  ctx.strokeStyle = '#7b9094'; ctx.lineWidth = 1.5;
  const circle = el.closest('.bk-practice-sum button:nth-child(2),.bk-practice-symbols,.bk-distance-compare,.bk-times-op,[data-task=operators] .bk-division-matrix,.bk-relation-split button:nth-child(2)');
  const box = circle || el.closest('.bk-track-marks,.bk-ld-place,.bk-page-equations,.bk-lesson-equation,[data-illustration="missing"],.bk-basket-task,' +
    '.bk-quotients[data-result=true],.bk-division-model,.bk-division-missing,.bk-division-machines,.bk-lesson-flower');
  if (box && !el.closest('.bk-division-line')) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, circle ? h / 2 :
      el.closest('.bk-lesson-flower') ? h * .32 : 5);
    ctx.fillStyle = 'white'; ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#7b9094'; ctx.fillRect(x, y + h, w, 1.5);
  }
}

function letters(layers: Layer[], style: CSSStyleDeclaration, rect: DOMRect, value: string) {
  if (!value.trim() || !rect.width || !rect.height) return;
  layers.push({ rect, paint(ctx) {
    ctx.fillStyle = style.color;
    ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(value, rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width);
  } });
}

function paperLayers(root: HTMLElement) {
  const layers: Layer[] = [], cells = new Map<string, DOMRect>();
  const range = document.createRange();
  function visit(node: Node) {
    if (node instanceof Text) {
      if (!node.data.trim()) return;
      const parent = node.parentElement!;
      // 量边按钮也是格名。交卷图不画按钮底色，沿用这一行的字色，避免选中时白字落在白底上。
      const style = getComputedStyle(parent.matches('button[data-measure]') ? parent.parentElement! : parent);
      // 同伴听写时数位表留在原位，隐藏的原数不能出现在提问附图里。
      if (style.visibility === 'hidden') return;
      range.selectNodeContents(node);
      if (range.getClientRects().length <= 1) {
        letters(layers, style, range.getBoundingClientRect(), node.data);
      } else {
        // 按实测换行位置画长题干，保留原题中的标点和算式间隔。
        let start = 0;
        for (const ch of node.data) {
          range.setStart(node, start);
          range.setEnd(node, start += ch.length);
          // 换行首字可能还带上一行末尾的光标框，合并两框会把字画到两行中间。
          const rect = Array.from(range.getClientRects()).find(r => r.width > 0);
          if (rect) letters(layers, style, rect, ch);
        }
      }
      return;
    }
    if (!(node instanceof Element) || node.matches('.bk-paper-number,[data-paper-nav],[hidden]')) return;
    const rect = node.getBoundingClientRect();
    const { x, y, width: w, height: h } = rect;
    const field = node.getAttribute('data-paper-cell');
    if (field) cells.set(field, rect);
    if (node instanceof SVGSVGElement || node instanceof HTMLInputElement) {
      // WebKit 对零宽 SVG 仍可能返回未缩放的坐标变换，不能把隐藏的旧笔铺到整张卷上。
      if (!w || !h) return;
      if (node.dataset.cell) cells.set(node.dataset.cell, rect);
      if (node instanceof SVGSVGElement) {
        layers.push({ rect, paint(ctx) {
          if (node.matches('.bk-page-field')) blank(ctx, node, rect);
          vector(ctx, node);
        } });
      } else if (!node.closest('.bk-oral-block')) {
        // 长问句按同框的多行原文绘制，避免把输入框里横向滚动的一行再画一遍。
        letters(layers, getComputedStyle(node), rect, node.value);
      }
      return;
    }
    if (node instanceof HTMLCanvasElement) {
      const fit = getComputedStyle(node).objectFit === 'contain';
      layers.push({ rect, paint(ctx) {
        ctx.globalCompositeOperation = 'multiply';
        const k = Math.min(w / node.width, h / node.height);
        const dw = fit ? node.width * k : w, dh = fit ? node.height * k : h;
        if (node.width && node.height) ctx.drawImage(node, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } });
      return;
    }
    if (node.matches('.bk-math-options button,.bk-product-place,.bk-product-carry,[data-tray],[data-piece],.bk-division-family,.bk-lesson-cards span,.bk-division-game > span,' +
      '.bk-zoo-plan button,.bk-wn-rank button,.bk-practice-chart > div,.bk-match-expression,.bk-match-rhyme,.bk-study-cell,.bk-symbol-rows > .bk-paper-row,.bk-times-table,.bk-times-table > span,.bk-times-row > div:last-child')) {
      const style = getComputedStyle(node);
      layers.push({ rect, paint(ctx) {
        const radius = style.borderTopLeftRadius.endsWith('%') ? Math.min(w, h) / 2 : parseFloat(style.borderTopLeftRadius);
        ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
        ctx.fillStyle = style.backgroundColor; ctx.fill();
        if (style.borderStyle !== 'none') {
          ctx.strokeStyle = style.borderColor; ctx.lineWidth = parseFloat(style.borderTopWidth); ctx.stroke();
        }
      } });
    }
    const from = layers.length;
    node.childNodes.forEach(visit);
    // 交卷时把固定在滚动区顶部的列号还原到表格开头，避免盖住某一行原笔。
    if (node.hasAttribute('data-paper-head')) translate(from, 0, node.parentElement!.getBoundingClientRect().top - y);
  }
  function translate(from: number, dx: number, dy: number) {
    if (!dx && !dy) return;
    for (let i = from; i < layers.length; i++) {
      const { paint, rect } = layers[i];
      layers[i] = {
        rect: new DOMRect(rect.x + dx, rect.y + dy, rect.width, rect.height),
        paint(ctx) { ctx.translate(dx, dy); paint(ctx); },
      };
    }
  }
  // 题干固定在卷首，滚走的行也必须排在它下方。只移动绘图坐标，避免拍照时滚动孩子的答卷。
  const scroll = root.querySelector('.bk-lesson-question');
  root.querySelectorAll('.bk-lesson-heading,.bk-lesson-question,.bk-lesson-work,.bk-piano-paper,.bk-answer-sheet').forEach(el => {
    const from = layers.length;
    visit(el);
    if (el !== scroll || (!scroll.scrollTop && !scroll.scrollLeft)) return;
    const dx = scroll.scrollLeft, dy = scroll.scrollTop;
    for (const [id, box] of cells) cells.set(id, new DOMRect(box.x + dx, box.y + dy, box.width, box.height));
    translate(from, dx, dy);
  });
  return { layers, cells };
}

function paint(layers: Layer[], frame: DOMRect, ratio: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(frame.width * ratio));
  canvas.height = Math.max(1, Math.round(frame.height * ratio));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / frame.width, canvas.height / frame.height);
  ctx.translate(-frame.x, -frame.y);
  for (const layer of layers) {
    ctx.save(); layer.paint(ctx); ctx.restore();
  }
  return canvas;
}

/** 提问附图在课本原图下面拼接，沿用当前课页与手写格的位置和宽度。 */
export function lessonPaperShot(root: HTMLElement) {
  const { layers, cells } = paperLayers(root);
  const frame = bounds(layers, cells);
  return paint(layers, frame, Math.min(1, 2048 / Math.max(frame.width, frame.height)));
}

function bounds(layers: Layer[], cells: Map<string, DOMRect>) {
  // 口述框按实际换行的文字绘制，短问句可能比整行输入区窄。图里也要容得下完整的作答框。
  const rects = [...layers.map(layer => layer.rect), ...cells.values()];
  const l = Math.min(...rects.map(a => a.left)) - 12, r = Math.max(...rects.map(a => a.right)) + 12;
  const t = Math.min(...rects.map(a => a.top)) - 12, b = Math.max(...rects.map(a => a.bottom)) + 12;
  return new DOMRect(l, t, r - l, b - t);
}

/** 只取真实题面和所有作答位置。卷尾留白、选中底色和放大的白板都不入图。 */
export function capturePaper(root: HTMLElement, ids: string[]): HandInPaper {
  // 从原书裁出的题图不能缺席。空白的 canvas 也有默认宽高，须等实际画完才能交卷。
  if (root.querySelector('.bk-lesson-crop:not([data-ready])')) throw new Error('题图尚未画完');
  const { layers, cells } = paperLayers(root);
  const frame = bounds(layers, cells);
  const { left: l, top: t } = frame;
  const x = (v: number) => Math.round((v - l) / frame.width * 1000);
  const y = (v: number) => Math.round((v - t) / frame.height * 1000);
  const fields: HandInPaper['fields'] = root.querySelector('.bk-lesson-links') ? [] : ids.map(cell => {
    const rect = cells.get(cell);
    if (!rect) throw new Error('交卷图缺少作答位置');
    return { cell, box: [x(rect.left), y(rect.top), x(rect.right), y(rect.bottom)] };
  });
  // 长卷同时放大表和除法式，给每个手写字符留够转录所需的像素。
  const canvas = paint(layers, frame, (ids.length > 96 ? 3072 : 2048) / Math.max(frame.width, frame.height));
  try {
    for (const quality of [.94, .82, .65]) {
      const image = canvas.toDataURL('image/jpeg', quality);
      if (image.startsWith('data:image/jpeg;base64,') && image.length < 2_790_000) return { image, fields };
    }
    throw new Error('交卷图无法生成');
  } finally {
    // iPad 连做多题时及时释放大画布，后续重发直接用编码后的同一张图。
    canvas.width = canvas.height = 0;
  }
}
