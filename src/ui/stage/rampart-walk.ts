/**
 * 《长城》登城段。把脚下的方砖、外侧垛子和敌楼放在同一条路上，按眼高和转头角度投影。
 * 底部礌石孔和上面的瞭望口穿过同一块墙，蹲下、抬头时能从开口看到后面的山。
 */
import { ease } from './garden-art.ts';
import { mix, seed, type Pen } from './scene-watercolor.ts';
import type { LandscapeDesign } from '../../schema/index.ts';

type Art = Extract<LandscapeDesign,{renderer:'rampart'}>['art'];
type Point = [number,number,number];
const { cos, sin, floor } = Math;
const tones=['#87796c','#978576','#b9a693','#97847b','#ab9681','#ad9b8c','#958778','#95847c'];

export function walk(c:Pen,tower:HTMLCanvasElement,d:number,a:Art) {
  const onto=ease(a.climb,a.bricks,d), stop=ease(a.bricks,a.hole,d);
  const up=ease(a.hole+.017,a.look,d), forward=ease(a.look+.01,a.tower,d);
  const touch=ease(a.tower+.035,a.stone,d), away=ease(a.stone+.076,a.ridge,d);
  const side=stop*(1-forward), peer=touch*(1-away);
  const s=1.2+2.22*onto+1.78*stop+9.57*forward+.13*touch+.61*peer+1.34*away;
  const x=.41*onto+.27*side+1.15*peer;
  const eye=1.61-1.1*side+.99*side*up-.695*peer;
  const yaw=1.18*side+1.38*peer-.13*forward*(1-peer);
  const center=762-35*forward*(1-peer), horizon=127+side*(29*up-7)+32*forward-25*peer;
  const focal=254-33*side-117*peer;
  const project=(x0:number,h:number,z:number):Point=>[
    (x0-x)*cos(yaw)-(z-s)*sin(yaw),eye-h,(z-s)*cos(yaw)+(x0-x)*sin(yaw),
  ];
  const pos=([u,v,w]:Point)=>[center+focal*u/w,horizon+focal*v/w];
  const near=.17;
  // 靠近城砖时一块砖会横跨眼前，先按近裁面切掉身后的部分。
  const face=(tone:string,edge:string,width:number,...pts:Point[])=>{
    const front:Point[]=[];
    let p=pts.at(-1)!;
    for(const q of pts){
      if ((p[2]<near)!==(q[2]<near)) {
        const u=(near-p[2])/(q[2]-p[2]);
        front.push([mix(p[0],q[0],u),mix(p[1],q[1],u),near]);
      }
      if (q[2]>=near) front.push(q);
      p=q;
    }
    if (front.length<3) return;
    const xy=front.map(pos);
    if (xy.every(([u])=>u<0) || xy.every(([u])=>u>1100) || xy.every(([,v])=>v>333) || xy.every(([,v])=>v<0)) return;
    c.beginPath(); c.moveTo(xy[0][0],xy[0][1]);
    for(let j=1;j<xy.length;j++) c.lineTo(xy[j][0],xy[j][1]);
    c.closePath(); c.fillStyle=tone; c.fill();
    c.lineWidth=width; c.strokeStyle=edge; c.stroke();
  };
  const floorTile=(x1:number,x2:number,y:number,l:number,r:number,tone:string,edge:string,w=.91)=>
    face(tone,edge,w,project(x1,y,l),project(x2,y,l),project(x2,y,r),project(x1,y,r));
  const sideFace=(v:number,l:number,r:number,b:number,h:number,tone:string,edge:string,w=.87)=>
    face(tone,edge,w,project(v,b,l),project(v,b,r),project(v,h,r),project(v,h,l));
  const jamb=(z:number,b:number,h:number,tone:string)=>
    face(tone,'#765f4c',.66,project(2.46,b,z),project(2.85,b,z),project(2.85,h,z),project(2.46,h,z));
  const towerBase=project(0,0,20);
  if (towerBase[2]>1 && yaw<1.11) {
    const [tx,ty]=pos(towerBase), width=focal*6.43/towerBase[2];
    c.save(); c.globalAlpha*=1-ease(.91,1.11,yaw);
    c.drawImage(tower,tx-width*.48,ty-width*.76,width,width*.79); c.restore();
  }
  const start=floor(s)-5;
  floorTile(-2.57,2.58,0,start,20,'#998d7c','#746752');
  for (let k=32;k>=start/.625;k--) {
    const z=k*.625, r=Math.min(z+.625,20);
    if (r<=z) continue;
    for (let j=-4;j<4;j++) {
      const x1=j*.625, v=seed(k*8+j);
      floorTile(x1,x1+.625,0,z,r,tones[floor(v*tones.length)],'#d1c1a7');
    }
    floorTile(.34,2.51,.002,z,r,'#423f4540','#433a3c14',.33);
  }
  sideFace(-2.46,start,20,0,1.02,'#8c7e70','#817160');
  floorTile(-2.79,-2.46,1.02,start,20,'#f1d1a1','#b59876');
  for(let j=19;j>=start;j--) for(let k=0;k<4;k++) {
    sideFace(-2.46,j,j+1,k*.248,(k+1)*.248,tones[(k+Math.abs(j))%8],'#cbb59a');
  }
  const brick=(l:number,r:number,b:number,h:number,key:number)=>{
    const v=seed(key);
    sideFace(2.46,l,r,b,h,tones[floor(v*8)],'#594f4a',.98);
    sideFace(2.46,l+.009,r-.009,h-.019,h-.007,'#d9bf9c','#d9bf9c',.58);
    if (peer>.11 && Math.abs(l-s)<4) {
      for(let k=0;k<7;k++) {
        const u=seed(17*key+k), q=mix(l,r,u*.83), y=mix(b,h,.09+.7*seed(k+7*key));
        sideFace(2.46,q,q+.12*(r-l)*seed(k+key),y,y+.009,'#5e514a52','#54413749',.38);
      }
    }
  };
  const order=[-1,0,1,2,3,4,5,6,7].sort((i,j)=>Math.abs(j*3-s)-Math.abs(i*3-s));
  for(const j of order) {
    const z=3*j;
    if (z<s-5 || z>=20) continue;
    // 城墙外侧每隔三米一处底孔。间隔一块垛子再开一个上方的瞭望口。
    const low=.49, high=1.65, top=2.23;
    for(const [base,height,width] of [[.076,low,.225],[1.18,high,.32]]) {
      if (base>1 && j%2) continue;
      floorTile(2.46,2.85,base,z-width,z+width,'#b99f86','#73604d');
      floorTile(2.46,2.85,height,z-width,z+width,'#5a4c41','#604e44');
      jamb(z+width,base,height,'#5c5048'); jamb(z-width,base,height,'#615147');
    }
    for(let k=0;k<9;k++) {
      const bottom=[0,.076,.288,low,.72,.96,1.18,1.414,high][k];
      const h=[.076,.288,low,.72,.96,1.18,1.414,high,top][k];
      if (k===4) {
        // 扶住的那排条石从一处底孔上方跨到下一段。凿痕留在石面上，走动时跟石头一起移。
        sideFace(2.46,z-1.5,z+1.5,bottom,h,'#c4b8a3','#68554a',1.22);
        sideFace(2.46,z-1.48,z+1.48,h-.027,h-.005,'#e9d7bd','#ae9b83',.55);
        if (Math.abs(z-s)<2.9) {
          for (let v=0;v<46;v++) {
            const key=31*j+v, q=z-1.43+seed(5*key)*2.62;
            const y=bottom+.024+seed(3*key+1)*.15, l=.023+.17*seed(11*key+7);
            const color=v%4?'#5d49403b':'#fff1d782';
            face(color,color,.45,project(2.46,y,q),project(2.46,y+.012,q+l),project(2.46,y-.004,q+l*.37));
          }
        }
        continue;
      }
      const extent=k<5?1.5:1.16;
      const hole=k===1||k===2?.225:(k===6||k===7)&&!(j%2)?.32:0;
      const mid=hole>0?hole:k%2?.38:0;
      const cuts=[-extent,-.74,-mid,...(hole?[mid]:[]),.74,extent];
      for(let q=0;q+1<cuts.length;q++) {
        if (hole>0 && q===2) continue;
        brick(z+cuts[q],z+cuts[q+1],bottom,h,13*k+j*251+q);
      }
    }
    floorTile(2.46,2.85,top,z-1.16,z+1.16,'#f3d6b0','#ab957e');
    for(const v of [-1,1]) {
      if (s>z+1.16&&v===1 || s<z-1.16&&v===-1) jamb(z+v*1.16,.96,top,'#d3bca2');
      floorTile(2.46,2.85,.96,z+v*1.16,z+v*1.5,'#efd2b5','#957757');
    }
  }
}
