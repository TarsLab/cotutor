/**
 * 连页动景的随书画笔数据。与构建端共用路径语法，颜色保留原位数，有些画法会再拼透明度。
 * 只允许改画笔的值，画笔种类、落点数、画布与循环仍由本地模板决定。
 */
import type { LandscapeDesign } from './book-scene.ts';

export const fixedPoints = { moveTo:2, lineTo:2, quadraticCurveTo:4, bezierCurveTo:6, rect:4, fillRect:4 } as const;
const arity = { M:2,L:2,H:1,V:1,Q:4,C:6,T:2,Z:0,S:4 };
export function validOutline(path: unknown): path is string {
  if (typeof path !== 'string' || path.length > 2048 || !/^M[MmLlHhVvQqCcTtSsZz0-9 \n\t.,-]+$/.test(path)) return false;
  for (const [,command,args] of path.matchAll(/([a-z])([^a-z]*)/ig)) {
    const n = arity[command.toUpperCase() as keyof typeof arity];
    const values = args.trim().split(/[ ,\n\t]+/).filter(Boolean);
    if (n ? !values.length || values.length % n : values.length) return false;
    if (!values.every(x => /^-?(?:\d+\.?\d*|\.\d+)$/.test(x) && Math.abs(Number(x)) <= 8192)) return false;
  }
  return true;
}

export type SceneBrushes = {
  v:2; renderer:Exclude<LandscapeDesign['renderer'],'budtip'|'tower'|'waterfall'>;
  template:string; speed:number; palette:string[]; paths:string[]; marks:[keyof typeof fixedPoints,...number[]][];
};
export type BrushSlots = readonly [template:string, colors:string, paths:number, marks:string];
const markKeys = Object.keys(fixedPoints) as (keyof typeof fixedPoints)[];
export function checkBrushes(value:unknown, renderer:string, spec:BrushSlots): asserts value is SceneBrushes {
  const b = value as SceneBrushes;
  if (!b || !spec || b.v !== 2 || b.renderer !== renderer || b.template !== spec[0] ||
      Object.keys(b).some(k => !['v','renderer','template','speed','palette','paths','marks'].includes(k)) ||
      !Number.isFinite(b.speed) || b.speed < .25 || b.speed > 2 ||
      !Array.isArray(b.palette) || b.palette.length !== spec[1].length ||
      !b.palette.every((s,i) => typeof s === 'string' && /^#[0-9a-f]+$/i.test(s) && s.length === 1 + Number(spec[1][i])) ||
      !Array.isArray(b.paths) || b.paths.length !== spec[2] || !b.paths.every(validOutline) ||
      !Array.isArray(b.marks) || b.marks.length !== spec[3].length ||
      !b.marks.every((m,i) => Array.isArray(m) && markKeys.includes(m[0]) && m[0][0] === spec[3][i] &&
        m.length === 1 + fixedPoints[m[0]] && m.slice(1).every(x => typeof x === 'number' && Math.abs(x) <= 4096)))
    throw Error('动景画笔与本篇模板不符');
}
