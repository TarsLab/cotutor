/**
 * 《骑鹅旅行记》从墙头到空中的同一个院子。地块、房梁和石墙共用坐标，
 * 视点上升时能看见屋脊背面和墙内的路，孩子可以拨回去认同一座白房子。
 */
import { dot, seed, wash, type Pen } from './scene-watercolor.ts';

type XYZ=[number,number,number];
const {sin,cos}=Math;

export function homestead(p:Pen,rise:number,pan:number,t:number){
  const angle=.124+.998*rise,yaw=.19+.22*rise-.16*pan;
  const pitch=sin(angle),up=cos(angle),scale=.87-.48*rise;
  const sx=418+148*pan-59*rise,sy=209+39*rise;
  const turn=cos(yaw),side=sin(yaw);
  function place(x:number,y:number,z:number):XYZ{
    const left=x*turn-z*side,depth=x*side+z*turn;
    const k=scale*1790/Math.max(420,1790-scale*(depth*up+y*pitch));
    return [sx+k*left,sy+k*(depth*pitch-y*up),k];
  }
  function plane(nodes:XYZ[],fill:string,edge?:string,line=1){
    p.beginPath();
    for(const [i,[x,y,z]] of nodes.entries()){
      const [u,v]=place(x,y,z);
      if(i)p.lineTo(u,v);else p.moveTo(u,v);
    }
    p.closePath();p.fillStyle=fill;p.fill();
    if(edge){p.strokeStyle=edge;p.lineWidth=line*scale;p.stroke();}
  }
  function stripe(x:number,z:number,w:number,l:number,color:string){
    plane([[x,0,z],[x+w,0,z],[x+w,0,z+l],[x,0,z+l]],color);
  }
  function wood(x:number,z:number,tall:number){
    const [X,Y,k]=place(x,0,z),h=tall*k;
    dot(p,X+5*k,Y,h*.34,h*.098,'#4b573d2d');
    p.fillStyle='#826a4b';p.fillRect(X-2*k,Y-h*.61,4*k,h*.61);
    const sway=sin(x+t*1.23)*k*.96;
    for(let j=0;j<6;j++){
      const u=X+(j%3-1)*h*.115+sway;
      dot(p,u,Y-h*(.45+.094*j),h*(.31-.026*j),h*(.26-.015*j),
        ['#648664','#759467','#88a16b','#92ad6e','#a3b87c','#b8c98a'][j]);
    }
  }
  function house(x:number,z:number,w:number,l:number,h:number,tiles:string){
    const a=x+w,b=z+l/2,c=z+l,r=h*1.58,ink='#826550',chalk='#f9f4db';
    stripe(x-14,z+19,w+47,l+4,'#534c3228');
    plane([[x,0,z],[x,h,z],[x,r,b],[x,h,c],[x,0,c]],'#cec4a9',ink);
    plane([[x,0,c],[x,h,c],[a,h,c],[a,0,c]],chalk,ink);
    plane([[a,0,z],[a,h,z],[a,r,b],[a,h,c],[a,0,c]],'#ece0bf',ink);
    for(let j=0;j<5;j++){
      const u=x+(j+.5)*w/5,v=h*(j===2?0:.38);
      plane([[u-8,v,c],[u-8,h*.78,c],[u+8,h*.78,c],[u+8,v,c]],j===2?'#805542':'#5b7877','#af8e70');
    }
    for(const u of [x,x+w*.36,x+w*.64,a]){
      plane([[u-2,0,c],[u-2,h,c],[u+2,h,c],[u+2,0,c]],ink);
    }
    plane([[x-8,h,z-5],[x-8,r,b],[a+8,r,b],[a+8,h,z-5]],'#854638',ink);
    plane([[x-8,r,b],[x-8,h,c+6],[a+8,h,c+6],[a+8,r,b]],tiles,ink);
    for(let j=1;j<6;j++){
      const u=x+w*j/6;
      plane([[u,r,b],[u,h,c+6],[u+1.5,h,c+6],[u+1.5,r,b]],'#8449335c');
    }
    plane([[a-27,r-11,b],[a-26,r+21,b],[a-11,r+21,b],[a-10,r-11,b]],'#d0b592',ink);
    const [xx,yy]=place(a-18,r+19,b);
    for(let j=0;j<13;j++){
      const t0=(t*.115+j/13)%1;
      dot(p,xx+t0*29*scale,yy-56*t0*scale,(4+t0*9)*scale,(4+5*t0)*scale,'rgba(254,255,246,'+(.29-.28*t0)+')');
    }
  }

  p.fillStyle=wash(p,0,355,'#b4d9e7','#e3f1ea','#ede9c9');
  p.fillRect(0,0,1000,377);
  plane([[-3400,0,-2400],[3400,0,-2400],[3400,0,1150],[-3400,0,1150]],'#c2cf91');
  for(let j=0;j<8;j++)for(let i=0;i<9;i++){
    const x=i*426-1963,z=j*308-1730;
    stripe(x,z,418,299,['#c9ce82','#acc184','#e0c985','#a3bb77','#d1cf97'][(j*4+i*3)%5]);
  }
  for(let j=0;j<32;j++){
    const x=-2080+130*j,z=-472-216*sin(j*.41),n=-472-216*sin((j+1)*.41);
    plane([[x,0,z],[x+130,0,n],[x+130,0,n+54],[x,0,z+54]],'#83b9b6');
    wood(x+32,z+105,56+64*seed(j));
  }
  stripe(-384,-189,816,467,'#b3c37e');
  stripe(-333,-101,654,281,'#dfd6a1');
  stripe(7,153,47,914,'#e9ddaf');
  for(let j=0;j<15;j++)wood(-481+67*j,-208,73+65*seed(91+j));
  house(161,-114,137,91,61,'#b67546');house(-146,-74,226,116,85,'#c06749');
  house(-344,24,127,93,51,'#bc7759');
  for(let j=0;j<9;j++)wood(345+89*seed(j),-23+j*38,51+77*seed(j*3));
  for(const x of [-420,-329,-278,307,493])wood(x,204,66+73*seed(x));
  for(const [x,w] of [[-364,365],[61,352]]){
    plane([[x,0,233],[x,26,233],[x+w,26,233],[x+w,0,233]],'#939789');
    plane([[x,26,233],[x,26,219],[x+w,26,219],[x+w,26,233]],'#d8dbc1');
  }
}
