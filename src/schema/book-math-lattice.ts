/**
 * 格子乘法把每对数字的积拆成两位。斜线方向相同的三角形只有在同一条带里才代表相同数位。
 * 制稿、跟学和孩子的答卷共用四格顺序，跨斜线的进位只画在跟学里。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap } from './book-lesson-story.ts';
import { places } from './book-math-product.ts';

export type Lattice = Extract<MathTool, {kind:'lattice'}>;
export function latticeWork({a,b}: Lattice) {
  const cells = [0,1,2,3].map(i => {
    const row=i%2, col=i<2?1:0, m=Number(String(a)[col]), n=Number(String(b)[row]);
    const x=105+col*110, y=50+row*110, p=2-col-row;
    const digits=[{x:x+29,y:y+29,pos:p+1,value:Math.floor(m*n/10)}, {x:x+81,y:y+81,pos:p,value:m*n%10}];
    return {row,col,m,n,x,y,digits};
  });
  const digits = cells.flatMap(c=>c.digits);
  let carry = 0;
  const bands = [0,1,2,3].map(pos => {
    const list=digits.filter(d=>d.pos===pos).sort((u,v)=>u.y-v.y);
    const incoming=carry, sum=list.reduce((s,d)=>s+d.value,incoming);
    carry=Math.floor(sum/10);
    const x=pos<2?270-pos*110:69, y=pos<2?304:215-(pos-2)*110;
    return {list,incoming,pos,sum,carry,value:sum%10,x,y};
  });
  return {cells,bands,entries:[...digits,...bands]};
}

export function latticeDrawing(tool:Lattice, plan:ReturnType<typeof layout>) {
  const {cells,bands} = latticeWork(tool);
  for (const {x,y} of cells) plan.add('multiply',tap(x+55,y+55),undefined,'乘上边和右边的数，分开十位和个位');
  for (const {list,pos} of bands) {
    const first=list[0],last=list.at(-1)!;
    plan.add('group',list.length===1?tap(first.x,first.y):swipe([first.x,first.y],[last.x,last.y]),
      undefined,'沿斜线算积的'+places[pos]+'位');
  }
}
export function latticeRevealed(_t:Lattice, step:number, cells:string[]) {
  return cells.slice(0, Math.min(step,4)*2+Math.max(0,step-4));
}
