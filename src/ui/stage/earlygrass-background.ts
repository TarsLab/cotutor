/**
 * 《早春呈水部张十八员外》。向同一块地面走近再低头。石子和草根有固定的地面坐标，
 * 行距、泥地和每株草所占的视角由投影决定，近看仍有草，不给草色做淡出。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, ring, seed, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'earlygrass'}>['art'];
const {sin,cos,exp} = Math;

// 每簇芽只画一次。远景数百株的细笔交叠时也保留米粒大小的浅色反光。
function shoot(i:number) {
  const p=layer(96,108), b=seed(i+15);
  p.translate(48,104);
  p.scale(i%2 ? -1 : 1,1);
  const blue=['#44794b','#468343','#54863d','#678540'][i%4];
  dot(p,0,0,36,3,'#69452e4d');
  if(i%3)leaf(p,0,0,41+39*b,7+6*b,-1.81-b*.53,'#538342');
  else leaf(p,0,0,78,7,-1.86,'#739458');
  leaf(p,0,0,94,7+5*b,-1.67+.35*b,blue);
  if(i%4)leaf(p,1,0,73-b*31,7+b*6,-1.4+.53*b,'#8fa43c');
  stroke(p,'M0 0Q-2 -27 '+(32*b-9)+' -92','#daeb98',1.15);
  if(i%3)dot(p,14*b-4,-51,2.2,3.4,'#e0f9ee');
  if(i%4===1)dot(p,14,-27,1.8,2.2,'#fafdec');
  return p.canvas;
}

function field() {
  const blades=Array.from({length:17},(_,i)=>shoot(i));
  const rows=Array.from({length:56},(_,j)=>Array.from({length:98},(_,i)=>{
    const id=(100*j+i)*71.173;
    const x=(i-49.27+seed(id)*1.43)*14, z=154-(j+1.29*seed(id+7))*5.5;
    const b=seed(id+17);
    return {x,z,b,green:seed(id+81)>.245+.16*sin(z*.12+x*.04) && (Math.abs(x)>5 || Math.abs(z)>6)};
  }));
  rows[28][49]={x:0,z:0,b:.72,green:true};
  return (p:Pen,walk:number,lean:number,t:number)=>{
    const pitch=.086+.041*walk+.736*lean*lean, cs=cos(pitch), sn=sin(pitch);
    const distance=833*exp(-.56*walk-2.92*lean*(.62+.38*lean)), focus=656;
    const ground=(z:number)=>247-focus*z*sn/Math.max(1,distance+z*cs);
    const rear=ground(155),street=ground(-152);
    function terrain() {
      p.save();
      p.beginPath();p.moveTo(0,rear+1);
      p.bezierCurveTo(239,rear-11,517,rear+8,995,rear-4);p.lineTo(1000,rear-4);
      p.lineTo(1000,395);p.lineTo(0,395);p.clip();
      p.fillStyle=wash(p,Math.max(rear,-600),387,'#9ab586','#c9c391','#ceba98','#bfa786');
      p.fillRect(0,rear-13,1000,413-rear);p.restore();
      for(const row of rows) {
        for(const {x,z,b,green} of row) {
          const depth=distance+z*cs;
          if(depth<3)continue;
          const k=focus/depth, X=500+k*x,Y=247-k*z*sn;
          if(Y<0||Y>390+9*k||X < -10*k||X>1000+10*k)continue;
          dot(p,X-3*k,Y+.31*k,(b*1.1+.8)*k,(.12+.19*b)*k,b>.63?'#66442448':'#fdf4d96c',.09-b*.16);
          if(k>1.8 && b<.52){
            dot(p,X+4*k,Y-1.2*k,(.53+b)*k,.36*k,'#82664690',-.16);
            dot(p,X+3.81*k,Y-1.42*k,(.34+b)*k,.18*k,'#ebede593',-.16);
          }
          if(k>4){
            for(let i=0;i<11;i++){
              const c=seed(b*254+i);
              dot(p,X+k*(c-.5)*11,Y+k*(seed(i*13+b)-.5)*3,.34*k*(1+c),.078*k,b<.5?'#fff7e149':'#68402d3d',-.17+c*.25);
            }
          }
          if(!green)continue;
          const h=k*cs*(5.38+b*4.56);
          const sw=8.9*k;
          p.drawImage(blades[Math.floor(16.99*b)],X-sw/2,Y-.96*h,sw,h);
        }
      }
      if(street<390) {
        p.fillStyle=wash(p,street,384,'#9eaa98','#b0b9ad','#78938f');
        p.fillRect(0,street,1000,391-street);
        for(let i=0;i<4;i++){
          const y=street+i*(11+3.8*i);
          stroke(p,'M0 '+y+'h1000','#4d605ccf',1.8);
          stroke(p,'M0 '+(y+2)+'h1000','#e5e8d7',1);
          for(let x=-63+(i%2)*75;x<1060;x+=154)stroke(p,'M'+x+' '+y+'l'+((x-500)*.07)+' '+(14.8+i*7.6),'#516664bf',1.3);
        }
        for(let j=0;j<22;j++)ring(p,seed(j+31)*1000,street+8+seed(j+37)*76,18+seed(j)*20,3.6,t*.88+seed(j+5),'#f3ffff');
      }
    }
    return {rear,terrain};
  };
}

function shower(p:Pen,t:number,n:number,offset:number) {
  p.beginPath();
  for(let i=0;i<n;i++) {
    const x=seed(i+119)*1070-48, y=(seed(i+512)*570+t*(132+104*seed(i+17)))%570-24+offset;
    p.moveTo(x,y);p.lineTo(x-3.6,y+14+seed(i)*10);
  }
  p.lineWidth=1.15;p.strokeStyle='#678e995b';p.stroke();
}

export function createEarlygrassPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas),p=layer(1000,390),paint=field();
  const hill=layer(742,352);
  hill.drawImage(ink,0,0);hill.globalCompositeOperation='destination-in';
  hill.fillStyle=wash(hill,276,352,'#000','#0000');hill.fillRect(0,0,742,352);
  const roof=liftPaper(cut(ink,0,0,742,429,'M0 368L98 326L142 295L206 311L213 262L253 219L293 248L337 252L395 269L499 287L648 276L729 211L742 216V429H0Z'));
  const sky=softEdge(1000,563,[[0,.9],[.21,.69],[.65,.78],[.96,1],[1,0]]);
  sky.reserve(424,277,422,378,.135,.47);sky.reserve(793,277,273,412,.12,.6);
  const foot=softEdge(1000,355,[[0,0],[.21,.95],[.54,1],[1,1]]);
  const paper=grain(p);
  const lintel=liftPaper(cut(ink,259,388,308,41,'M0 41L26 18L67 34L96 9L196 1L267 30L308 41Z'));
  const small=softEdge(1000,457,[[0,0],[.23,.97],[1,1]]);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,short=0)=>{
    const walk=ease(0,a.bend,d), lean=.31*ease(a.green,a.bend,d)+.69*ease(a.bend,a.blade,d);
    const under=1-ease(0,a.eaves,d), wet=ease(a.eaves,a.drizzle,d);
    p.fillStyle='#f6faf6';p.fillRect(0,0,1000,390);
    const {rear:y,terrain}=paint(p,walk,lean,t);
    if(y>0) {
      const shift=-12-43*walk, k=1.03+walk*.083;
      p.drawImage(hill.canvas,shift*.35, y-468,1047+walk*17,493);
      p.drawImage(roof,shift-19*walk,y-550*k,1080*k,624*k);
    }
    terrain();
    p.save();p.globalAlpha=.54+wet*.46;shower(p,t,134,0);p.restore();
    p.fillStyle=paper;p.fillRect(0,0,1000,390);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1415);
    c.drawImage(ink,-3,829,1016,588);
    const s=sky.pen;
    s.clearRect(0,0,1000,563);s.fillStyle=wash(s,0,553,'#bddbd9','#f6faf0','#fcfdf7');
    s.fillRect(0,0,1000,563);
    if(short>0) {
      s.save();s.globalAlpha=short;
      small.pen.clearRect(0,0,1000,457);
      small.pen.drawImage(p.canvas,-426,0,1196,457);
      small.pen.drawImage(p.canvas,770,0,1196,457);
      s.drawImage(small.finish(),0,111);s.restore();
    }
    s.save();s.globalAlpha=.55+wet*.45;
    shower(s,t,168,-17);
    for(let j=0;j<9;j++)willow(s,42+17*j-97*walk,-2,103+116*seed(j+1),-.19,.78,t*.68+j);
    s.restore();
    s.save();s.scale(-1,-1);s.drawImage(lintel,-426+165*walk,-21-under*36,530,73);s.restore();
    c.drawImage(sky.finish(),0,0);
    const f=foot.pen;f.clearRect(0,0,1000,355);
    if(short>0)f.drawImage(ink,-3-7*walk,-230,1016+14*walk,588);
    f.save();f.globalAlpha=1-short;f.drawImage(p.canvas,0,-34);f.restore();
    c.drawImage(foot.finish(),0,1059);
  };
}
