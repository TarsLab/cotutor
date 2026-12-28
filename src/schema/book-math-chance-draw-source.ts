/** 先还原剩余节目和可抽样的总体，再核对选择。试几次得到的结果不能替代所有可能的情况。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {ballColors,drawModes,leftInLot,triples,wholeLot,type ChanceDraw,type Lot} from './book-math-chance-draw.ts';
const name=z.string().trim().regex(/^[\u4e00-\u9fff]{1,3}$/);
const lot=z.array(z.strictObject({name,count:z.int().min(1).max(15)})).min(1).max(4)
  .refine(list=>new Set(list.map(g=>g.name)).size===list.length&&wholeLot(list).length<=15);
export const chanceDrawTool=z.strictObject({kind:z.literal('chanceDraw'),item:z.enum(['节目卡','棋子','球']),ask:z.enum(drawModes),
  lot,right:lot.optional(),target:name.optional(),removed:z.array(name).min(1).max(3).optional()
}).refine((t):boolean=>{
  const cards=t.item==='节目卡',two=['一定','可能','不可能','更容易'].includes(t.ask);
  if(!cards&&[...t.lot,...t.right??[]].some(g=>!(g.name in ballColors))||
     cards&&(!['抽签','最多'].includes(t.ask)||wholeLot(t.lot).length>9)||
     two!==!!t.right||two!==!!t.target||t.target&&!(t.target in ballColors))return false;
  if(t.ask==='抽签')return cards&&t.lot.length>=2&&t.lot.every(g=>g.count===1)&&!!leftInLot(t.lot,t.removed??[])?.length;
  if(t.removed||t.ask==='同取'&&(cards||t.lot.length!==3||wholeLot(t.lot).length<3))return false;
  if(t.right&&t.ask==='更容易'&&wholeLot(t.lot).length!==wholeLot(t.right).length)return false;
  return t.lot.length>=2||two;
},'节目卡按顺序抽走，比两个盒子时写明目标颜色，并核对总数');
const counts=(lot:Lot)=>lot.map(g=>g.name+g.count).join('，');
export function drawConclusion(t:ChanceDraw){
  const {lot,ask,right,target}=t;
  if(right){
    const found=[lot,right].map(l=>l.find(g=>g.name===target)?.count??0);
    const boxes=['左盒','右盒'].filter((_,i)=>{
      const n=found[i],total=wholeLot(i?right:lot).length;
      return ask==='更容易'?n>found[1-i]:ask==='一定'?n===total:ask==='不可能'?n===0:n>0&&n<total;
    });
    if(boxes.length===1)return {keys:boxes,demo:['左盒'+target+found[0]+'，右盒'+target+found[1],boxes[0]+ask+'摸出'+target+t.item]};
  }else if(ask==='抽签'){
    const options=leftInLot(lot,t.removed??[])!;
    return {keys:[options.join('、')],demo:['还剩'+options.length+'张',options.length===1?'一定抽到'+options[0]:'可能抽到'+options.join('、')]};
  }else if(ask==='同取'){
    const all=triples(lot).filter(s=>leftInLot(lot,[...s]));
    return {keys:[all.join('、')],demo:[all.slice(0,4).join('，'),all.slice(4,7).join('，'),all.slice(7).join('，')].filter(Boolean)};
  }else{
    const sorted=lot.slice().sort((a,b)=>b.count-a.count);
    const a=sorted[0].name,b=sorted.at(-1)!.name;
    if(sorted[0].count===sorted[1].count)return;
    if(ask==='最多')return {keys:[a],demo:[counts(lot),a+'的可能性最大']};
    if(sorted.at(-1)!.count===sorted.at(-2)!.count)return;
    return {keys:[lot.map(g=>g.name).join('、'),a,b],demo:[counts(lot),a+'的可能性最大，'+b+'的最小']};
  }
}
export function chanceDrawProblem(t:ChanceDraw,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=drawConclusion(t);
  if(!a||a.demo.join('|')!==demo.join('|')||a.keys.length!==blanks.length||blanks.some((b,i)=>
     b.kind!=='choice'||keys[i].join()!==a.keys[i]||a.keys[i].includes('、')&&!b.many))
    return '请逐一排查剩余的种类，区分同时取出与取后放回，按实物数量比较';
}
