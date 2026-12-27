/** 把图例、刻度、项目、预印直条和题中数据一起验证。调查题只核对读图方法，不替班级设定人数。 */
import { z } from 'zod';
import { chartAnswers, chartDemo, chartSlots, topOfChart, type BarChart } from './book-math-bar-chart.ts';
import type { MathBlank } from './book-math-lesson.ts';

const word=z.string().trim().min(1).max(10).regex(/^[^、\s]+$/);
const ticks=z.int().min(1).max(24);
const unitSize=z.int().min(1).max(100000);
export const barChartTool=z.strictObject({
  kind:z.literal('barChart'),items:z.array(word).min(2).max(12),unit:word,step:unitSize,ticks,
  series:z.array(z.strictObject({name:word,color:z.enum(['红','蓝','绿']),values:z.array(z.int().min(0).max(2400000)).min(2).max(12).optional()})).min(1).max(3),
  horizontal:z.literal(true).optional(),given:z.array(z.int().min(0).max(35)).min(1).max(35).optional(),
  scales:z.array(unitSize).min(1).max(4).optional(),
  ask:z.enum(['作图','调查','一格','半格','读数','合计','分组合计','最多','最少','最多和最少','合起来比较','相差','相差最多和最少']),
  row:z.int().min(0).max(2).optional(),col:z.int().min(0).max(11).optional(),
}).refine(t=>{
  const n=t.items.length,m=t.series.length,max=t.ticks*t.step;
  if(new Set(t.items).size!==n || new Set(t.series.map(s=>s.name)).size!==m || new Set(t.series.map(s=>s.color)).size!==m) return false;
  if(t.series.some(s=>t.ask==='调查'?s.values!==undefined:s.values?.length!==n || s.values.some(v=>v>max))) return false;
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
    if(t.ask==='作图') {
      if(b.kind!=='barHeights' || b.max!==topOfChart(t) || b.count!==chartSlots(t).filter(a=>!a.given).length)
        return '按未印出的直条数确定作图格和上限';
    } else if(['最多','最少','最多和最少','合起来比较','相差最多和最少'].includes(t.ask)){
      if(b.kind!=='choice' || !!b.many!==value.includes('、') || b.choices.join('、')!==t.items.join('、')) return '选项须和项目顺序一致，并列时可多选';
    } else if(b.kind!=='digits') return '统计数量请用数字格';
  }
}
