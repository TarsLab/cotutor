/**
 * 观察小房子时四个孩子看的都是同一座房。屋脊沿前后方向，烟囱和门窗都在右坡一侧。
 * 相机绕到背面，烟囱的左右随之交换。绕到左边时，屋脊会挡住烟囱下部。
 */
import { dot, type Vec } from './book-math-space.ts';

interface Surface {
  name:string;
  fill:string;
  path:Vec[];
}
const roof='#ffe34e',wall='#fffcf2',green='#86b444';
export function houseFaces(eye:Vec) {
  const body:Surface[]=[], tiles:Surface[]=[], chimney:Surface[]=[], base:Surface[]=[];
  function face(out:Surface[],normal:Vec,name:string,fill:string,...path:Vec[]){
    if(dot(normal,eye)>1e-6) out.push({name,fill,path});
  }

  // 台座。仰看时最后画，俯看时先画。
  const bottom:Vec[]=[[-1.59,1.87,-1.61],[1.59,1.87,-1.61],[1.59,1.87,1.61],[-1.59,1.87,1.61]];
  const top=bottom.map<Vec>(([x,,z])=>[x,1.42,z]);
  face(base,[0,1,0],'台座底面',green,...bottom);
  face(base,[0,-1,0],'台座顶面','#adcc67',...top);
  for(const s of [-1,1]){
    const x=1.59*s,z=1.61*s, end:Vec=[0,0,s], side:Vec=[s,0,0];
    face(base,side,'台座侧面',green,[x,1.42,-1.61],[x,1.87,-1.61],[x,1.87,1.61],[x,1.42,1.61]);
    face(base,end,'台座正背面',green,[-1.59,1.42,z],[1.59,1.42,z],[1.59,1.87,z],[-1.59,1.87,z]);
    const w=1.43*s,d=1.48*s;
    face(body,end,'山墙',wall,[-1.43,1.42,d],[1.43,1.42,d],[1.43,-.23,d],[0,-1.66,d],[-1.43,-.23,d]);
    face(body,side,'侧墙',s>0?'#fff9e9':'#f6f4ed',[w,1.42,-1.48],[w,1.42,1.48],[w,-.23,1.48],[w,-.23,-1.48]);
    face(tiles,[s,-1,0],'屋面',s>0?roof:'#ffec78',[0,-1.9,-1.61],[0,-1.9,1.61],[x,-.31,1.61],[x,-.31,-1.61]);
    face(tiles,side,'檐口','#efbd32',[x,-.31,-1.61],[x,-.31,1.61],[x,-.07,1.61],[x,-.07,-1.61]);
    face(tiles,end,'屋顶轮廓',roof,[-1.59,-.31,z],[0,-1.9,z],[1.59,-.31,z],[1.59,-.07,z],[0,-1.66,z],[-1.59,-.07,z]);
  }

  const right:Vec=[1,0,0];
  const arc=Array.from({length:13},(_,i):Vec=>[1.43,.6-.34*Math.sin(i*Math.PI/12),.65+.34*Math.cos(i*Math.PI/12)]);
  face(body,right,'门','#ffefd6',[1.43,1.42,.99],...arc,[1.43,1.42,.31]);
  face(body,right,'窗','#c6e2ee',[1.43,.2,-.98],[1.43,.2,-.38],[1.43,.78,-.38],[1.43,.78,-.98]);
  // 投币口在屋顶，沿房子的纵深方向开。
  face(tiles,[1,-1,0],'投币口','#836a21',[.84,-1.06,.15],[.84,-1.06,1.14],[.96,-.94,1.14],[.96,-.94,.15]);
  const a=.66,b=1.03,d=-1.17,e=-.81,h=-2.03;
  for(const s of [-1,1]){
    const x=s>0?b:a,z=s>0?e:d;
    face(chimney,[s,0,0],'烟囱侧面',roof,[x,h,d],[x,h,e],[x,x-1.9,e],[x,x-1.9,d]);
    face(chimney,[0,0,s],'烟囱正背面',roof,[a,h,z],[b,h,z],[b,b-1.9,z],[a,a-1.9,z]);
  }
  face(chimney,[0,-1,0],'烟囱口','#f5c744',[a,h,d],[b,h,d],[b,h,e],[a,h,e]);
  const above=dot([1,-1,0],eye)>1e-6;
  const house=above?[...body,...tiles,...chimney]:[...chimney,...body,...tiles];
  return eye[1]>0?[...house,...base]:[...base,...house];
}
