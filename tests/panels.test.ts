/**
 * 分格的四张样纸、逐件续排、固定画幅和漫画首页。基准取自 2026-12-02 的设计稿；
 * 把样例和格组尺寸留在这里，干净检出仓库也能验证。30 件的实耗时由跑手单独测。
 */
import { isDeepStrictEqual as equal } from 'node:util';
import {
  PANEL_SHAPES, panelFrame, panelNearSeam, panelSheet, panelSpread,
  type PanelCell, type PanelItem, type PanelLayout, type PanelPaper,
} from '../src/shared/panels.ts';
import { check, done } from './_check.ts';

const widths = [390, 820, 1180];
const samples = {
  封面: { ratio: 0.707 }, 横照片: { ratio: 4 / 3 }, 竖照片: { ratio: 0.75 }, 视频: { ratio: 16 / 9 },
  字卡: { shape: '常竖' }, 两字词: { shape: '长横' }, 三字词: { shape: '条横' }, 句子: { shape: '通栏' },
} as const;
function pieces(type: keyof typeof samples, tier: PanelItem['tier'], count = 1): PanelItem[] {
  return Array.from({ length: count }, () => ({ id: type, tier, ...samples[type] }));
}
function numbered(items: PanelItem[]): PanelItem[] {
  return items.map((item, i) => ({ ...item, id: `${i + 1}·${item.id}` }));
}
const presets = {
  混排: numbered([...pieces('封面', '大'), ...pieces('横照片', '小', 4), ...pieces('封面', '中', 2),
    ...pieces('视频', '中'), ...pieces('竖照片', '小', 3), ...pieces('句子', '中')]),
  一大两小: numbered([...pieces('封面', '中'), ...pieces('横照片', '小', 2), ...pieces('封面', '中'),
    ...pieces('横照片', '小', 2), ...pieces('视频', '中'), ...pieces('竖照片', '小', 2), ...pieces('句子', '中')]),
  字卡: numbered(pieces('字卡', '小', 14)),
  听写: numbered([...pieces('两字词', '小', 2), ...pieces('三字词', '小', 2), ...pieces('句子', '中'), ...pieces('两字词', '小', 3)]),
};

// 每串依次为件数、格组状态、格组宽高（四舍五入到 1pt）。顺序对应三种纸宽。
const reference = {
  混排: [
    '3封358×251 6封358×517 2白206×140 1封358×72',
    '8封788×274 3白309×138 1封788×72',
    '9白836×266 2白203×138 1封1148×72',
  ],
  一大两小: [
    '6封358×511 2封358×129 1白101×143 1封358×72',
    '9白477×430 1封788×72', '9白473×426 1封1148×72',
  ],
  字卡: [
    '3封358×161 3封358×161 3封358×161 3封358×161 2开206×140',
    '7封788×150 7封788×150', '9封1148×170 5开519×138',
  ],
  听写: [
    '2封358×88 2封358×62 1封358×72 2封358×88 1开170×85',
    '4封788×79 1封788×72 3开520×84', '4白767×77 1封1148×72 3开516×83',
  ],
};
const label = { sealed: '封', gap: '白', open: '开' };
const sizes = { 小: 120, 中: 170, 大: 240 };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-8;
const cellsOf = (layout: PanelLayout) => layout.groups.flatMap(g => g.cells);
const ids = (cells: PanelCell[]) => cells.map(c => c.item.id);

for (const name of Object.keys(presets) as (keyof typeof presets)[]) {
  const items = presets[name];
  const thirty = numbered(Array.from({ length: 30 }, (_, i) => items[i % items.length]));
  const times: string[] = [];
  for (const [index, width] of widths.entries()) {
    const id = `${name} ${width}`;
    const start = performance.now();
    const many = panelSheet(thirty, { width });
    const ms = performance.now() - start;
    times.push(`${width} 宽 ${ms.toFixed(2)}ms`);
    check(`${id} 的 30 件在 50ms 内排完`, ms <= 50 && cellsOf(many).length === 30, String(ms));

    const layout = panelSheet(items, { width });
    const summary = layout.groups.map(g => `${g.cells.length}${label[g.state]}${Math.round(g.rect.w)}×${Math.round(g.rect.h)}`).join(' ');
    check(`${id} 的格组和样张一致`, summary === reference[name][index], summary);
    const cells = cellsOf(layout);
    const order = cells.slice().sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
    check(`${id} 的格子依上沿、左沿逐件读到`, equal(ids(order), items.map(c => c.id)));
    check(`${id} 叶格扣缝后保持精确比例和档的范围`, cells.every(c => {
      if (c.shape === '通栏') return c.rect.w === width - 32;
      const scale = Math.sqrt(c.rect.w * c.rect.h) / sizes[c.item.tier];
      return near(c.rect.w / c.rect.h, PANEL_SHAPES[c.shape]) && scale >= 0.7 && scale <= 1.5;
    }));
    check(`${id} 每件都在纸内且相互至少隔一道缝`, cells.every(({ rect: a }, i) =>
      a.x >= 16 && a.y >= 16 && a.x + a.w <= width - 16 + 1e-8 && a.y + a.h <= layout.height - 16 + 1e-8 &&
      cells.slice(i + 1).every(({ rect: b }) =>
        a.x + a.w + 8 <= b.x + 1e-8 || b.x + b.w + 8 <= a.x + 1e-8 || a.y + a.h + 8 <= b.y + 1e-8)));

    let prev = panelSheet([], { width });
    for (const [i, item] of items.entries()) {
      const before = JSON.stringify(prev);
      const next = panelSheet([item], prev);
      const stable = prev.groups.filter(g => g.state !== 'open');
      check(`${id} 第 ${i + 1} 件复用封住的格组，之前的结果仍可读`,
        stable.every((g, j) => g === next.groups[j]) && JSON.stringify(prev) === before);
      check(`${id} 第 ${i + 1} 件一次排和逐件排坐标完全一致`, equal(next, panelSheet(items.slice(0, i + 1), { width })));
      prev = next;
    }
    check(`${id} 转屏后转回原纸宽可以复现`,
      equal(layout, panelSheet(cellsOf(panelSheet(items, { width: widths[(index + 1) % 3] })).map(c => c.item), { width })));
  }
  console.log(`${name} 30 件 · ${times.join('，')}`);
}

const square: PanelItem = { id: '方', shape: '方', tier: '小' };
const band: PanelItem = { id: '一行', shape: '通栏', tier: '中' };
const wide: PanelPaper = { width: 1000, gap: 11, margin: 0 };
{
  const three = panelSheet(presets.一大两小.slice(0, 3), { width: 390 });
  const [a, b, c] = cellsOf(three).map(cell => cell.rect);
  check('一大两小的封面左置，右端两张横照片上下等宽叠放', a.y === b.y && near(a.x + a.w + 8, b.x)
    && b.x === c.x && near(b.w, c.w) && near(b.y + b.h + 8, c.y) && near(a.y + a.h, c.y + c.h));
  const cards = presets.字卡;
  check('第 4 张并入会缩过头时，把先来的 3 张撑满封住', panelSheet(cards.slice(0, 3), { width: 390 }).groups[0].state === 'open'
    && equal(panelSheet(cards.slice(0, 4), { width: 390 }).groups.map(g => g.state), ['sealed', 'open']));
  const max = panelSheet(cards, { width: 5000 });
  check('格组最多 9 件，第十件开下一格组', equal(max.groups.map(g => g.cells.length), [9, 5]));
}
{
  function at(size: number, withBand = false) {
    return panelSheet(withBand ? [square, band] : [square], { width: 100, margin: 0, sizes: [size, 120, 140] }).groups[0];
  }
  check('92% 含等号，略低时保留自然宽', at(92).state === 'sealed' && at(92).rect.w === 100 && at(91.999).state === 'open');
  check('74% 含等号，遇到通栏才封住，低于阈值在右边留白', at(74, true).state === 'sealed'
    && at(73.999, true).state === 'gap' && near(at(73.999, true).rect.w, 73.999));
  const strict = panelSheet([square, band], { width: 100, margin: 0, sizes: [92, 100, 140], scaleRange: [1, 1], bandHeights: [30, 42, 60] });
  check('档的上限挡住撑满，仍可留白封住。通栏独占整行且高度可调', strict.groups[0].state === 'gap'
    && strict.groups[0].rect.w === 92 && equal(strict.groups[1].rect, { x: 0, y: 100, w: 100, h: 42 }));
  function pair(small: number, medium: number) {
    return panelSheet([square, { ...square, id: '中方', tier: '中', minShort: 105 }],
      { width: 210, margin: 0, gap: 0, sizes: [small, medium, 240] });
  }
  const exact = pair(70, 150);
  check('两方格一格 1.5 倍、一格 0.7 倍可以合排，两条边都精确', exact.groups.length === 1
    && cellsOf(exact).every(c => c.rect.w === 105 && c.rect.w === c.rect.h));
  check('上限或下限越过一点就另开格组', pair(69.99, 150).groups.length === 2 && pair(70, 150.01).groups.length === 2);
  check('单件超宽时缩到整行', equal(panelSheet([square], { width: 40, margin: 0 }).groups[0].rect, { x: 0, y: 0, w: 40, h: 40 }));
}
{
  const photos: PanelItem[] = [1 / Math.SQRT2, 3 / 4, 16 / 9, 2 ** 0.25].map((ratio, i) => ({ id: String(i), tier: '中', ratio }));
  const cells = cellsOf(panelSheet(photos, wide));
  check('A4、3∶4、16∶9 和两格型中点的填入率', cells.every((c, i) =>
    near(c.fill, [1, (1 / Math.SQRT2) / 0.75, 8 / 9, 2 ** -0.25][i])));
  check('天然比例完整居中且一边贴边', cells.every(({ item, rect: r, content: c, fill }) =>
    near(c.w / c.h, item.ratio!) && (near(c.w, r.w) || near(c.h, r.h))
    && near(c.x * 2 + c.w, r.x * 2 + r.w) && near(c.y * 2 + c.h, r.y * 2 + r.h)
    && near(c.w * c.h / (r.w * r.h), fill)));
  const constrained: PanelItem = { id: '框', ratio: 4 / 3, range: [1.5, 3], tier: '中' };
  const locked = cellsOf(panelSheet([constrained, { ...constrained, id: '伸缩', ratio: undefined, range: [0.7, 1.4] }], wide));
  check('允许的区间内按填入率选格，单给区间时取最靠近几何中点的格型', locked[0].shape === '长横' && locked[1].shape === '方');
}
{
  const frame = { width: 390, height: 192 };
  const four = presets.字卡.slice(0, 4);
  const full = panelFrame(four, frame);
  check('矮画幅最后还能并下第 4 张', cellsOf(full).length === 4 && full.height <= frame.height && !full.reason);
  const partial = panelFrame(four.slice(0, 2), frame);
  check('落盘读回后续排固定画幅', equal(panelFrame(four.slice(2), JSON.parse(JSON.stringify(partial))), full));
  const oneBand = panelFrame([band, { ...band, id: '二' }, square], { width: 390, height: 104 });
  check('通栏贴到底边算放得下，按顺序交还剩下的全段和高度原因', oneBand.height === 104 && oneBand.reason === 'frame-height'
    && equal(oneBand.remaining.map(c => c.id), ['二', '方']));
  check('满幅后追加仍接在剩余件后面，换画幅可接着排', equal(panelFrame([band], oneBand).remaining, [...oneBand.remaining, band])
    && panelFrame(oneBand.remaining, { width: 390, height: 500 }).remaining.length === 0);
  const invalid: PanelItem = { id: '无格型', tier: '小', range: [3, 4] };
  for (const [item, reason] of [[invalid, 'no-shape'], [{ ...square, minShort: 250 }, 'min-short-side'],
    [{ ...band, minShort: 73 }, 'min-short-side']] as const) {
    const layout = panelFrame([square, item, band], { width: 390, height: 1000 });
    check(`硬约束 ${item.id} 的原因和余件`, layout.reason === reason && equal(layout.remaining, [item, band]) && cellsOf(layout).length === 1);
  }
  check('纸再长也放不下的最小短边可定位到件', panelSheet([{ ...square, minShort: 100 }], { width: 60, margin: 0 }).reason === 'min-short-side');
  check('页边占完纸宽时交还首件', panelFrame([band], { width: 32, height: 100 }).reason === 'paper-width');
}
{
  function group(shapes: NonNullable<PanelItem['shape']>[], tiers: PanelItem['tier'][]): PanelItem[] {
    return shapes.map((shape, i) => ({ id: String.fromCharCode(65 + i), shape, tier: tiers[i], minShort: 76 }));
  }
  const tierIndex = { 小: 0, 中: 1, 大: 2 };
  const english = group(['常竖','常竖','长横','常横'], ['中','中','中','小']);
  const math = group(['常竖','常竖','长横','长横'], ['大','中','中','中']);
  const chinese = group(['常竖','常竖','常横','方'], ['大','中','中','小']);
  const astra = group(['条横','常横','常横','方','长竖'], ['中','小','小','大','中']);
  function home(width: number, height: number, gap = 18) {
    const sizes: [number, number, number] = width < 500 ? [120,145,195] : width < 840 ? [120,190,275] : [120,250,325];
    return { width, height, gap, margin: 0, sizes };
  }
  for (const gap of [0,18]) for (const [width, height] of [[344,510],[644,848],[981,440]]) {
    const frame = home(width, height, gap);
    for (const [subject, items] of Object.entries({ 语文: chinese, 数学: math, 英语: english })) {
      const layout = panelSpread(items, frame), cells = cellsOf(layout), rects = cells.map(c => c.rect);
      const label = subject + ' ' + width + ' 宽、' + gap + ' 缝';
      check(label + ' 全部按上沿和左沿读到', !layout.reason && equal(ids(cells), items.map(c => c.id)) &&
        equal(ids([...cells].sort((a,b) => near(a.rect.y, b.rect.y) ? a.rect.x-b.rect.x : a.rect.y-b.rect.y)), ids(cells)));
      check(label + ' 保持格框比例、档、最小短边和白缝', cells.every(({ item, rect: r }, i) => {
        const scale = Math.sqrt(r.w * r.h) / frame.sizes[tierIndex[item.tier]];
        return near(r.w / r.h, PANEL_SHAPES[item.shape as keyof typeof PANEL_SHAPES]) && Math.min(r.w,r.h) >= 76 - 1e-8 &&
          scale >= .7 - 1e-8 && scale <= 1.5 + 1e-8 && r.x >= 0 && r.y >= 0 && r.x+r.w <= width+1e-8 &&
          r.y+r.h <= layout.height+1e-8 && rects.slice(i+1).every(b =>
            r.x+r.w+gap <= b.x+1e-8 || b.x+b.w+gap <= r.x+1e-8 || r.y+r.h+gap <= b.y+1e-8);
      }));
      check(label + ' 没有将通未通的格线', !panelNearSeam(rects, gap));
    }
  }
  const wide = home(981,440);
  const oldEn = panelSpread(english, wide, 'original'), newEn = panelSpread(english, wide);
  const [a,b,c,d] = cellsOf(newEn).map(c => c.rect);
  check('横屏英语以两册贯通上下，右栏共左沿，末行的空白比单词本独占一行小',
    panelNearSeam(cellsOf(oldEn).map(c => c.rect),18) && a.y === b.y && near(b.y,c.y) && near(c.x,d.x)
    && near(a.h,b.h) && near(d.y+d.h,a.h) && near(c.x+c.w,wide.width) && c.w-d.w > 100 && wide.width-d.x-d.w < 210);
  const [m,n,u,v] = cellsOf(panelSpread(math,wide)).map(c => c.rect);
  check('横屏数学满宽，两段视频左、右边贯通，横缝止在书边', m.y === n.y && n.y === u.y && near(u.x,v.x) &&
    near(u.x+u.w,wide.width) && near(v.x+v.w,wide.width) && near(u.y+u.h+18,v.y) && near(m.h,v.y+v.h));
  const originalFive = cellsOf(panelSpread(astra,home(981,736))).map(c => c.rect);
  const [main, upper, lower, square, portrait] = originalFive;
  check('Astra 五格共外沿，B/C 精确共线，和 E 的左边明显错开', near(upper.x,lower.x) && near(main.x,square.x)
    && near(main.y+main.h,lower.y+lower.h) && near(square.y,portrait.y) && near(lower.x+lower.w,portrait.x+portrait.w)
    && upper.x-portrait.x > 100 && !panelNearSeam(originalFive,18));
  const nearFive = group(['常竖','方','方','常竖','长竖'], ['中','小','小','大','中']);
  const rectsOf = (layout: PanelLayout) => cellsOf(layout).map(c => c.rect);
  check('旧五格交界处的近缝在整排后消失',
    panelNearSeam(rectsOf(panelSheet(nearFive,wide)),18) && !panelNearSeam(rectsOf(panelSpread(nearFive,wide)),18));
  const seven = Object.entries(PANEL_SHAPES).map(([shape, ratio]) => ({ id: shape, tier: '中' as const, ratio }));
  for (const gap of [0,18]) {
    const layout = panelSpread(seven,home(644,848,gap));
    check('七种天然比例全部保留在可见格框，缝宽 ' + gap, cellsOf(layout).length === 7 && cellsOf(layout).every(c =>
      c.shape === c.item.id && near(c.rect.w / c.rect.h,c.item.ratio!) && near(c.fill,1)));
  }
  const transposed = (rs: typeof originalFive) => rs.map(r => ({ x:r.y, y:r.x, w:r.h, h:r.w }));
  for (const gap of [0,18]) {
    const cuts = (offset: number) => [{ x:0,y:0,w:120,h:120 },{ x:120+gap,y:0,w:120,h:120 },
      { x:0,y:120+gap,w:120+offset,h:120 },{ x:120+gap+offset,y:120+gap,w:120-offset,h:120 }];
    for (const turn of [(rs: typeof originalFive) => rs, transposed]) {
      check('横竖切口同判，准许贯通和明确错开，能找出 5.27px 近缝，缝宽 ' + gap,
        !panelNearSeam(turn(cuts(0)),gap) && panelNearSeam(turn(cuts(5.27)),gap) && !panelNearSeam(turn(cuts(49)),gap));
    }
  }
  const hard: PanelItem = { id: '大于档的小方', shape: '方', tier: '小', minShort: 290 };
  const stopped = panelSpread([english[0],hard,english[1]], wide);
  check('已知件整排遇到硬尺寸矛盾时按读序交回余件', stopped.reason === 'min-short-side' && equal(stopped.remaining,[hard,english[1]]));
  const dense = Array.from({length:36}, (_,i) => ({ ...english[i%4], id:String(i) }));
  const long = panelSpread(dense,home(344,320));
  check('长纸收下全部入口，转回原尺寸逐格复现', long.height > 320 && equal(ids(cellsOf(long)),dense.map(c=>c.id))
    && equal(long,panelSpread(cellsOf(panelSpread(dense,wide)).map(c=>c.item),home(344,320))));
}
done();
