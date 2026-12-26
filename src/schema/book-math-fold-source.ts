/** 编稿时和跟学时按同一个折法判断，不按图号列对照表。断开的六片、放错的前面和不合题的面名会在这里挡住。 */
import { z } from 'zod';
import { foldDemo, foldStatus, type Fold } from './book-math-fold.ts';
import type { MathBlank } from './book-math-lesson.ts';

const width = z.int().min(1).max(20);
export const foldTool = z.strictObject({
  kind:z.literal('fold'), rows:z.array(z.string().regex(/^[.F#]{1,6}$/)).min(1).max(6),
  size:z.tuple([width,width,width]).optional(), opened:z.int().min(0).max(2).optional(),
});
export function foldProblem(t:Fold, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const row=t.rows.join('').replaceAll('.','');
  const {issue,answer}=foldStatus(t);
  if (row.length!==6 || row.lastIndexOf('F')!==row.indexOf('F') || !row.includes('F') ||
    t.rows.some(s=>s.length!==t.rows[0].length || !s.replaceAll('.','')) || issue==='detached' ||
    t.rows.every(s=>s[0]==='.') || t.rows.every(s=>s.at(-1)==='.')) return '展开图要有相连的六个面并指定一个前面';
  if (t.size && (Math.max(...t.size)>Math.min(...t.size)*4 || issue && new Set(t.size).size>1))
    return '长方体尺寸或展开图不合适';
  if (t.opened!==undefined && (issue || t.rows.length!==3 || !/^F###$/.test(t.rows[1]) ||
    [t.rows[0],t.rows[2]].some(s=>s.replaceAll('.','')!=='#'))) return '数剪开的边需要四个侧面连成一排，上下各有一片';
  if (demo[0]!==foldDemo(t)) return '纸盒示范与展开图不符';
  if (!blanks.length) return;
  const first=blanks[0];
  if (blanks.length!==1 || keys[0]?.length!==1) return '展开图每问只放一项任务';
  if (t.opened!==undefined) {
    if (first.kind!=='digits' || first.suffix!=='条' || keys[0][0]!==String(7-3*t.opened)) return '剪开的边数与已有开口不符';
  } else if (first.kind==='faces') {
    if (issue || keys[0][0]!==answer) return '六面的位置与纸盒不符';
  } else if (first.kind!=='choice' || first.choices.length!==2 || !first.choices.includes('能') ||
    !first.choices.includes('不能') || keys[0][0] !== (issue?'不能':'能')) return '能否围成与展开图不符';
}
