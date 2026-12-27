/**
 * 《燕子》保留原书的村庄、柳条和湖水。大燕子的两翼从肩部转动，只有下翼触到水面才展开一圈水纹。
 * 卷过页首以后，湖面和电线接到正文下方。续页只占题目以前的空白。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, mix, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'swallows'}>['art'];
const { sin, cos, PI } = Math;

function flying(ink: HTMLImageElement) {
  const part=(outline:string)=>liftPaper(cut(ink,411,699,170,173,outline),132,209);
  const far=part('M90 83L102 64L105 28L108 10L115 13Q125 43 128 68L115 86Z');
  const near=part('M92 89L115 90L115 117L78 163H73L88 116Z');
  const body=part('M16 76L60 77L31 55L37 55Q80 81 97 79L119 80L135 74L149 85L128 97L115 108L91 99L72 87Z');
  return (c:Pen,t:number,size:number,glide:number) => {
    const beat=t*16, fold=(1-glide)*(.5+.5*cos(beat));
    c.save();c.scale(size,size);
    c.save(); c.rotate(-.36*fold);c.scale(1,1-.79*fold);c.drawImage(far,-104,-86);c.restore();
    c.drawImage(body,-104,-86);
    c.rotate(.44*fold);c.scale(1,1-.72*fold);c.drawImage(near,-104,-86);
    c.restore();
  };
}

function perch(c:Pen,x:number,y:number,s:number) {
  c.save();c.translate(x,y);c.scale(s,s);
  shape(c,'M-8 -7L-27 -21L-20 -21L-33 -32L-7 -16Q-3 -29 9 -21L14 -16L21 -13L13 -12Q11 0 -1 -3Z','#213343');
  stroke(c,'M-1 -4V1M4 -5V1','#112739',1.8);c.restore();
}

function wires(c:Pen,t:number,u:number) {
  const left=85-108*u, width=815+168*u;
  for(const x of [left,left+width]){
    stroke(c,`M${x} 257v-186m-24 12h48`,'#5a6763',5);
  }
  for(let k=0;k<2;k++){
    const at=(f:number)=>82+k*46+111*f*(1-f)+sin(t+3*f)*.94;
    const strand=new Path2D();
    for(let i=0;i<=60;i++)strand.lineTo(left+width*i/60,at(i/60));
    stroke(c,strand,'#536864',1.74);
    for(const f of k?[.26,.33,.364,.74,.78]:[.17,.206,.61,.659,.81]){
      perch(c,left+width*f,at(f),.64-.29*u);
    }
  }
}

export function createSwallowsPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, a:Art, page:number, bottom:number) {
  const c=brush(canvas), paper=grain(c), bird=flying(ink);
  const village=liftPaper(cut(ink,0,100,684,161),175,250);
  const ripple=liftPaper(cut(ink,0,722,380,153),120,241);
  const flock=liftPaper(cut(ink,739,31,414,120),168,229);
  const leaves=liftPaper(cut(ink,1176,0,258,294),162,227);
  const sky=wash(c,0,312,'#d9f1fa','#f6fcfd','#fff');
  const lake=wash(c,157,295,'#e8f6f0','#b2dcd4','#f6fcfa');
  function view(t:number,d:number,under:boolean) {
    const header=!page && !under;
    const slide=ease(0,a.lake,d), low=ease(a.field,a.lake,d), rest=ease(a.wire-.105,a.wire+.025,d);
    const away=ease(a.wire,1,d);
    c.save();c.beginPath();c.rect(0,0,1000,298);c.clip();
    c.fillStyle=sky;c.fillRect(0,0,1000,307);
    if(under) c.translate(0,28*(1-low)-33*low*(1-rest));
    c.save();c.globalAlpha=under?rest:.86;
    c.drawImage(village,-245*slide,68+30*rest,1175,171);c.restore();
    c.save();c.globalAlpha=1-low;
    for(let j=0;j<4;j++){
      const x=j*328-395*slide;
      shape(c,`M${x} 210l120 -17l267 41l-116 27Z`,['#a6ce80a1','#dae393bf','#84b982a8','#daeeb6'][j]);
    }
    for(let j=0;j<46;j++){
      const x=(seed(j)*1440-270*slide+1280)%1280-40;
      const y=245+20*sin(.017*x)+11*seed(9+j);
      leaf(c,x,y,17,4,-1.5+.82*sin(.86*j+t),'#6da36f93');
      for(let k=0;k<5;k++)dot(c,x+4*sin(1.257*k),y-16+4*cos(1.257*k),3.6,3.5,['#fffdf1','#ec8796','#f9c84e'][j%3]);
    }
    c.restore();
    c.save(); c.globalAlpha=low;
    c.fillStyle=lake;c.fillRect(0,197,1000,120);
    c.drawImage(ripple,-92-slide*125,181,676,134);
    for(let j=0;j<118;j++) {
      const x=(seed(j)*1140+28*sin(j+t)+19*t)%1110-51;
      dot(c,x,204+86*seed(j+80),4+21*seed(j+45),.5+seed(j+2),j%3?'#ffffffad':'#68ad9f63');
    }
    c.restore();
    const travel=ease(a.lake-.066,a.wire,d),touch=ease(a.lake,a.skim,d)*(1-ease(a.skim,a.skim+.096,d));
    if(!under && rest<1) {
      c.save();c.globalAlpha=(1-rest)*(.83-.3*low);
      c.drawImage(flock,24+79*slide,42+12*sin(.91*t),232,68);c.restore();
    }
    if(rest>0 && !header) {
      c.save();c.globalAlpha=rest;wires(c,t,away);c.restore();
    }
    if(!header){
      // 斜飞只用一次俯冲。湖面上滑翔的翼尖与倒影在同一点接触。
      const pass=ease(.01,a.lake,d), size=1.12-.22*low;
      const x=mix(153+729*pass,360+740*travel,ease(a.lake-.062,a.lake,d));
      const y=mix(136-52*sin(PI*pass),114+36*touch,low);
      c.save(); c.globalAlpha=(1-rest)*(1-.92*ease(a.lake-.073,a.lake-.026,d)*(1-ease(a.lake-.025,a.lake+.002,d)));
      c.translate(x,y+2*sin(2*t)*(1-touch));c.rotate((1-low)*(-.49+.68*pass));
      bird(c,t,size,.22+.78*touch);
      c.restore();
      if(low>.5 && rest<1){
        c.save();c.globalAlpha=.15*low*(1-rest);c.translate(x,431-y);c.scale(1,-.52);bird(c,t,size,.22+.78*touch);c.restore();
        const contactX=360+740*ease(a.lake-.066,a.wire,a.skim)-26;
        const expand=ease(a.skim-.003,a.wire-.052,d)**.63;
        if(expand>0) for(let j=0;j<3;j++){
          const s=Math.max(0,expand-.1*j);
          if(!s)continue;
          c.save(); c.globalAlpha=(1-s)*.83;
          c.beginPath();c.ellipse(contactX,216,5+160*s,2+29*s,0,0,2*PI);
          c.strokeStyle='#549e96';c.lineWidth=2.3;c.stroke();c.translate(0,2);
          c.beginPath();c.ellipse(contactX,219,6+158*s,2+29*s,0,0,2*PI);
          c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.restore();
        }
      }
    }
    const dx=(header?63:184)*(1-slide)+57*rest+(under?98:0);
    c.drawImage(leaves,704+dx,-86+4*sin(t),334,340);
    for(let j=0;j<5;j++)willow(c,787+j*54+dx,-34,119+111*seed(97+j),-48+10*sin(t+j*.53),.6,t*.86+j);
    c.fillStyle=wash(c,241,298,'#fff0','#fff');c.fillRect(0,241,1000,104);c.restore();
  }
  return (time:number,t:number,d:number,manual:boolean)=>{
    c.fillStyle='#fff'; c.fillRect(0,0,1000,1414);
    view(t,d,false);
    if(!page){
      c.save();c.translate(0,bottom-294);
      view(t,d,true);
      c.fillStyle=wash(c,-14,73,'#fff','#ffffff00');c.fillRect(0,-14,1000,87);
      c.restore();
    }
    if(!manual && time>6 && time<9) {
      c.save();c.globalAlpha=.42*sin((time-6)*PI/3);
      for(let j=0;j<90;j++){
        const y=(seed(j)*322+138*t)%290, x=(seed(j+4)*1110+1124-47*t%1124)%1110;
        stroke(c,`M${x} ${y}l-5 11`,'#769caca0',1.3);
      }c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,page?523:1414);
  };
}
