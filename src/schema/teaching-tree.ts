/**
 * 随书教具 API 2，制稿回放与舞台共用。每帧交付一棵有限的图形或试做树，不能交付 DOM、事件代码或外部引用。
 * 跟学只画 SVG。试做的事件属性只给动作编号，坐标取当前图的逻辑单位，程序看不到页面、原笔或相邻小问。
 */
import { treeNodes } from './teaching-nodes.ts';
export { treeNodes } from './teaching-nodes.ts';
import type { StageViews } from './book-stage.ts';
import type { TeachingToolRef } from './book-teaching-tool.ts';
import type { LessonPicture } from './book-lesson-steps.ts';
import type { MathPart, MathPicture } from './book-lesson-part.ts';

export type TeachingView = Pick<MathPicture, 'tool' | 'graph' | 'piece'> | Exclude<LessonPicture, MathPicture>;
export type TeachingTreeEvent = {
  type: 'click' | 'change' | 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'keydown';
  target: string; value?: string; checked?: boolean; key?: string;
  x?: number; y?: number; width?: number; height?: number;
};
type Style = Record<string, string | number>;
export type TeachingProps = Record<string, string | number | boolean | Style>;
export type TeachingNode = string | number | null | [string, TeachingProps, ...TeachingNode[]];
export type TeachingTreeFrame = { state: Record<string, unknown>; tree: TeachingNode | TeachingNode[] };
export type TeachingTreeInput = {
  api: 2; mode: 'guide' | 'paper'; params: TeachingToolRef['params']; seed: number;
  picture: TeachingView | { tool: unknown }; part?: MathPart; state: TeachingTreeFrame['state'];
  event: { type: 'show'; beat: number; step: number; fraction: number; demo?: string[]; finished?: boolean } | { type: 'open' } | TeachingTreeEvent;
};

const words = (s: string) => new Set(s.split(/\s+/));
const svg = words('svg g path text tspan rect line circle ellipse polygon polyline clipPath defs radialGradient stop');
const html = words('div span p small label b i strong output button input select option details summary table thead tr th tbody td br wbr');
const channels = words('onClick onChange onPointerDown onPointerMove onPointerUp onPointerCancel onLostPointerCapture onKeyDown');
const metrics = words('x y cx cy r rx ry x1 y1 x2 y2 width height fillOpacity opacity strokeWidth strokeOpacity fontSize fontWeight letterSpacing pathLength strokeDashoffset offset textLength');
const labels = words('role aria-label aria-pressed aria-disabled aria-live aria-expanded aria-hidden aria-valuetext aria-haspopup');
const enums = words('textAnchor strokeLinecap strokeLinejoin fillRule fontStyle fontFamily paintOrder dominantBaseline preserveAspectRatio pointerEvents vectorEffect lengthAdjust overflow');
const css = words(`width maxWidth display textAlign fontSize margin color gap minHeight padding marginTop background alignItems maxHeight justifyContent border accentColor cursor touchAction gridTemplateColumns borderRadius minWidth height gridColumn overflowWrap lineHeight flexWrap pointerEvents flex transform gridArea gridRow borderColor aspectRatio marginBottom marginRight boxShadow marginBlock whiteSpace position borderBottomColor transformOrigin paddingInline flexShrink borderTop overflowY fontFamily opacity fontVariantNumeric left top tableLayout borderCollapse`);
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const n = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= 1e7;
const token = /^[a-zA-Z0-9_:.-]{1,96}$/;
const local = /^url\(#[a-zA-Z0-9_:.-]{1,96}\)$/;
function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error('教具画面不符合约定：' + reason);
}

function safeStyle(v: unknown) {
  return object(v) && Object.entries(v).every(([name, value]) => {
    if (name === '--grid-ratio' || name === '--grid-cols') return n(value) && value > 0 && value <= 64;
    if (name === 'animationDelay') return typeof value === 'string' && /^\d{1,4}(?:\.\d+)?ms$/.test(value);
    if (name === 'transition') return typeof value === 'string' && /^transform (?:0?\.\d{1,3}|1)s ease-in-out$/.test(value);
    if (!css.has(name)) return false;
    if (name === 'position') return value === 'relative' || value === 'absolute' || value === 'static';
    if (n(value)) return true;
    if (typeof value !== 'string' || value.length > 192 || !/^[a-zA-Z\d%# .,()+/-]*$/.test(value)) return false;
    // 禁止外链、转义、变量和表达式。只接受数值布局和颜色常用的函数。
    return !value.includes('/*') && [...value.matchAll(/([a-zA-Z-]+)\s*\(/g)].every(([, fn]) =>
      /^(?:calc|clamp|min|max|minmax|repeat|rgb|rgba|translate|translateX|translateY|rotate|scale)$/.test(fn));
  });
}

function safeProp(tag: string, k: string, v: unknown, graphic: boolean, guide: boolean) {
  if (k === 'style') return safeStyle(v);
  if (n(v)) v = String(v);
  if (typeof v !== 'string' && typeof v !== 'boolean') return false;
  if (labels.has(k) || k === 'key') return String(v).length <= 512;
  if (/^data-[a-z0-9-]{1,40}$/.test(k)) return !guide && !/^data-(?:paper-cell|group|roll|zone|instrument|tool|start)/.test(k) && String(v).length <= 96;
  if (channels.has(k)) return !guide && typeof v === 'string' && token.test(v);
  if (k === 'className') return typeof v === 'string' && v.length <= 256 && v.split(/\s+/).every(c => !c || /^bk-[a-z0-9-]+$/i.test(c));
  if (k === 'tabIndex') return !guide && (v === '0' || v === '-1');
  if (!graphic) {
    if (k === 'type') return tag === 'button' && v === 'button' || tag === 'input' && (v === 'checkbox' || v === 'range');
    if (k === 'value') return typeof v === 'string' && v.length <= 256;
    if (k === 'disabled' || k === 'checked' || k === 'open') return typeof v === 'boolean';
    if (k === 'scope') return v === 'col' || v === 'row';
    return (k === 'min' || k === 'max' || k === 'step') && typeof v === 'string' && (n(Number(v)) || k === 'step' && v === 'any');
  }
  if (typeof v !== 'string') return false;
  if (metrics.has(k)) return n(Number(v.replace(/(?:px|em|%)$/, ''))) || k === 'fontWeight' && /^(?:normal|bold)$/.test(v);
  if (enums.has(k)) return /^[a-zA-Z0-9,_ -]{1,100}$/.test(v);
  switch (k) {
    case 'id': return token.test(v);
    case 'clipPath': return local.test(v);
    case 'stroke': case 'fill': case 'color': case 'stopColor':
      return /^(?:#[a-fA-F0-9]{3,8}|[a-zA-Z]+|rgba?\([\d ,.%]+\))$/.test(v) || local.test(v);
    case 'd': return v.length <= 65536 && /^[0-9. ,+MmZzLlHhVvCcSsQqTtAaEe-]*$/.test(v);
    case 'points': case 'viewBox': case 'strokeDasharray': return v.length <= 32768 && /^[0-9. ,+Ee-]*$/.test(v);
    case 'transform': return v.length <= 512 && /^(?:(?:translate|rotate|scale|skewX|skewY|matrix)\([0-9. ,+Ee-]+\)[ ,]*)*$/.test(v);
    default: return false;
  }
}

export function validateTeachingTree(value: unknown, mode: TeachingTreeInput['mode'], view?: keyof NonNullable<StageViews>): asserts value is TeachingTreeFrame {
  check(object(value) && Object.keys(value).every(k => k === 'tree' || k === 'state') && object(value.state), '结构');
  const guide = mode === 'guide';
  let count = 0;
  function walk(node: unknown, graphic: boolean, depth: number) {
    check(++count <= 4096 && depth <= 32, '节点数或深度');
    if (node === null || n(node) || typeof node === 'string' && node.length <= 8192) return;
    check(Array.isArray(node) && typeof node[0] === 'string' && object(node[1]), '图元');
    const [tag, props] = node;
    const drawing = graphic || tag === 'svg';
    check((drawing ? svg : html).has(tag), '不支持的节点 ' + tag.slice(0, 48));
    if (props['data-sample'] !== undefined) {
      const size = (v: unknown) => typeof v === 'number' && v > 0 && v <= 16384;
      check(view === 'example' && tag === 'g' && node.length === 2 &&
        (props['data-sample'] === 'page' || props['data-sample'] === 'texture') &&
        size(props['data-width']) && size(props['data-height']), '例题图样');
    }
    if (props['data-gesture'] !== undefined) {
      const xy = (s: unknown) => typeof s === 'string' && /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(s)
        && s.split(',').every(v => Math.abs(Number(v)) <= 10000);
      const gesture = props['data-gesture'];
      check(tag === 'g' && node.length === 2 && xy(props['data-from']) && (gesture === 'tap' ||
        (gesture === 'drag' || gesture === 'swipe') && xy(props['data-to'])) &&
        (props['data-rise'] === undefined || n(props['data-rise']) && Math.abs(props['data-rise']) <= 10000), '手势坐标');
    }
    check(tag !== 'input' || Object.hasOwn(props, 'type'), '输入类型');
    check(!['input', 'br', 'wbr'].includes(tag) || node.length === 2, '空节点');
    for (const [key, v] of Object.entries(props)) {
      check(safeProp(tag, key, v, drawing, guide), '不支持的属性 ' + tag + '.' + key.slice(0, 48));
    }
    for (let i = 2; i < node.length; i++) walk(node[i], drawing, depth + 1);
  }
  const roots = treeNodes(value.tree as TeachingTreeFrame['tree']);
  if (view) check(!guide && roots.length > 0, '缺少附加画面');
  if (view === 'example') check(roots.length === 1 && Array.isArray(roots[0]) && roots[0][0] === 'svg', '例题须交付一张图');
  for (const item of roots) walk(item, guide, 1);
  check(new TextEncoder().encode(JSON.stringify(value.state)).length <= 16384, '局面过大');
  check(JSON.stringify(value).length <= 524288, '画面过大');
}

// 前一帧没有声明的动作，或已经禁用的控件，即使排在一次异步拖动之后也不能触发。
export function teachingTreeAllows(frame: TeachingTreeFrame, event: TeachingTreeEvent): boolean {
  function match(node: TeachingNode): boolean {
    if (!Array.isArray(node)) return false;
    const [tag, props, ...children] = node;
    if (props.disabled || props['aria-disabled'] === true) return false;
    const channel = Object.keys(props).find(k => channels.has(k) && (k.slice(2).toLowerCase() === event.type || event.type === 'pointercancel' && k === 'onLostPointerCapture'));
    if (!channel || props[channel] !== event.target) return children.some(match);
    if (event.type === 'change') {
      if (tag === 'select') return children.some(c => Array.isArray(c) && c[0] === 'option' && String(c[1].value ?? c[2]) === event.value);
      if (tag !== 'input') return false;
      if (props.type === 'checkbox') return typeof event.checked === 'boolean';
      const value = Number(event.value);
      const min = Number(props.min ?? 0);
      if (typeof event.value !== 'string' || !event.value.trim() || !n(value) || value < min || value > Number(props.max ?? 100)) return false;
      if (props.step === 'any') return true;
      const step = Number(props.step ?? 1), tick = (value - min) / step;
      return step > 0 && Math.abs(Math.round(tick) - tick) < 1e-7;
    }
    if (event.type === 'keydown') return /^(?:Arrow(Up|Down|Left|Right)|Enter| |Home|End|Escape)$/.test(event.key ?? '');
    return event.type === 'click' || [event.x, event.y, event.width, event.height].every(n);
  }
  return treeNodes(frame.tree).some(match);
}
