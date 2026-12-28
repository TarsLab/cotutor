/** 按高度表重算视图，题面的图序和学生的涂格都用同一套方位。搭建题不能预发答案模型。 */
import {alignCubes} from './book-math-cube-turn.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {assembleFaces,cubeBuildBoard,cubeBuildExample,cubeBuildKey,cubeBuildRule,cubeCode,cubeFace,cubeFaces,cubeLabels,cubeLinks,cubePuzzles,cubeRows,cubeSelection,cubeSides,layerCount,trimCubes,type CubeViews} from './book-math-cube-views.ts';

const size=z.int().min(1).max(4);
export const cubeMarksShape={kind:z.literal('cubeMarks'),cols:size,rows:z.int().min(1).max(6),limit:size,
  check:z.enum(['块数','前面','前上']).optional()};
const rect=(s:string)=>{
  if(s.length>19||!s)return false;
  const rows=cubeRows(s);
  return rows.every(r=>r.length===rows[0].length)&&cubeCode(trimCubes(rows))===s;
};
const model=z.string().regex(/^[0-4]{1,4}(\/[0-4]{1,4}){0,3}$/).refine(rect);
const face=z.string().regex(/^[0-2]{1,4}(\/[0-2]{1,4}){0,3}$/).refine(rect);
const silhouette=z.string().regex(/^[01]{1,4}(\/[01]{1,4}){0,3}$/).refine(rect);
const goal=z.strictObject({count:z.int().min(2).max(12),front:silhouette.optional(),top:silhouette.optional()})
  .refine(g=>!g.top||!!g.front,'要同时核对正面图和上面图');
export const cubeViewsTool=z.strictObject({kind:z.literal('cubeViews'),mode:z.enum(['连线','画图','比较','选图','搭建','分层','试搭','出题','转体']),
  goal:goal.optional(),models:z.array(model).min(1).max(10).optional(),beam:z.literal(true).optional(),side:z.enum(cubeSides).optional(),
  pictures:z.array(face).length(3).optional(),look:z.union([face,z.literal('相同')]).optional()})
  .refine(t=>{
    const {models,mode,pictures,side,beam,look}=t;
    if(mode==='出题'){
      const g=t.goal;
      return !!g&&!g.front&&!g.top&&!!side&&!!look&&!models&&!pictures&&!beam&&
        cubePuzzles(g.count,side,look).models.length>0;
    }
    if(!!side!==['画图','比较','选图'].includes(mode)||!!look!==(mode==='选图')||
      !!pictures!==['连线','搭建'].includes(mode)||beam&&(mode!=='连线'||models?.[0]!=='211'))return false;
    if(mode==='试搭')return !!t.goal&&!models;
    if(t.goal)return false;
    if(mode==='搭建')return !models&&!!pictures&&pictures.every(rect)&&!!assembleFaces(pictures);
    if(!models||!models.every(rect))return false;
    if(mode==='转体')return models.length===5&&models.slice(1).filter(s=>!alignCubes(models[0],s).same).length===1;
    if(mode==='连线'){
      const v=cubeFaces(cubeRows(models[0]),beam);
      return models.length===1&&new Set(v).size===3&&v.every(x=>pictures!.includes(x));
    }
    return mode==='比较'?models.length===3:mode==='选图'?models.length>=2:models.length===1;
  },'请核对各排积木、方向、三面图和活动类型');

export function cubeViewsProblem(t:CubeViews,blanks:MathBlank[],demo:string[],keys:string[][],coupled=false){
  const [b]=blanks,[s]=t.models??[];
  const checked=(i:number,value:string)=>keys[i]?.length===1&&keys[i][0]===value;
  if(t.mode==='分层'){
    const counts=layerCount(cubeRows(s)),total=counts.reduce((n,k)=>n+k,0);
    if(blanks.length!==counts.length+1||[...counts,total].some((v,i)=>blanks[i]?.kind!=='digits'||!checked(i,String(v)))||
      demo[0]!==counts.join('＋')+'＝'+total)return '按从下到上的顺序数出各层和总数';
    return;
  }
  if(t.mode==='出题'){
    const a=cubePuzzles(t.goal!.count,t.side!,t.look!),dir=blanks[1],draw=blanks[2];
    const grid=(b:MathBlank,limit:number)=>b?.kind==='cubeMarks'&&b.rows===4&&b.cols===4&&b.limit===limit&&!b.check;
    if(blanks.length!==3||!grid(b,2)||dir.kind!=='choice'||dir.many||dir.choices.join()!==a.choices.join()||
      !grid(draw,1)||!coupled||JSON.stringify(keys)!==JSON.stringify(a.keys))return '自选方向和所画视图都要与实际摆法配套';
    return;
  }
  if(blanks.length!==1)return '每个方向分别留一组作答';
  if(t.mode==='转体'){
    const index=t.models!.slice(1).findIndex(m=>!alignCubes(s,m).same);
    if(b.kind!=='choice'||b.many||b.choices.join()!=='A,B,C,D'||!checked(0,'ABCD'[index]))
      return '找一个只靠转动无法与原组合体重合的选项';
  }else if(t.mode==='试搭'){
    const g=t.goal!, board=cubeBuildBoard(g);
    if(b.kind!=='cubeMarks'||b.limit!==board.limit||b.rows!==board.rows||b.cols!==board.cols||b.check!==cubeBuildRule(g)||!checked(0,cubeBuildKey(g))||
      !cubeBuildExample(g,b))return '请核对方块总数、给出的视图和试搭底板，确保至少有一种可行摆法';
  }else if(b.kind==='cubeMarks'&&(b.check||b.rows>4))return '只有按要求试搭时才按指定视图核对';
  else if(t.mode==='搭建'){
    if(b.kind!=='cubeMarks'||b.limit<2||b.rows!==t.pictures![1].split('/').length||b.cols!==cubeRows(t.pictures![1])[0].length||
      b.limit<Math.max(...assembleFaces(t.pictures!)!.flat())||!checked(0,t.pictures!.join('|')))return '搭建区域和给定三面图不符';
  }else if(t.mode==='画图'){
    const view=cubeFace(s,t.side!),m=cubeRows(view);
    if(b.kind!=='cubeMarks'||b.limit!==1||b.rows<m.length||b.cols<m[0].length||!checked(0,view))return '涂图要能容下这个方向的全部格子';
  }else if(t.mode==='连线'){
    if(b.kind!=='links'||b.rule!=='match'||!b.unique||b.split!==3||b.dots.map(p=>p.name).join()!=='前面,上面,左面,图一,图二,图三'||
      !checked(0,cubeLinks(s,!!t.beam,t.pictures!)))return '按各图出现的顺序把三种方向连起来';
  }else if(t.mode==='比较'){
    const same=new Set(t.models!.map(m=>cubeFace(m,t.side!))).size===1;
    if(b.kind!=='choice'||b.many||b.choices.join()!=='都相同,有不同'||!checked(0,same?'都相同':'有不同'))return '请比较三个物体在同一方向看到的图形';
  }else{
    const list=cubeSelection(t.models!,t.side!,t.look!);
    if(t.look==='相同'){
      if(b.kind!=='choice'||b.many||b.choices.join()!=='有相同的,都不相同'||!checked(0,list.length?'有相同的':'都不相同'))return '逐对比较后再判断有没有相同的图形';
    }else if(b.kind!=='choice'||!b.many&&(!b.onPage||list.length!==1)||b.choices.join()!==cubeLabels.slice(0,t.models!.length).join()||!list.length||
      !checked(0,list.join('、')))return '选图要检查所有符合条件的积木摆法';
  }
}
