/**
 * 《金字塔》。原书的高、边长、图例不动。右边空处用同一座塔做正投影，
 * 高取示意图中的原高，转到正上方后只比较占地。球场按相同比例画一个，不铺成整格。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, mix, seed, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art=Extract<LandscapeDesign,{renderer:'pyramid'}>['art'];
type Point=[number,number];
const {sin,cos,PI,min,max}=Math;

function line(p:Pen,[x,y]:Point,[u,v]:Point,ink:string,w:number) {
  p.strokeStyle=ink;p.lineWidth=w;p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.stroke();
}

function face(p:Pen,points:Point[],color:string,border:string,w:number) {
  p.beginPath();for(const [x,y] of points)p.lineTo(x,y);
  p.closePath();p.fillStyle=color;p.fill();p.strokeStyle=border;p.lineWidth=w;p.stroke();
}

function along([x,y]:Point,[u,v]:Point,k:number):Point {
  return [mix(x,u,k),mix(y,v,k)];
}

function model(p:Pen,a:Art,d:number,manual:boolean) {
  const e=(x:number,y:number)=>ease(x,y,d);
  const tilt=.46*e(a.high,a.turn)+.54*e(a.turn,a.base);
  const back=manual ? 0 : e(a.returning,.972);
  const v=tilt-.78*back;
  const ang=PI*.5*v, yaw=.35*(1-e(.01,a.side))+.6*sin(v*PI), h=146, half=115;
  function project(x:number,z:number,y=0) {
    // 绕竖轴转，然后抬升相机。视线的深度用于决定绘制顺序。
    const X=x*cos(yaw)-z*sin(yaw),Z=z*cos(yaw)+x*sin(yaw);
    return {x:X,y:Z*sin(ang)-y*cos(ang),z:Z*cos(ang)+y*sin(ang)};
  }
  const raw=[project(-half,half),project(half,half),project(half,-half),project(-half,-half)];
  const apex=project(0,0,h), low=max(...raw.map(k=>k.y)),high=min(apex.y,...raw.map(k=>k.y));
  const k=142/(low-high),base=82-(low+high)*.5*k,center=204;
  const toScreen=(p:typeof apex):Point=>[center+p.x*k,base+p.y*k];
  const tip=toScreen(apex),corners=raw.map(toScreen);
  const show=e(a.measure,a.high)*(1-e(a.high,a.turn));
  if(v<.93) {
    p.save();p.globalAlpha=(1-v)*.23;
    face(p,[corners[0],corners[3],[center+173,base+7],corners[1]],'#9b6134','#b57746',.7);p.restore();
  }
  if(show>0) {
    const H=h*k*cos(ang),x=24,w=34;
    p.save();p.globalAlpha=show;
    p.fillStyle='#496e75';p.fillRect(x,base-H,w,H);
    for(let i=0;i<50;i++) {
      p.fillStyle=i%10===0?'#fff1c5':'#b8d5c8';
      p.fillRect(x+2,base-H+i*H/50,w-4,H/50*.44);
    }
    p.setLineDash([3.5,4]);
    line(p,[x-8,base-H],tip,'#805c3c',1.3);
    line(p,[x-8,base],[center,base],'#805c3c',1.3);
    p.restore();
  }
  const order=raw.map((q,i)=>({i,z:q.z+raw[(i+1)%4].z})).sort((l,r)=>l.z-r.z);
  for(const {i} of order) {
    const l=corners[i],r=corners[(i+1)%4];
    const area=(r[0]-l[0])*(tip[1]-l[1])-(r[1]-l[1])*(tip[0]-l[0]);
    if(area>=-.001)continue;
    face(p,[l,r,tip],['#edb976','#b57647','#d39762','#f1ca91'][i],'#99562e',1.33);
    for(let j=0;j<18;j++){
      const s=along(l,tip,j/18),f=along(r,tip,j/18);
      line(p,s,f,'#fff1c484',1.05);
      for(let b=0;b<18-j;b++) {
        const t=b/(18-j);
        line(p,along(s,f,t),along(along(s,f,t),tip,1/(18-j)),'#79411150',.92);
      }
    }
  }
  const highLine=show+e(a.high,a.turn)*(1-e(a.turn,a.base));
  if(highLine>0) {
    p.save();p.globalAlpha=highLine;
    p.setLineDash([5,4]);line(p,tip,[center,base],'#1f565a',2.6);p.setLineDash([]);
    stroke(p,'M204 '+(base-10)+'h10v10','#255456',1.8);
    dot(p,center,base,3.3,3.3,'#164a4e');dot(p,...tip,3.7,3.7,'#164a4e');p.restore();
  }
  const area=e(a.high+.01,a.base)*(1-back);
  if(area>0) {
    p.save();p.globalAlpha=area;
    face(p,corners,'#efbc6d67','#21675b',3.5);
    for(const x of corners)dot(p,...x,3.1,3.1,'#11473f');
    p.globalAlpha=e(a.base-.058,a.base)*(1-back);
    p.translate(315,83);p.scale(k,k);
    p.fillStyle='#337665';p.fillRect(-14,-7.5,28,15);
    p.strokeStyle='#effcd9';p.lineWidth=1.2;p.strokeRect(-14,-7.5,28,15);
    line(p,[0,-7.5],[0,7.5],'#faffdd',1);
    dot(p,0,0,1.9,1.9,'#faedc5');p.restore();
  }
}

export function createPyramidPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),stone=layer(770,358);
  stone.scale(2,2);stone.lineCap=stone.lineJoin='round';
  const paper=grain(stone);
  return (_time:number,t:number,d:number,manual:boolean)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1415);
    const y=page?228:380, x=page?616:622,scale=page?.887:.925;
    const tinge=c.createRadialGradient(x+179,y+112,11,x+179,y+112,327);
    tinge.addColorStop(0,'#f7db9dba');tinge.addColorStop(1,'#faefa900');
    c.fillStyle=tinge;c.fillRect(0,0,1000,page?703:636);
    stone.clearRect(0,0,385,179);
    for(let i=0;i<41;i++) {
      const x=seed(i+72)*360,y=136+28*seed(i);
      dot(stone,x+sin(t*.4+i)*2,y,8.3*seed(i+7),.73,'#995d2426');
    }
    model(stone,a,d,manual);
    stone.globalCompositeOperation='source-atop';
    stone.fillStyle=paper;stone.fillRect(0,0,385,179);stone.globalCompositeOperation='source-over';
    c.drawImage(stone.canvas,x,y,385*scale,179*scale);
    if(page) {
      // 原照片在习题下面。云层和沙地缓缓错开，塔身的比例保持原样。
      const pan=63*d+42*ease(a.returning,1,d);
      c.drawImage(ink,-11-pan,841,1137,576);
      c.fillStyle=wash(c,1092,1186,'#fff','#ffffff00');c.fillRect(0,1092,1000,95);
      c.drawImage(ink,0,353,746,25,-172+pan*1.24,1383,1173,39);
    }
  };
}
