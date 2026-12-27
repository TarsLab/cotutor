/** 残缺竖式用原题数字、空位和待填方框描述。按行列还原竖式后才揭示当前一组格，独立卷只读原模板。 */
import { divisionGrid, divisionWork } from './book-math-division.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap } from './book-lesson-story.ts';

export type Puzzle = Extract<MathTool,{kind:'divisionPuzzle'}>;

export function puzzleSlots({ rows }: Pick<Puzzle, 'rows'>) {
  return rows.flatMap((line,row)=>[...line].flatMap((n,col)=>n === '□' ? [{ row,col }] : []));
}

/** 两、三位数范围内只接受唯一解。相同的得数不能掩盖原题已经印出的中间步骤。 */
export function solveDivision({ b,rows }: Puzzle) {
  const width = rows[1].length;
  if (rows.some(line=>line.length!==width)) return;
  let only: { a:number; result:string; grid:string[] } | undefined;
  for (let a=10**(width-1); a<10**width; a++) {
    if ([...rows[1]].some((v,i)=>v!=='□' && String(a)[i]!==v)) continue;
    const { entries, row, quotient, remainder } = divisionWork({ kind:'longDivision',a,b });
    if (row+1!==rows.length) continue;
    const cells = rows.map((_,i)=>i===1?[...String(a)]:Array<string>(width).fill('·'));
    for (const e of entries) cells[e.row][e.col] = String(e.digit);
    const grid = cells.map(line=>line.join(''));
    if (grid.some((line,r)=>[...line].some((v,c)=>rows[r][c]!==v && (rows[r][c]!=='□' || v==='·')))) continue;
    if (only) return;
    only = { a, grid, result:a+'÷'+b+'='+quotient+(remainder?'……'+remainder:'') };
  }
  return only;
}

export function puzzleDrawing(tool: Puzzle, drawing: ReturnType<typeof layout>) {
  const slots = puzzleSlots(tool), { x,y } = divisionGrid(tool.rows[1].length);
  for (const list of tool.order) {
    const at = slots[list[0]];
    if (at) drawing.add('ready', tap(x(at.col),y(at.row)),undefined,'由已知数字补第'+(at.row+1)+'行');
  }
}

export function puzzleRevealed(tool:Pick<Puzzle,'order'>, step:number, cells:string[]) {
  const seen = new Set(tool.order.slice(0,step).flat());
  return cells.filter((_,i)=>seen.has(i));
}
