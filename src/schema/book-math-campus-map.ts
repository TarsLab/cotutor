/** 校园示意图的大致方位和角落位置。带编号的五处图标属于另一张示例图，按口令寻宝时不显示这组编号。 */
import {compassNames} from './book-math-heading-dial.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {CampusMap} from './book-math-campus-map-source.ts';
export type {CampusMap};
export const campusPlaces=['教学楼','多功能厅','图书馆','存车处','大门','科技馆','体育馆','食堂','操场','升旗台'];
export const campusCenters:Point[]=[[388,52],[581,52],[619,167],[582,279],[403,291],[171,279],[169,167],[171,52],[359,169],[495,170]];
export const pins=[
  {site:9,p:[495,213],side:'南侧'},
  {site:8,p:[307,115],side:'西北侧'},
  {site:0,p:[454,81],side:'东南角附近'},
  {site:3,p:[649,250],side:'东北角附近'},
  {site:5,p:[238,250],side:'东北角附近'}
] satisfies {site:number;p:Point;side:string}[];
export const cornerPoints:Point[]=[[590,74],[590,266],[210,266],[210,74]];
export const roomNames=['西边第1间','西边第2间','西边第3间','西边第4间'];
export const roomPoints:Point[]=roomNames.map((_,i)=>[170+i*146,177]);
export function campusData(t:CampusMap){
  if(t.mode==='角落'){
    const i=t.n,site=t.site!;
    return {points:cornerPoints,names:['东北角','东南角','西南角','西北角'],i,base:[400,170] as Point,
      demo:[site+'的'+compassNames[i*2+1]+'角在图中'+['右上','右下','左下','左上'][i]+'方。']};
  }
  if(t.mode==='教室'){
    return {points:roomPoints,names:roomNames,i:0,base:[99,177] as Point,demo:['教学楼2层，西边第一间。','进教室后再找离前黑板1米处。']};
  }
  if(t.mode==='读图标'){
    const pin=pins[t.n-1];
    return {points:campusCenters,names:campusPlaces,i:pin.site,base:pin.p,
      demo:[t.n+'号在'+campusPlaces[pin.site]+pin.side+'。','图标只表示大致位置。']};
  }
  return {points:campusCenters,names:campusPlaces,i:t.n,base:campusCenters[8],demo:['校园'+compassNames[t.n]+'面是'+campusPlaces[t.n]+'。']};
}
export function campusMapDrawing(t:CampusMap,plan:ReturnType<typeof layout>) {
  const {points,base,i}=campusData(t),spot=points[i];
  plan.add('ready',tap(704,49),undefined,'先找到地图上的北');
  plan.add('ready',tap(...base),undefined,'认清这次要从哪里看');
  plan.add('move',t.mode==='读图标'?tap(...spot):swipe(base,spot),undefined,'沿线索定位');
  plan.add('result',tap(...spot),undefined,'回到寻宝指令核对范围与位置');
}
