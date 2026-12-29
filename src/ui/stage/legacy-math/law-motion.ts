/** 供运算律跟学图使用。交换的两个数、分配时同一因数的两份会交叉，滑动中分两行走，停稳再放符号。 */
import { lawForms, lawIndex, lawWork, type OperationLaw } from '../../../schema/legacy-math/operation-law.ts';
import { lerp } from '../../../schema/legacy-math/space.ts';

function positions(form:string,values:number[]){
  const tokens=[...form].map(c=>{
    const index=lawIndex(c),value=index<0?c:String(values[index]);
    return {c,index,value,width:index<0?('()'.includes(c)?33:58):Math.max(82,value.length*29+18)};
  });
  const total=tokens.reduce((s,x)=>s+x.width,0),scale=Math.min(1,704/total);
  let edge=400-total*scale/2;
  return tokens.map(t=>{
    const x=edge+t.width*scale/2;
    edge+=t.width*scale;
    return {...t,x,scale};
  });
}

export function lawDisplay(tool:OperationLaw, step:number, fraction:number) {
  const { numbers } = lawWork(tool);
  const [before, after] = lawForms(tool).map(s => positions(s, numbers));
  const move = step === 0 ? 0 : step === 1 ? fraction : 1;
  const first = before.map(v => ({ ...v, y:83, opacity:1 }));
  if (move <= 0) return first;

  const travel = Math.min(1, move / .8);
  const settle = Math.max(0, 5 * move - 4);
  const start = after.map(v => v.index < 0 ? undefined : before.find(t => t.index === v.index));
  const lower = after.flatMap((v, i) => {
    const from = start[i];
    if (!from) return settle ? [{ ...v, y:232, opacity:settle }] : [];
    // 后面的数来自同一格或更靠左的格时，前一个从上方越过，原式保持可读。
    const above = start.some((w, j) => j > i && w && w.x <= from.x);
    const below = start.some((w, j) => j < i && w && w.x >= from.x);
    return [{
      ...v, x:lerp(from.x, v.x, travel), y:lerp(above ? 173 : below ? 269 : 232, 232, settle),
      scale:lerp(from.scale, v.scale, travel), opacity:Math.min(1, move * 6),
    }];
  });
  return [...first, ...lower];
}
