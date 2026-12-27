/** 藏宝图记录学生亲手摆的地点、编号和同伴试找的结果。交换时只显示地标和试找笔迹，画法不同没有唯一答案。 */
import {campusPlaces} from './book-math-campus-map.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {TreasurePlan} from './book-math-treasure-plan-source.ts';
export type {TreasurePlan};

export const siteTitles=[...campusPlaces,'大树','花坛','水池','走廊','校舍','小桥'];
export type Dot=[number,number,number];
export type Draft={stage:0|1|2;sites:Dot[];pins:Dot[];guesses:Dot[]};
export const emptyMap=():Draft=>({stage:0,sites:[],pins:[],guesses:[]});
export const schoolLayout:Dot[]=[[0,2,0],[1,4,0],[2,4,2],[3,4,4],[4,2,4],[5,0,4],[6,0,2],[7,0,0],[8,2,2],[9,3,2]];
export const dotAt=([,x,y]:Dot):Point=>[158+x*114,51+y*60];
export const enough=(d:Draft)=>d.sites.length>=2&&d.pins.length>0;
export function landmarkInk(d:Draft):Point[][]{
  const rows=[d.sites,d.pins,d.guesses].flatMap((list,k)=>list.map(([i,x,y]):Point[]=>[[i+1,x+1],[y+1,k]]));
  return rows.length?[[[0,d.stage]],...rows]:[];
}
export function readLandmarks(ink:Point[][]){
  const out=emptyMap();
  if(!ink.length)return out;
  if(ink.length>27||ink[0].length!==1||ink[0][0][0]!==0)return;
  const stage=ink[0][0][1];
  if(stage!==0&&stage!==1&&stage!==2)return;
  out.stage=stage;
  for(const row of ink.slice(1)){
    if(row.length!==2||row.flat().some(n=>!Number.isInteger(n)))return;
    const [[n,x],[y,k]]=row;
    const list=[out.sites,out.pins,out.guesses][k];
    if(!list||n<1||n>(k?5:siteTitles.length)||x<1||x>5||y<1||y>5||list.some(([i,a,b])=>n===i+1||x===a+1&&y===b+1))return;
    list.push([n-1,x-1,y-1]);
  }
  if(stage!==0&&!enough(out)||stage===0&&out.guesses.length||stage===2&&out.guesses.length!==out.pins.length||
    out.guesses.some(([i])=>!out.pins.some(([j])=>i===j)))return;
  return out;
}
export function landmarksMark(mode:TreasurePlan['mode'],ink:Point[][]){
  const d=readLandmarks(ink);
  if(!d||!enough(d))return;
  if(mode==='制图')return '已画藏宝图';
  if(d.stage===2)return '已对照两图';
}
export function describeMap(d:Draft){
  const names=(ps:Dot[],pin=false)=>ps.map(([i,x,y])=>(pin?i+1+'号':siteTitles[i])+'在第'+(y+1)+'行第'+(x+1)+'列').join('，');
  return '上北下南。'+names(d.sites)+'。'+(d.stage===1?'正在交换试找，隐藏藏点，不要提示位置。':'藏宝位置'+names(d.pins,true)+'。')+
    (d.guesses.length?'同伴试找'+names(d.guesses,true)+'。':'');
}
export function putDot(list:Dot[],i:number,x:number,y:number):Dot[]{
  const other=list.find(([k,a,b])=>k!==i&&a===x&&b===y);
  const here=list.find(([k])=>k===i);
  if(other&&!here)return list;
  const out=list.filter(([k])=>k!==i&&k!==other?.[0]);
  if(other&&here)out.push([other[0],here[1],here[2]]);
  out.push([i,x,y]);
  return out;
}
export const mapDemo=(m:TreasurePlan['mode'])=>m==='制图'?['标明北向和地标。','给宝藏编号，说明它在哪里。']:['藏好后隐去标记，口述指令。','交换试找，对照两图再改指令。'];
export function treasurePlanDrawing(t:TreasurePlan,plan:ReturnType<typeof layout>){
  const make=t.mode==='制图';
  plan.add('ready',tap(697,59),undefined,'先标明北向');
  plan.add('move',swipe([386,291],[386,171]),undefined,'从大门找到操场，补上周围的地点');
  plan.add('group',tap(158,291),undefined,'试着在科技馆附近标一个编号');
  plan.add('move',swipe([386,171],[158,291]),undefined,make?'从参照点说清方向':'藏好后把图交给同伴');
  plan.add('result',tap(158,291),undefined,make?'添上指令，再试着找一找':'把试找的点和原图放到一起比较');
}
