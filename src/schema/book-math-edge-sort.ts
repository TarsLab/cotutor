/**
 * 找垂直、平行线段和同组涂色。按画出的线段核对，点按顺序、组间次序和调色板颜色不影响结果。
 * 一笔两点记一对，一笔一点记待配的线段。涂色时一笔一组，纵坐标固定为所选色号。
 */
import type {EdgeSort} from './book-math-edge-sort-source.ts';
import {pairType,intersection} from './book-math-line-pair.ts';
import {along,between} from './book-math-straight.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type {EdgeSort};
export const tags='①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯';
export const edgeName=(t:EdgeSort,i:number)=>t.names?.[i]??tags[i];
export const centerEdge=(t:EdgeSort,i:number)=>along(...t.edges[i],.5);
export const edgeCode=(groups:number[][])=>groups.map(ns=>[...ns].sort((a,b)=>a-b).map(i=>tags[i]).join('')).sort().join('、');
const on=([a,b]:[Point,Point],p:Point)=>Math.abs(between(a,b)-between(p,a)-between(p,b))<1e-6;
function atRight(l:[Point,Point],r:[Point,Point]) {
  const [a,b]=l,[c,d]=r,p=intersection([a,b,c,d]);
  return p&&on(l,p)&&on(r,p)&&(a[0]-b[0])*(c[0]-d[0])+(a[1]-b[1])*(c[1]-d[1])===0;
}
export function edgeRelations(t:EdgeSort) {
  const groups:number[][]=[];
  for(const [i,e] of t.edges.entries()) {
    if(t.mode==='涂平行'&&groups.some(g=>g.includes(i)))continue;
    const row=[i];
    for(let j=i+1;j<t.edges.length;j++) {
      const q=t.edges[j];
      if(!(t.mode==='找垂直'?atRight(e,q):pairType([...e,...q])==='互相平行'))continue;
      if(t.mode==='涂平行')row.push(j);
      else groups.push([i,j]);
    }
    if(row.length>1)groups.push(row);
  }
  return groups;
}
export function edgeAnswers(t:EdgeSort) {
  const groups=edgeRelations(t);
  if(!t.want)return [edgeCode(groups)];
  if(t.want===1)return groups.map(g=>edgeCode([g]));
  return groups.flatMap((g,i)=>groups.slice(i+1).map(q=>edgeCode([g,q])));
}
export function edgeDemo(t:EdgeSort) {
  const groups=edgeRelations(t), symbol=t.mode==='找垂直'?' ⊥ ':' ∥ ';
  const text=groups.map(row=>row.map(i=>edgeName(t,i)).join(symbol));
  if(t.want)return ['例如',...text.slice(0,t.want)];
  // 配对较多时，保留图上的逐段操作，回看区按方向汇总，避免成排列出十几组字母挤掉题图。
  if(t.mode==='找平行'&&t.count&&groups.length>6){
    const counts=new Map<string,number>();
    for(const [i] of groups){
      const [[x,y],[u,v]]=t.edges[i];
      const name=y===v?'横向':x===u?'竖向':'斜向';
      counts.set(name,(counts.get(name)??0)+1);
    }
    const parts=[...counts].map(([name,n])=>name+n+'组');
    return [parts.slice(0,2).join('，'),[...parts.slice(2),'合计'+groups.length+'组'].join('，')];
  }
  const per=Math.ceil(groups.length/3);
  return Array.from({length:Math.ceil(groups.length/per)},(_,i)=>text.slice(i*per,(i+1)*per).join('，'));
}
export type EdgeState={groups:number[][];draft?:number;colors:number[]};
export const colorCount=5;
export function edgeInk(state:EdgeState):Point[][] {
  const ink=state.groups.map((ns,i)=>ns.map((n):Point=>[n+1,state.colors[i]??0]));
  if(state.draft!==undefined)ink.push([[state.draft+1,0]]);
  return ink;
}
export function readEdges(size:number,paint:boolean,ink:Point[][]) {
  const state:EdgeState={groups:[],colors:[]};
  if(ink.length>(paint?colorCount:17))return;
  for(const [i,row] of ink.entries()) {
    if(!row.length)return;
    const ns=row.map(([x])=>x-1),k=row[0][1];
    if(ns.some((n,j)=>!Number.isInteger(n)||n<0||n>=size||row[j][1]!==k)||new Set(ns).size!==ns.length)return;
    if(paint){
      if(!Number.isInteger(k)||k<1||k>colorCount||state.colors.includes(k)||ns.some(n=>state.groups.some(g=>g.includes(n))))return;
      state.colors.push(k);
    }else{
      if(k!==0)return;
      if(ns.length===1&&i===ink.length-1){state.draft=ns[0];continue;}
      if(ns.length!==2||state.groups.some(g=>g.includes(ns[0])&&g.includes(ns[1])))return;
    }
    state.groups.push(ns);
  }
  return state;
}
export function edgeGroupsMark(size:number,paint:boolean,ink:Point[][]) {
  const v=readEdges(size,paint,ink);
  if(v?.groups.length&&v.draft===undefined)return edgeCode(v.groups);
}
export function chooseEdge(v:EdgeState,n:number,color?:number):EdgeState {
  if(color) {
    const old=v.colors.find((_,i)=>v.groups[i].includes(n));
    const colors:number[]=[],groups:number[][]=[];
    for(const [i,r] of v.groups.entries()) {
      const row=r.filter(x=>x!==n);
      if(row.length){colors.push(v.colors[i]);groups.push(row);}
    }
    if(old!==color){
      const i=colors.indexOf(color);
      if(i!==-1)groups[i].push(n);
      else {groups.push([n]);colors.push(color);}
    }
    return {colors,groups};
  }
  if(v.draft===undefined)return {...v,draft:n};
  const k=v.draft;
  if(k===n||v.groups.length>=16||v.groups.some(g=>g.includes(k)&&g.includes(n)))return {...v,draft:undefined};
  return {groups:[...v.groups,[k,n]],colors:[]};
}
export function edgeSortDrawing(t:EdgeSort,plan:ReturnType<typeof layout>) {
  const sample=edgeRelations(t)[0];
  for(const [k,i] of sample.slice(0,2).entries()) {
    const [a,b]=t.edges[i];
    plan.add(k?'move':'ready',between(a,b)<73?tap(...centerEdge(t,i)):swipe(a,b),undefined,k?'找到同一组的另一条线段':'沿着一条直边找位置');
  }
  plan.add('group',tap(...centerEdge(t,sample[0])),undefined,'用直角或平移检查两条边的关系');
  plan.add('result',tap(...centerEdge(t,sample[1])),undefined,'回到整幅图，按组检查');
}
