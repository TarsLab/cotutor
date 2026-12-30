/**
 * sheet@1 的公开交换格式。作答程序只收到本问按序编号的原笔和事件，
 * 输出受限图元及本次操作要换掉的点列。没有 DOM、脚本、地址、真实格号或任意宿主回调。
 * 通过整帧校验后才挂载或落笔，失败时保留此前的原笔。
 */
import type { BookInk } from './lesson.ts';
import type { MathPart } from './book-lesson-part.ts';
import { sheetRecord } from './book-sheet-record.ts';

type Ink = BookInk['ink'];
type Scalar = boolean | string | number;
export type SheetEvent = {
  type: string; target?: string; key?: string; repeat?: boolean; value?: string; detail?: number;
  x?: number; y?: number; pointerType?: string; inside?: boolean; pointer?: number; button?: number; primary?: boolean;
  rect?: number[]; matrix?: number[]; refs?: Record<string, number[]>;
};
export type SheetInput = {
  api: 3; v: 1; year?: number; params: Record<string, unknown>; prompt: string; blanks: MathPart['blanks'];
  references?: { row: number; zone?: string; params: Record<string, unknown>; ink: (Ink | null)[] }[];
  group: number; count: number; ink: Ink[]; note?: Ink; crop: boolean; trial: boolean; draft: boolean; listen: boolean;
  disabled: boolean; review: boolean; erasing?: boolean; state: unknown; event?: SheetEvent; seed: number;
};
export type SheetNode = {
  tag: string; key?: string; ref?: string; attrs?: Record<string, Scalar | Record<string, string | number>>;
  events?: Record<string, string>; children?: (SheetNode | string)[]; index?: number;
};
export type SheetFrame = {
  v: 1; tree: SheetNode; state: unknown;
  styles?: [string, string, string?][];
  edits?: { cell: number | 'note'; ink: Ink }[];
  edit?: number; tick?: number; scroll?: string;
};

const tags = new Set(('div p button input select option output label details summary span small b strong i em br wbr sub sup ' +
  'table tbody thead tr th td svg g defs clipPath radialGradient linearGradient stop path rect circle ellipse line polygon polyline ' +
  'text tspan title animateTransform fragment field trial crop draft listen').split(' '));
const attributes = new Set(('role title tabIndex disabled type value min max step scope colSpan rowSpan open ' +
  'viewBox preserveAspectRatio textAnchor x y x1 x2 y1 y2 cx cy dx dy r rx ry d points width height textLength lengthAdjust ' +
  'transform opacity color fill fillOpacity fillRule stroke strokeWidth strokeOpacity strokeLinecap strokeLinejoin ' +
  'strokeDasharray strokeDashoffset paintOrder pointerEvents fontSize fontStyle fontWeight fontFamily dominantBaseline ' +
  'clipPath vectorEffect stopColor offset overflow attributeName begin dur from to repeatCount id className').split(' '));
const events = new Set(['click', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'change', 'keydown', 'blur']);
const nodeKeys = new Set(['tag', 'attrs', 'events', 'key', 'ref', 'index', 'children']);
const slotTags = new Set(['field', 'crop', 'trial', 'draft', 'listen']);
const properties = new Set(('--col --ld --pitch -webkit-text-fill-color accent-color align-items align-self aspect-ratio background background-color ' +
  'border border-bottom border-bottom-color border-bottom-width border-collapse border-color border-left border-radius border-right border-style border-top ' +
  'border-width bottom box-shadow box-sizing color column-gap container-type content cursor display flex flex-basis flex-direction flex-grow flex-shrink ' +
  'flex-wrap font font-family font-size font-variant-numeric font-weight gap grid-area grid-auto-rows grid-row grid-column grid-template ' +
  'grid-template-columns grid-template-rows height inset justify-content justify-items justify-self left line-height margin margin-block ' +
  'margin-bottom margin-left margin-right margin-top max-height max-width min-height min-width opacity outline outline-offset overflow ' +
  'overflow-x overflow-y overflow-wrap overscroll-behavior-x padding padding-inline padding-bottom padding-top padding-left padding-right place-items ' +
  'pointer-events position right row-gap table-layout text-align text-wrap top touch-action transform transform-origin transition ' +
  'user-select vertical-align visibility white-space width writing-mode z-index').split(' '));
const token = (x: unknown): x is string => typeof x === 'string' && /^[a-zA-Z0-9_:.-]{1,100}$/.test(x);
function requireValid(ok: unknown): asserts ok { if (!ok) throw Error('随书答卷帧无效'); }
function object(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;
}
// 同一帧可有数百条声明。只复用规则，每次仍逐条检查本帧自己的选择器、属性和值。
const unsafeValue = /[{};\\<>@\u0000-\u001f]|\/\*|\*\//;
const externalValue = /\b(?:url|image|image-set|element|expression|attr|paint|src|env|initial-letter)\b/i;
const quotedValue = /["'\[\]]/;
const localVar = /var\(--(?:col|gutter|ld|pitch)(?=[,)])/g;
const anyVar = /\bvar\s*\(/i;
function balanced(text: string, limit: number) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') requireValid(++depth <= limit);
    if (text[i] === ')') requireValid(--depth >= 0);
  }
  requireValid(!depth);
}
function styleValue(key: string, value: unknown) {
  requireValid(properties.has(key) && (typeof value === 'string' || typeof value === 'number'));
  const v = String(value);
  requireValid(v.length <= 512 && !unsafeValue.test(v) && !externalValue.test(v));
  // 除 content 外不需要引号。括号必须在本条声明内配平，禁止借自定义属性间接插入外部资源。
  if (key !== 'content') {
    requireValid(!quotedValue.test(v));
    if (v.includes('(') || v.includes(')')) {
      balanced(v, 8);
      requireValid(!anyVar.test(v.replace(localVar, 'local(')));
    }
  }
  if (key === 'position') requireValid(['static', 'relative', 'absolute'].includes(v));
  if (key === 'content') requireValid(/^(['"])[^'"]{0,20}\1$/.test(v));
}
// 每条规则由宿主加上本行前缀。作者不能闭合选择器或加入 @import、外链、跨行定位。
export function sheetCSS(styles: SheetFrame['styles'], id: string) {
  if (!styles) return '';
  requireValid(Array.isArray(styles) && styles.length <= 400 && /^[a-z0-9-]+$/.test(id));
  return styles.map(rule => {
    requireValid(Array.isArray(rule) && rule.length >= 2 && rule.length <= 3);
    const [selector, body, when] = rule;
    requireValid(typeof selector === 'string' && selector.length <= 640 && /^[a-zA-Z0-9_.:()[\]="',* +~>-]+$/.test(selector));
    const clean = selector.includes('[')
      ? selector.replace(/\[(?:(?:data|aria)-[a-z0-9-]+|role|type)(?:=(?:"[\w-]+"|'[\w-]+'|[\w-]+))?\]/g, '') : selector;
    requireValid(!/[\[\]"']/.test(clean));
    balanced(clean, 4);
    requireValid(!/^[~+>]/.test(selector.trim()) && !/:(?:visited|host|root|target)\b/.test(selector));
    requireValid(typeof body === 'string' && body.length <= 2048);
    for (const entry of body.split(';')) {
      const colon = entry.indexOf(':');
      requireValid(colon > 0);
      styleValue(entry.slice(0, colon).trim(), entry.slice(colon + 1).trim());
    }
    const css = '[data-sheet-root="' + id + '"] :is(' + selector + '){' + body + '}';
    if (!when) return css;
    requireValid(when === '@media (prefers-reduced-motion:no-preference)' || /^@(media|container) *\((min|max)-width: *\d{1,4}px\)$/.test(when));
    return when + '{' + css + '}';
  }).join('\n');
}

function attr(name: string, value: unknown, tag: string, slots: number) {
  if (name === 'style') {
    requireValid(object(value));
    for (const k of Object.keys(value)) styleValue(k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), value[k]);
    return;
  }
  requireValid(typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value) ||
    typeof value === 'string' && value.length <= (name === 'd' || name === 'points' ? 32768 : 2048));
  requireValid(attributes.has(name) || /^(?:data|aria)-[a-z][a-z0-9-]{0,38}$/.test(name));
  if (name === 'type') requireValid(tag === 'button' && value === 'button' || tag === 'input' && value === 'range' ||
    tag === 'animateTransform' && ['rotate', 'translate', 'scale'].includes(String(value)));
  if (name === 'id') requireValid(token(value));
  if (name === 'attributeName') requireValid(tag === 'animateTransform' && value === 'transform');
  if (name === 'begin') requireValid(tag === 'animateTransform' && (value === 'indefinite' || value === '0s'));
  if (name === 'tabIndex') requireValid([-1, 0].includes(Number(value)));
  if (name === 'className') requireValid(typeof value === 'string' && /^(?:bk-[a-zA-Z0-9-]+(?:\s+|$))+$/.test(value));
  if (name === 'data-cell' || name === 'data-paper-cell')
    requireValid(value === '$note' || typeof value === 'string' && /^\$\d+$/.test(value) && +value.slice(1) < slots);
  if (name.startsWith('data-sheet-') || ['data-group', 'data-zone', 'data-action', 'data-page'].includes(name)) requireValid(false);
  if (name === 'fill' || name === 'stroke' || name === 'clipPath' || name === 'color' || name === 'stopColor')
    requireValid(/^(?:url\(#[\w:.-]+\)|#[\da-f]{3,8}|[a-z]+|rgba?\([\d,.% ]+\))$/i.test(String(value)));
}

export function validateSheetFrame(raw: unknown, input: SheetInput): SheetFrame {
  return prepareSheetFrame(raw, input, 'check').frame;
}

/** 行的作用域只由宿主分配。验帧时直接生成本行的样式，原始帧仍可供制稿仓独立重放。 */
export function prepareSheetFrame(raw: unknown, input: SheetInput, scope: string) {
  requireValid(object(raw) && raw.v === 1 && Object.hasOwn(raw, 'state') &&
    Object.keys(raw).every(k => ['v', 'state', 'tree', 'styles', 'edits', 'edit', 'tick', 'scroll'].includes(k)));
  const frame = raw as SheetFrame;
  const open = new Set<number | string>(), refs = new Set<string>();
  let nodes = 0;
  function walk(node: SheetNode | string, depth: number) {
    requireValid(++nodes <= 4096 && depth <= 40);
    if (typeof node === 'string') return requireValid(node.length <= 4096);
    requireValid(object(node) && tags.has(node.tag));
    for (const k of Object.keys(node)) requireValid(nodeKeys.has(k));
    if (node.key !== undefined) requireValid(token(node.key));
    if (node.tag === 'input') requireValid(node.attrs?.type === 'range');
    if (node.ref !== undefined) { requireValid(token(node.ref) && !refs.has(node.ref)); refs.add(node.ref); }
    if (node.attrs) {
      requireValid(object(node.attrs));
      const names = Object.keys(node.attrs);
      requireValid(names.length <= 48);
      for (const k of names) {
        const v = node.attrs[k];
        attr(k, v, node.tag, input.blanks.length);
        if ((k === 'data-cell' || k === 'data-paper-cell') && v === '$note') requireValid(input.note);
      }
    }
    if (node.events) {
      requireValid(object(node.events));
      for (const k of Object.keys(node.events)) requireValid(events.has(k) && token(node.events[k]));
    }
    if (slotTags.has(node.tag)) {
      const index = node.tag === 'field' ? node.index : node.tag;
      requireValid(index !== undefined && !open.has(index) && !node.children && !node.events && !node.attrs);
      if (node.tag === 'field') requireValid(Number.isInteger(index) && !!input.blanks[node.index!]);
      open.add(index);
    }
    if (node.children) {
      requireValid(Array.isArray(node.children) && !['input', 'br', 'wbr'].includes(node.tag));
      node.children.forEach(c => walk(c, depth + 1));
    }
  }
  requireValid(object(frame.tree));
  walk(frame.tree, 0);
  for (const [i, b] of input.blanks.entries()) {
    if (b.kind !== 'record' && b.kind !== 'choice') requireValid(open.has(i));
  }
  requireValid(open.has('trial') === input.trial && open.has('crop') === input.crop);
  requireValid((!open.has('draft') || input.draft) && (!open.has('listen') || input.listen));
  if (frame.tick !== undefined) requireValid(Number.isInteger(frame.tick) && frame.tick >= 100 && frame.tick <= 30000);
  if (frame.scroll !== undefined) requireValid(refs.has(frame.scroll));
  const active = input.event && ['click', 'pointerdown', 'pointerup', 'pointermove', 'change', 'keydown'].includes(input.event.type) && !input.disabled;
  if (frame.edit !== undefined) requireValid(active && input.review && Number.isInteger(frame.edit) && input.blanks[frame.edit]);
  if (frame.edits !== undefined) {
    requireValid(active && !input.review && Array.isArray(frame.edits) && frame.edits.length <= input.blanks.length + 1);
    const touched = new Set<number | string>();
    for (const edit of frame.edits) {
      requireValid(object(edit) && Object.keys(edit).length === 2 && !touched.has(edit.cell));
      const { cell, ink } = edit;
      touched.add(cell);
      requireValid(Array.isArray(ink) && ink.length <= 320 && ink.every(s => Array.isArray(s) && s.length >= 1 && s.length <= 120 &&
        s.every(p => Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && n >= 0 && n <= 1000))));
      if (cell === 'note') requireValid(input.note !== undefined);
      else {
        requireValid(Number.isInteger(cell));
        const b = input.blanks[cell];
        requireValid(b && (b.kind === 'record' && !!sheetRecord(b, ink) || b.kind === 'choice' &&
          ink.length <= (b.many ? b.choices.length : 1) && ink.every((s, i) => s.length === 1 && s[0][1] === 0 &&
            Number.isInteger(s[0][0]) && s[0][0] <= b.choices.length && s[0][0] > (i ? ink[i - 1][0][0] : 0))));
      }
    }
  }
  return { frame, styles: sheetCSS(frame.styles, scope) };
}
