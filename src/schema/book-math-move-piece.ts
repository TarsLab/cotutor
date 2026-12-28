/** 每幅图在自己的格子或厘米尺度上平移。同一段的两端平移相同距离，阶梯只移动边线，不搬面积。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export const slideShapes=['月牙','火箭','半圆','弯带','斜边','阶梯','小鱼','方格火箭'] as const;
export type MovePiece=Extract<MathTool,{kind:'movePiece'}>;
type Move={label:string;from:Point;by:Point};
type Story={w:number;h:number;unit:number;x:number;y:number;moves:Move[];parts?:number;edge?:true};
const stories:Record<typeof slideShapes[number],Story>={
  月牙:{w:6,h:4,unit:51,x:280,y:65,moves:[{label:'凸出的半圆',from:[-1,2],by:[6,0]}]},
  火箭:{w:9,h:3,unit:48,x:126,y:88,moves:[{label:'三角形尖头',from:[9.9,1.5],by:[-9,0]}]},
  方格火箭:{w:11,h:4,unit:44,x:119,y:74,moves:[{label:'三角形尖头',from:[11.8,2],by:[-11,0]}]},
  半圆:{w:3,h:2,unit:103,x:244,y:63,parts:3,moves:[{label:'右边的半圆',from:[2.5,1],by:[-2,0]}]},
  弯带:{w:2,h:1,unit:184,x:216,y:70,parts:2,moves:[{label:'右上方弯角',from:[1.22,.22],by:[-1,0]}]},
  斜边:{w:3,h:1,unit:123,x:154,y:101,parts:3,moves:[{label:'右侧三角形',from:[3.3,.3],by:[-3,0]}]},
  阶梯:{w:10,h:5,unit:42,x:181,y:65,edge:true,moves:[
    {label:'横着的各段',from:[7.5,2.5],by:[0,-2.5]},{label:'竖着的各段',from:[6.5,2],by:[3.5,0]}]},
  小鱼:{w:3,h:2,unit:96,x:208,y:94,moves:[
    {label:'背上的半圆',from:[2.5,-.23],by:[0,2]},{label:'三角形鱼头',from:[3.4,1],by:[-3,0]}]}
};
export function movePieceWork(t:MovePiece){
  const s=stories[t.shape],{x,y,w,h,unit,parts,edge}=s;
  const value=edge?(w+h)*2:w*h;
  const demo=parts?['涂色部分拼成1份','占整个图形的1/'+parts]:
    edge?['横段共'+w+'厘米，竖段共'+h+'厘米','（'+w+'＋'+h+'）×2＝'+value+'（厘米）']:
    ['移拼后长'+w+'厘米，宽'+h+'厘米',w+'×'+h+'＝'+value+'（平方厘米）'];
  const keys=parts?[1,parts]:[w,h,value];
  const place=([a,b]:Point):Point=>[Math.round(x+a*unit),Math.round(y+b*unit)];
  return {...s,demo,keys:keys.map(String),place};
}
export function movePieceDrawing(t:MovePiece,plan:ReturnType<typeof layout>){
  const {moves,place,w,h,parts,edge}=movePieceWork(t);
  plan.add('ready',tap(...place(moves[0].from)),undefined,edge?'区别横段和竖段':'找可以平移的部分和对应的缺口');
  for(const {from,by}of moves)plan.add('move',drag(place(from),place([from[0]+by[0],from[1]+by[1]])),undefined,'沿同一方向平移，不旋转也不翻面');
  plan.add('group',tap(...place([w/2,h])),undefined,parts?'分成等大的几份':'检查长和宽');
  plan.add('result',tap(...place([w/2,h/2])),undefined,parts?'观察其中有几份涂色':edge?'横段、竖段各有两组':'用移拼后的长方形计算面积');
}
