/** 把图例、刻度、项目、预印直条和题中数据一起验证。调查题只核对读图方法，不替班级设定人数。 */
import { z } from 'zod';
import { chartAnswers, chartDemo, chartSlots, topOfChart, type BarChart } from './book-math-bar-chart.ts';
import type { MathBlank } from './book-math-lesson.ts';

const word=z.string().trim().min(1).max(10).regex(/^[^、\s]+$/);
// 离线资料按原件的类别顺序收录两个附件的节选。题表只有前几批，不预填待查的两列。
const amount=z.int().min(0).max(999);
const file=z.strictObject({
  batch:word,year:z.int().min(1900).max(2200),reference:z.string().trim().min(2).max(32).regex(/^[^\r\n]+$/),
  rows:z.array(z.tuple([word,amount,amount])).min(2).max(5),
});
const ticks=z.int().min(1).max(24);
const unitSize=z.int().min(1).max(100000);
export const barChartTool=z.strictObject({
  kind:z.literal('barChart'),items:z.array(word).min(2).max(12),unit:word,step:unitSize,ticks,skipTo:unitSize.optional(),
  series:z.array(z.strictObject({name:word,color:z.enum(['红','蓝','绿','棕','紫','橙']),values:z.array(z.int().min(0).max(2400000)).min(2).max(12).optional()})).min(1).max(3),
  horizontal:z.literal(true).optional(),given:z.array(z.int().min(0).max(35)).min(1).max(35).optional(),
  scales:z.array(unitSize).min(1).max(4).optional(),
  catalog:z.tuple([file,file]).optional(),
  ask:z.enum(['查表','作图','调查','一格','半格','读数','合计','分组合计','最多','最少','最多和最少','合起来比较','相差','相差最多和最少']),
  row:z.int().min(0).max(2).optional(),col:z.int().min(0).max(11).optional(),
}).refine(t=>{
  const n=t.items.length,m=t.series.length,max=t.ticks*t.step+(t.skipTo??0);
  if(t.skipTo&&(t.horizontal||t.scales||t.catalog||t.ask!=='作图'||t.skipTo<=t.step||t.ticks>12||
    t.series.some(s=>s.values?.some(v=>v<t.skipTo!))))return false;
  if(new Set(t.items).size!==n || new Set(t.series.map(s=>s.name)).size!==m || new Set(t.series.map(s=>s.color)).size!==m) return false;
  const printed=n-(t.catalog?.length??0);
  if(t.series.some(s=>t.ask==='调查'?s.values!==undefined:s.values?.length!==printed || s.values.some(v=>v>max))) return false;
  if(t.ask==='查表'&&!t.catalog)return false;
  if(t.catalog){
    if(m!==2||!['查表','作图','最多','最少'].includes(t.ask)||t.unit!=='项')return false;
    if(t.catalog.some((f,i)=>f.batch!==t.items[printed+i]||new Set(f.rows.map(r=>r[0])).size!==f.rows.length||
      t.series.some(s=>!f.rows.some(([name,count])=>name===s.name&&count<=max))))return false;
    if(t.ask==='作图'&&(t.given?.length!==printed*m||t.given.some(v=>v>=printed*m)))return false;
  }
  if(t.ask==='调查' && m!==1 || (t.ask==='作图'||t.ask==='调查') && max>999) return false;
  if(t.scales && (t.ask!=='作图'||t.scales.some(v=>max%v || max/v>24)||new Set([t.step,...t.scales]).size!==t.scales.length+1)) return false;
  if(t.given && (t.ask!=='作图'||t.given.length>=m*n||new Set(t.given).size!==t.given.length || t.given.some(i=>i>=m*n))) return false;
  if(t.ask==='半格'&&t.step%2 || t.ask.startsWith('相差')&&m!==2) return false;
  if(t.row!==undefined && (t.row>=m||!['读数','合计','最多','最少','最多和最少'].includes(t.ask))) return false;
  return (t.ask==='读数'||t.ask==='相差')===(t.col!==undefined) && (t.col??0)<n;
},'条形图的数据、刻度、图例或预印位置不匹配');
export const barHeightsShape={kind:z.literal('barHeights'),count:z.int().min(1).max(36),max:z.int().min(1).max(999)};
export function barChartProblem(t:BarChart,blanks:MathBlank[],demo:string[],keys:string[][]) {
  if(demo.length!==1 || demo[0]!==chartDemo(t)) return '统计图示范和数据不符';
  const answers=chartAnswers(t);
  if(!blanks.length && t.ask!=='作图' && t.ask!=='调查') return;
  if(answers.length!==blanks.length || keys.length!==answers.length) return '读图作答格数不匹配';
  for(const [i,value] of answers.entries()){
    const b=blanks[i];
    if(keys[i]?.length!==1 || keys[i][0]!==value) return '按图例和项目次序复核直条或读数';
    if(t.ask==='查表') {
      const sheet=t.catalog![i%2];
      const choices=sheet.rows.filter(([name])=>t.series.some(s=>s.name===name)).flatMap(r=>r.slice(1).map(String));
      if(b.kind!=='choice'||b.many||!b.onPage||b.choices.length!==new Set(choices).size||choices.some(s=>!b.choices.includes(s))||
          b.label!==sheet.batch+t.series[Math.floor(i/2)].name) return '查表时逐行按批次填写，选项取自两个附件';
    } else if(t.ask==='作图') {
      if(b.kind!=='barHeights' || b.max!==topOfChart(t) || b.count!==chartSlots(t).filter(a=>!a.given).length)
        return '按未印出的直条数确定作图格和上限';
    } else if(['最多','最少','最多和最少','合起来比较','相差最多和最少'].includes(t.ask)){
      if(b.kind!=='choice' || !!b.many!==value.includes('、') || b.choices.join('、')!==t.items.join('、')) return '选项须和项目顺序一致，并列时可多选';
    } else if(b.kind!=='digits') return '统计数量请用数字格';
  }
}
