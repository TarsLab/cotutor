/** 把小数点固定在个位与十分位之间。从百分位向左，每列至多缺一格，唯一满足这一列的数字和进退位决定下一步。 */
import type {DecimalPuzzleSpec} from './book-math-decimal-puzzle-source.ts';
import {puzzleSlots} from './book-math-division-puzzle.ts';
import {tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';

export type DecimalPuzzle=DecimalPuzzleSpec;
export const puzzlePlace=['百位','十位','个位','十分位','百分位'];
export const digitX=(c:number)=>103+c*66+(c>=3?23:0);
export const digitY=(r:number)=>78+r*89;
const value=(n:string)=>n==='·'?0:Number(n);
const format=(row:string[])=>row.slice(0,3).join('').replaceAll('·','')+'.'+row.slice(3).join('');
export function decimalPuzzleWork(t:DecimalPuzzle){
  const grid=t.rows.map(row=>[...row]),slots=puzzleSlots(t),add=t.sign==='＋';
  let carry=0;
  const steps=[];
  if(slots.length===0)return;
  for(let col=4;col>=0;col--){
    const index=slots.findIndex(s=>s.col===col),row=slots[index]?.row;
    if(slots.filter(s=>s.col===col).length>1)return;
    const candidates=[];
    for(let n=0;n<(index<0?1:10);n++){
      if(index>=0){
        if(!n&&col<2&&grid[row].slice(0,col).every(c=>c==='·'))continue;
        grid[row][col]=String(n);
      }
      const [a,b,c]=grid.map(v=>value(v[col]));
      const total=a+(add?b+carry:-b-carry);
      if((total+10)%10===c)candidates.push({a,b,c,n,total});
    }
    if(candidates.length!==1)return;
    const {n,total,a,b,c}=candidates[0];
    if(index>=0)grid[row][col]=String(n);
    const next=Number(total<0||total>=10);
    const expression=add?a+'＋'+b+(carry?'＋1':'')+'＝'+total:
      (next?10+a:a)+(carry?'−1':'')+'−'+b+'＝'+c;
    steps.push({index,col,row,carry,next,expression});
    carry=next;
  }
  if(carry)return;
  const [a,b,c]=grid.map(format);
  return {grid,slots,steps,digits:slots.map(s=>grid[s.row][s.col]),line:a+t.sign+b+'＝'+c};
}
export function decimalPuzzleRevealed(t:DecimalPuzzle,step:number,cells:string[]){
  return cells.filter((_,i)=>puzzleSlots(t)[i].col>=5-step);
}
export function decimalPuzzleDrawing(t:DecimalPuzzle,plan:ReturnType<typeof layout>){
  const holes=puzzleSlots(t);
  for(let c=4;c>=0;c--){
    const row=holes.find(s=>s.col===c)?.row??2;
    plan.add('ready',tap(digitX(c),digitY(row)),undefined,'看'+puzzlePlace[c]+'和右边一列的进退位');
  }
}
