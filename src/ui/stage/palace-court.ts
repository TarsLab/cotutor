/**
 * 《故宫博物院》的游览示意，由原页画笔调用。建筑、河道和五座桥用同一组地面坐标。
 * 长短只表达前后关系。视点过神武门后向南回望，中间一座攒尖顶用来分清前后次序。
 */
import { ease } from './garden-art.ts';
import { crown, dot, seed, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos, abs }=Math;
type Place = [number,number,number];
type Point = [number,number];
type Court = [number,number,number,number,number,number,number?];

// 横向中心、离午门的纵向位置、半宽、进深的一半、柱高、顶式、台级。
// 顶式 0 是长廊，1 是重檐，2 是攒尖。南在前，北在后。
const halls:Court[]=[
  [0,0,112,37,74,1,3],[0,315,104,35,52,1,1],
  [0,570,171,62,70,1,3],[0,754,61,45,47,2,3],[0,909,139,51,54,1,3],
  [0,1120,73,21,32,0,1],
  [0,1336,131,47,54,1,2],[0,1479,51,40,41,2,2],[0,1611,123,46,48,1,2],
  [0,1960,46,16,24,0],[0,2077,102,36,59,1,2],
];
for(const side of [-1,1]){
  halls.push([side*190,0,77,24,42,0,1],[side*222,-88,36,37,53,1,2],
    [side*203,315,94,18,29,0],[side*355,0,32,26,41,2],[side*355,2077,32,26,41,2]);
  for(const z of [426,609,790,936,1193,1330,1480,1630]){
    halls.push([side*294,z,52,32,32,0,1]);
  }
  halls.push([side*183,1864,40,28,39,2]);
}

export function palaceCourt(){
  const pine=crown(190,['#24493c','#43684d','#739060']);
  return (p:Pen,t:number,center:number,lens:number,tilt:number,yaw:number,axis:number,shed:number)=>{
    const st=sin(tilt),ct=cos(tilt),sy=sin(yaw),cy=cos(yaw),f=945;
    const distance=f/lens;
    const depth=(x:number,z:number)=>x*sy+(z-center)*cy;
    function point(x:number,z:number,y=0):Point{
      const v=depth(x,z),s=f/Math.max(45,distance+v*ct-y*st);
      return [500+(x*cy-(z-center)*sy)*s,276+44*ease(.8,1.52,lens)-(st*v+y*ct)*s];
    }
    function face(col:string,coords:Place[],edge?:string,width=1){
      p.beginPath();
      for(const [x,z,y] of coords){const q=point(x,z,y);p.lineTo(q[0],q[1]);}
      p.closePath();p.fillStyle=col;p.fill();
      if(edge){p.strokeStyle=edge;p.lineWidth=width;p.stroke();}
    }
    function line(a:Place,b:Place,col:string,w:number){
      const x=point(...a),y=point(...b);
      p.beginPath();p.moveTo(...x);p.lineTo(...y);p.strokeStyle=col;p.lineWidth=w;p.stroke();
    }
    function slab(x:number,z:number,w:number,h:number,y:number,col:string){
      face(col,[[x-w,z-h,y],[x+w,z-h,y],[x+w,z+h,y],[x-w,z+h,y]]);
    }
    function wall(x:number,z:number,w:number,h:number,y:number,base:number,c:string,b:string){
      const front=z-(cy>0?h:-h),side=x-(sy>0?w:-w);
      face(c,[[x-w,front,base],[x+w,front,base],[x+w,front,y],[x-w,front,y]]);
      face(b,[[side,z-h,base],[side,z+h,base],[side,z+h,y],[side,z-h,y]]);
    }
    function roof(x:number,z:number,w:number,h:number,y:number,height:number,cone:boolean,rich:boolean){
      const rise=Math.min(12,w*.142),half=cone?0:w*.58;
      const ends:Place[]=[[-w,-h,rise],[0,-h,0],[w,-h,rise],[w,h,rise],[0,h,0],[-w,h,rise]];
      const eaves=ends.map(([a,b,c]):Place=>[x+a,z+b,y+c]);
      const u:Place=[x-half,z,y+height],v:Place=[x+half,z,y+height];
      const left=sy>0;
      const side=(l:boolean)=>{
        const a=l?0:2,b=l?5:3;
        face(l?'#ba702b':'#b16b2b',[eaves[a],eaves[b],l?u:v],'#82441f');
        line(eaves[a],eaves[b],'#633323',2);
      };
      const front=(north:boolean)=>{
        const [a,b,c]=north?[5,4,3]:[0,1,2];
        const lit=north?'#d18a39':'#eaa743';
        face(lit,[eaves[a],eaves[b],eaves[c],v,u],'#884426');
        line(eaves[a],eaves[b],'#6c382a',2);line(eaves[b],eaves[c],'#6c382a',2);
        line(eaves[a],u,'#ffe5a0',1.96);line(eaves[c],v,'#ffe5a0',1.96);
        if(rich){
          const step=cone?1/10:1/18;
          for(let j=step;j<1;j+=step){
            const dx=2*j-1;
            line([x+dx*half,z,y+height],[x+dx*w,z+(north?h:-h),y+rise*abs(dx)],'#ffe6a66a',1.62);
          }
        }
      };
      side(!left);front(cy>=0);side(left);front(cy<0);
      line(u,v,'#ffdd7c',3.2);
      if(cone){
        const [qx,qy]=point(...u);
        const scale=Math.min(2.4,f/(distance+ct*depth(x,z)));
        dot(p,qx,qy-3*scale,5.3*scale,6.5*scale,'#9f6827');
        dot(p,qx-1,qy-5*scale,3.9*scale,4.6*scale,'#ffdb75');
      }
    }
    p.fillStyle=wash(p,0,453,'#97c4da','#c2dbe1','#e3d2ae','#dac69e');p.fillRect(0,0,1000,453);
    // 宫墙和御道固定，所有建筑随观察方向重新排序。
    slab(0,992,454,1456,0,'#d3b994');
    slab(0,1018,29,1330,1,'#eee0bc');
    for(const s of [-1,1]){
      slab(363*s,1037,11,1038,0,'#9d4436');
      slab(384*s,1037,9,1038,1,'#805142');
    }
    for(const z of [0,315,1119,1960,2077])slab(0,z,361,12,1,'#ac4938');
    // 内金水河向午门一侧弯出，桥从东到西一共五座。
    const water=(x:number)=>189-27*cos(x*.011);
    const banks:Place[]=[];
    for(let j=-360;j<=360;j+=24)banks.push([j,water(j)-23,2]);
    for(let j=360;j>=-360;j-=24)banks.push([j,water(j)+23,2]);
    face('#61a9ad',banks,'#f1e9cc',5);
    for(let j=0;j<36;j++){
      const x=seed(j+4)*648-324+4*sin(t+j),z=water(x)+seed(j+31)*27-14;
      line([x,z,3],[x+12,z,3],'#cfe4d4a8',1.8);
    }
    for(let j=-2;j<=2;j++){
      const x=j*90,z=water(x),w=j?16:21;
      slab(x,z,w,36,4,'#fff3cc');
      for(const s of [-1,1]){
        line([x+w*s,z-37,3],[x+w*s,z+37,3],'#887e6d',2);
        line([x+w*s,z-37,7],[x+w*s,z,16],'#fff9e7',4);
        line([x+w*s,z,16],[x+w*s,z+37,7],'#fff9e7',4);
      }
    }
    if(axis>0){
      p.save();p.globalAlpha=axis;
      line([0,-198,2],[0,2210,2],'#fff8ae',7);line([0,-198,2],[0,2210,2],'#ac4827',2);p.restore();
    }
    const items:{depth:number;draw:()=>void}[]=[];
    for(const h of halls){
      const [x,z,w,l,height,type,steps=0]=h;
      const v=depth(x,z),s=f/(distance+ct*v),[px,py]=point(x,z);
      if(s<=0||px< -1.9*w*s||px>1000+1.9*w*s||py< -1.6*l*s||py>460+(height+1.6*l+104)*s)continue;
      items.push({depth:v,draw:()=>{
        const rich=x===0&&s>.48,level=steps*8;
        const frame=z===315&&!x&&shed>.08;
        slab(x+w*.1,z-l*.22,w*1.23,l*1.43,1,'#61342145');
        for(let n=0;n<steps;n++){
          const ww=w+12+9*(steps-n),hh=l+8+11*(steps-n);
          wall(x,z,ww,hh,8*(n+1),8*n,'#c6b492','#a49177');
          slab(x,z,ww,hh,8*(n+1),'#fff5d9');
          if(rich){
            const dz=cy>0?-1:1;
            for(const side of [-1,1]){
              const a=x+side*31,b=x+side*ww;
              line([a,z+hh*dz,8*n+13],[b,z+hh*dz,8*n+13],'#faf3da',3);
              for(let m=0;m<=9;m++){
                const bx=a+(b-a)*m/9;
                line([bx,z+hh*dz,8*n+8],[bx,z+hh*dz,8*n+16],'#fff9e5',1.94);
              }
            }
          }
        }
        const y=level+height;
        wall(x,z,w,l,y,level,frame?'#c47645':'#b33527','#78271f');
        const dz=cy>0?-1:1,front=z+dz*l;
        if(rich){
          const count=type===2?5:w>136?11:9;
          for(let j=0;j<count;j++){
            const cx=x-w+(j+.5)*2*w/count;
            const r=w/count*.69;
            const gate=[0,315,1120,2077].includes(z)&&Math.abs(j-(count-1)/2)<1.51;
            wall(cx,front+dz,r,1,y-12,level+(gate?1:6),gate?'#392f31':'#633027','#8d3b2c');
            if(!gate){
              line([cx,front+2*dz,level+7],[cx,front+2*dz,y-12],'#ddb369',2);
              line([cx-r,front+2*dz,y-22],[cx+r,front+2*dz,y-22],'#dfae66',1.4);
            }
          }
          line([x-w,front,y-7],[x+w,front,y-7],'#386163',9*s);
          line([x-w,front,y-11],[x+w,front,y-11],'#c5994f',1.9*s);
          if(s>1.22){
            for(let j=0;j<count*2;j++){
              const dx=x-w+(2*j+1)*w/(count*2);
              const [ax,ay]=point(dx,front+1.2*dz,y-6);
              dot(p,ax,ay,3.2*s,2.1*s,'#edc56b');
            }
            if(z===570){
              for(let j=0;j<count;j++)for(let k=0;k<5;k++){
                const cx=x-w+(j+.5)*2*w/count;
                const h=level+14+8*k;
                line([cx-8,front+2*dz,h],[cx+8,front+2*dz,h],'#c4934c',1.4);
              }
            }
          }
        }
        if(frame){
          p.save();p.globalAlpha=Math.min(1,4*shed*(1-shed)+.31);
          for(let j=0;j<=10;j++){
            const xx=x-w+j*w/5;
            line([xx,front+dz*5,level],[xx,front+dz*5,y+29],'#ffda94',3);
            line([xx,front+dz*5,y-26],[xx+w/5,front+dz*5,y+5],'#a07639',2);
          }
          p.restore();
        }
        if(type===1){
          roof(x,z,1.16*w,1.28*l,y,23,false,rich);
          wall(x,z,w*.92,l*.88,y+29,y+11,'#275966','#4d3032');
        }
        const h=type===2?54:Math.min(51,14+w*.23);
        roof(x,z,w*(type===1?1.024:1.12),l*1.13,type===1?y+28:y,h,type===2,rich);
      }});
    }
    for(let j=0;j<82;j++){
      const garden=j<46,x=(j%2?-1:1)*(garden?42+271*seed(j+3):196+126*seed(j+95));
      const z=garden?1710+201*seed(761+j):60+1807*seed(5*j+38);
      const v=depth(x,z),s=f/(distance+ct*v),[tx,ty]=point(x,z,5);
      const r=s*(garden?36+seed(j+19)*38:37);
      if(s<0||tx< -r||tx>1000+r||ty<0||ty>447+1.6*r)continue;
      items.push({depth:v,draw:()=>{
        dot(p,tx,ty,r*.59,r*.26,'#42332242');
        p.drawImage(pine,tx-r*.77,ty-r*1.37,r*1.54,r*1.49);
      }});
    }
    items.sort((a,b)=>b.depth-a.depth);
    const arch=ease(.83,1.34,lens)*(1-ease(.882,1.23,tilt));
    const clip=340-222*arch;
    for(const item of items){
      // 越过门楼时，眼前经过的屋檐逐渐从下缘退出。
      const opacity=ease(-clip-16,-clip+16,item.depth);
      if(opacity<=0) continue;
      p.globalAlpha=opacity;item.draw();
    }
    p.globalAlpha=1;
  };
}
