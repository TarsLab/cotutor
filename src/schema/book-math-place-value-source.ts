/** 逐问制包检查。全册按同一套数位、位值和四舍五入规则重算，不允许写数题同时下发阿拉伯数字。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { countTo, isHeader, maxPlace, parseLarge, placeAnswers, placeDemo, type PlaceValue } from './book-math-place-value.ts';

const n=z.int().min(0).max(maxPlace);
export const placeValueTool=z.strictObject({
  kind:z.literal('placeValue'), mode:z.enum(['读数','自选','写数','数数','算盘','拨数','位值','比较','改写','近似','数位','单位']),
  n:n.optional(), other:n.optional(), reading:z.string().min(1).max(30).optional(),
  round:z.union([z.literal(4),z.literal(8)]).optional(),
  beads:z.array(z.tuple([z.int().min(0).max(1),z.int().min(0).max(4)])).length(13).optional(),
  listen:z.int().min(1).max(3).optional(), wheel:z.literal(true).optional(),
  place:z.int().min(0).max(11).optional(), count:z.int().min(1).max(12).optional(), down:z.literal(true).optional()
}).refine(t=>{
  const head=t.mode==='数位'||t.mode==='单位', count=t.mode==='数数';
  if(t.round && (!t.reading || t.mode!=='写数' || (parseLarge(t.reading)??0)<10**t.round)) return false;
  if(t.mode==='自选') return Object.keys(t).length===3 && !!t.count;
  if((t.beads!==undefined)!==(t.mode==='算盘') || t.beads?.[0]?.some(Boolean) || t.mode==='拨数'&&!t.n) return false;
  if((t.n===undefined)!==(head||t.mode==='写数'||t.mode==='算盘') || (t.reading!==undefined)!==(t.mode==='写数'&&!t.listen) || t.listen && t.mode!=='写数' ||
    (t.other!==undefined)!==(t.mode==='比较') || (t.count!==undefined)!==(head||count) ||
    (t.place!==undefined)!==(head||count||t.mode==='位值'||t.mode==='改写'||t.mode==='近似') || t.down && !count) return false;
  if(t.wheel && (t.mode!=='读数'||t.n!<10)) return false;
  if(head) return t.count!<=4 && Math.floor(t.place!/4)===Math.floor((t.place!+t.count!-1)/4);
  if(count) return t.n! % 10**t.place! === 0 && countTo(t)>=0 && countTo(t)<=maxPlace;
  if(t.reading) return parseLarge(t.reading)!==undefined;
  if(t.mode==='近似'||t.mode==='改写') return (t.place===4||t.place===8) && (t.mode==='近似'||t.n!%10**t.place===0);
  return t.mode!=='位值'||t.place!<String(t.n).length;
},'数位越级、数数超界、中文读法或所给数与任务不符');
export const placeKeysShape={kind:z.literal('placeKeys'),entry:z.enum(['读数','写数','数数','自选'])};
export function placeValueProblem(t:PlaceValue,blanks:MathBlank[],demo:string[],keys:string[][],opening?:string) {
  if(t.listen) {
    const a=parseLarge(opening?.replace(/。$/,'')??'');
    if(a===undefined || Math.ceil(String(a).length/4)!==t.listen || blanks.length!==1)
      return '听数的第一句只念题目中的数，按数级预留空表';
    return placeValueProblem({kind:'placeValue',mode:'写数',reading:opening!.replace(/。$/,'')},blanks,demo,keys);
  }
  if(demo.length!==1 || demo[0]!==placeDemo(t)) return '数级、位值、进位或大数示范不符';
  const answers=placeAnswers(t);
  if(!blanks.length && !isHeader(t) && !t.wheel && !t.beads && !t.round && t.mode!=='自选' && t.mode!=='拨数') return;
  if(blanks.length!==answers.length || keys.length!==answers.length) return '按本问实际的数位数目留格';
  for(const [i,value] of answers.entries()){
    const b=blanks[i];
    if(isHeader(t)) {
      if(b.kind!=='choice' || b.many || !b.onPage || keys[i].length!==1 || keys[i][0]+(b.suffix??'')!==value)
        return '数位表请从本级的低位向高位依次补名称';
    } else {
      if(keys[i]?.length!==1 || keys[i][0]!==value) return '大数作答与各数位重新计算的结果不符';
      if(t.round && i===1) {
        if(b.kind!=='digits'||b.suffix!==(t.round===4?'万':'亿'))return '写出数后，按题目要求的单位给近似数留格';
        continue;
      }
      const entry=t.mode==='算盘'?'写数':t.mode==='拨数'?'数数':t.mode;
      if(entry==='自选'||entry==='读数'||entry==='写数'||entry==='数数'){
        if(b.kind!=='placeKeys' || b.entry!==entry) return '请使用对应的读数、写数或拨珠键盘';
      }else if(t.mode==='比较'?b.kind!=='choice'||b.many:b.kind!=='digits') return '比较大小选符号，其余用一个数字格';
    }
  }
}
