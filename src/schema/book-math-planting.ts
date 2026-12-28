/** 植树、装灯与沿池塘围一圈共用间隔。直线的两端分别可选，绕一周回到出发点时只记一个位置。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';

export type Planting=Extract<MathTool,{kind:'planting'}>;
export type TreeRow=Extract<MathBlank,{kind:'treeRow'}>;
export const sites=['两端都种','只种一端','两端不种'] as const;
export const plantTasks=['检验','试种','首行','补表','锯木','路灯','池塘'] as const;
export const relations=['段数','段数−1','段数+1'];
export function plantPattern(gaps:number,ends:typeof sites[number],right=false){
  const both=ends===sites[0],one=ends===sites[1];
  return (both||one&&!right?'●':'○')+'●'.repeat(gaps-1)+(both||one&&right?'●':'○');
}
export const plantInk=(marks:string):Point[][]=>[...marks].flatMap((s,i)=>s==='●'?[[[i+1,0] as Point]]:[]);
export function treeRowMark(b:Pick<TreeRow,'places'>,strokes:Point[][]){
  const marks=Array<string>(b.places).fill('○');
  for(const line of strokes){
    if(line.length!==1)return '';
    const [x,y]=line[0];
    if(!Number.isInteger(x)||x<1||x>b.places||y!==0||marks[x-1]==='●')return '';
    marks[x-1]='●';
  }
  return strokes.length?marks.join(''):'';
}
export function treeSummary(b:TreeRow,strokes:Point[][]){
  const marks=treeRowMark(b,strokes);
  return marks?(b.places===12?'顺时针':'从左到右')+'（●为种树）'+marks:'还看不清种下的位置';
}
export function plantingWork({task,gaps=4,ends=sites[0]}:Planting){
  let solutions:string[][],demo:string[];
  switch(task){
    case '检验':
      solutions=[['20','段数','两端的种法']];
      demo=['100÷5＝20（段）','棵数还要看两端怎样种'];
      break;
    case '试种':{
      const marks=plantPattern(gaps,ends),count=marks.split('●').length-1;
      solutions=[[marks,String(gaps),String(count)]];
      if(ends===sites[1])solutions.push([plantPattern(gaps,ends,true),String(gaps),String(count)]);
      demo=[gaps*5+'÷5＝'+gaps+'（段）',ends+'，共'+count+'棵'];
      break;
    }
    case '首行':
      solutions=[['段数+1','21']];
      demo=['两端都种，棵数＝段数+1','20+1＝21（棵）'];
      break;
    case '补表':{
      const neither=[sites[2],plantPattern(4,sites[2]),'段数−1','19'];
      solutions=[false,true].flatMap(right=>{
        const single=[sites[1],plantPattern(4,sites[1],right),'段数','20'];
        return [[...single,...neither],[...neither,...single]];
      });
      demo=['只种一端，棵数＝段数，20棵','两端不种，棵数＝段数−1，19棵'];
      break;
    }
    case '锯木':
      solutions=[['段数','4']];
      demo=['100÷5求的是段数','锯3次，木板分为3+1＝4（段）'];
      break;
    case '路灯':
      solutions=[['35','700']];
      demo=['36−1＝35（段）','20×35＝700（米）'];
      break;
    case '池塘':
      solutions=[['●'.repeat(12),'12','12']];
      demo=['120÷10＝12（段）','围一圈，起点和终点是同一棵','段数和棵数一样，共12棵'];
      break;
  }
  return {demo,keys:solutions[0].map((_,i)=>solutions.map(s=>s[i]))};
}
export function plantingDrawing(t:Planting,plan:ReturnType<typeof layout>){
  const ring=t.task==='池塘',table=t.task==='补表',wood=t.task==='锯木';
  plan.add('ready',tap(ring?195:92,ring?64:160),undefined,ring?'标出第一棵的位置':wood?'从一块整木板开始':'先找到起点和终点');
  plan.add('group',swipe(ring?[195,49]:[90,170],ring?[315,171]:[395,170]),undefined,wood?'每锯一次多出一段':'看看相邻两个位置间的一段');
  plan.add('move',tap(ring?195:702,ring?288:165),undefined,ring?'走完一周会回到哪里':table?'换一换两个端点':'比较点和段的数量');
  plan.add('result',swipe([165,273],[626,273]),undefined,'回到题目核对单位和数量');
}
