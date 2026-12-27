/**
 * 《书湖阴先生壁》跟读配图。花畦的行距随近远变化，门轴固定在门柱上。
 * 门扇沿垂直轴转开，透过缝隙看见的就是原画中两座青山。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { ripples, distantBird } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'fieldgate'}>['art'];
const { sin, cos, PI } = Math;

function flowerBeds(){
  const p=layer(810,237);
  for(let k=0;k<6;k++){
    const x=238+k*56;
    const dx=161*(k-2.74);
    const g=wash(p,11,235,'#b2b580','#967558','#503f32');
    shape(p,'M'+x+' 11l45 0L'+(x+dx+135)+' 228H'+(x+dx)+'Z',g);
    for(let j=0;j<69;j++){
      const u=j/70,r=4+8*u,b=30+187*u;
      const h=x+u*dx+(36+56*u)*seed(j+104*k);
      for(let n=0;n<3;n++)leaf(p,h,b,2.8*r,1.6*r,4.54+1.15*sin(13*j+n*21),n%2?'#64945e':'#97ac6a');
      const t=seed(6+j+43*k);
      if(t<.24)continue;
      for(let n=0;n<5;n++){
        const a=n*PI*.4;
        dot(p,h+r*.58*cos(a),b-r*2.3+r*.58*sin(a),r*.56,r*.68,t>.68?'#fff2ce':k%2?'#e4afa3':'#bf5c5e',a);
      }
      dot(p,h,b-r*2.3,r*.4,r*.4,'#c89238');
    }
  }
  return p.canvas;
}

function door(p:Pen,side:number,open:number){
  p.save();p.scale(side,1);p.translate(216,0);
  const wood=wash(p,-144,133,'#816349','#bb8c5b','#856343','#654734');
  p.fillStyle='#b4996e';p.fillRect(10,-86,592,193);
  for(let j=0;j<21;j++){
    const x=19+27*j;
    const y=-89+4*sin(j);
    stroke(p,'M'+x+' '+y+'v187',j%2?'#d9b788':'#7c5e43',1.4);
    stroke(p,'M'+(x+2)+' '+y+'v149','#fbe2b76b');
  }
  for(let j=0;j<6;j++){
    const x=30+63*j;
    stroke(p,'M'+x+' -92l12 210','#865538',7);
    leaf(p,x+31,87,124,39,-1.1,'#729260');
    leaf(p,x+53,86,94,29,-2,'#456b4e');
  }
  shape(p,'M-8 -142H27V132H-8Z',wood,'#634834',3);
  shape(p,'M-17 -141L8 -163L43 -139L41 -134H-17Z','#475050');
  // 外缘到眼睛的距离小一些；依射影画门板和斜撑。
  const ang=open*PI*.494;
  function pt(u:number,y:number){
    const z=1/(1-.28*u*sin(ang));
    return [((216-216*u*cos(ang))*z-216),y*z] as const;
  }
  function plank(x:number,y:number,w:number,h:number,col:CanvasGradient|string){
    const [a,b]=pt(x,y),[f,g]=pt(x+w,y),[m,n]=pt(x+w,y+h),[s,v]=pt(x,y+h);
    p.beginPath();p.moveTo(a,b);p.lineTo(f,g);p.lineTo(m,n);p.lineTo(s,v);p.closePath();
    p.fillStyle=col;p.fill();p.strokeStyle='#594133';p.lineWidth=1.5;p.stroke();
  }
  const [edge,ey]=pt(1,-123);
  plank(0,-123,1,240,wood);
  for(let j=0;j<6;j++){
    const x=j/6+.004;
    plank(x,-121,.159,238,j%2?'#8e6145a0':'#c593627d');
    const [f,y]=pt(x+.029,-114),[a,b]=pt(x+.017,109);
    stroke(p,'M'+f+' '+y+'Q'+(a+4)+' 11 '+a+' '+b,'#edd2a450',2);
  }
  for(const y of [-96,80]){
    plank(.015,y,.97,15,'#8c6447');
    for(const x of [.06,.91]){
      const [a,b]=pt(x,y+7);dot(p,a,b,3,3,'#514940');
    }
  }
  stroke(p,'M'+edge+' '+ey+'v'+(-ey*1.94),'#3f372c',4);
  if(open<.7){
    const [x,y]=pt(.87,0);dot(p,x,y,9,12,'#614e3f');
    dot(p,x,y-8,4,4,'#b69864');
    p.beginPath();p.ellipse(x,y+7,7,10,0,0,PI*2);p.lineWidth=3;p.strokeStyle='#c6aa74';p.stroke();
  }
  p.restore();
}
export function createFieldgatePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c),beds=flowerBeds();
  const hills=liftPaper(cut(ink,193,3,405,158),200,253);
  const home=liftPaper(cut(ink,326,163,272,248),197,247);
  const terrace=liftPaper(cut(ink,2,261,330,169),218,250);
  function dissolve(image:HTMLCanvasElement){
    const a=softEdge(image.width,image.height,[[0,0],[.17,1],[.8,1],[1,0]],[[0,0],[.13,1],[.89,1],[1,0]]);
    a.pen.drawImage(image,0,0);return a.finish();
  }
  const house=dissolve(home),field=dissolve(terrace),flowers=dissolve(beds);
  const edge=softEdge(1000,569,[[0,0],[.27,.16],[.46,.46],[.62,1],[.941,1],[1,0]]);
  edge.reserve(484,286,257,87,.105,.72);edge.reserve(765,88,249,170,.28);
  return (_read:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const toHedge=ease(0,a.hedge,d),roof=ease(a.hedge,a.roof,d);
    const row=ease(a.roof,a.row,d),full=ease(a.row,a.bloom,d);
    const water=ease(a.bloom,a.bank,d),reach=ease(a.bank,a.bend,d),meet=ease(a.bend,a.latch,d);
    const turn=ease(a.latch,a.open+.032,d),peaks=ease(a.open,a.peaks,d),step=ease(a.peaks,a.near,d);
    const view=.11*toHedge+.15*roof+.21*row+.24*full+.19*reach+.1*step;
    c.save();c.globalAlpha=.19+.07*foot;
    c.drawImage(hills,268-172*view,11,870,314);c.restore();
    const p=edge.pen;
    p.fillStyle=wash(p,0,569,'#e7f2ec','#d0e8e8','#faf8eb','#ebdfb9');p.fillRect(0,0,1000,569);
    p.drawImage(hills,82-54*view,198+106*water,789+50*step,155+12*step);
    p.save();p.globalAlpha=.71-.57*reach;
    p.drawImage(field,-143-69*view,291,832,288);p.restore();
    p.save();p.translate(449+185*full,465);
    p.scale(1+.32*water,1);p.translate(-196-53*water,0);
    shape(p,'M-660 -10Q-7 -87 478 -34L895 -31V136H-669Z',wash(p,-54,114,'#a9bf87','#699d73'));
    for(let j=0;j<281;j++){
      const x=seed(2*j+5)*1024-315, y=-25+119*seed(3*j+6);
      dot(p,x,y,16+51*seed(j+31),seed(j)*3+.4,j%2?'#fff1bb52':'#35563138',.02*sin(j));
    }
    for(let j=0;j<9;j++)stroke(p,'M'+(-212+78*j)+' -33l'+(-107+28*j)+' 131','#f1e9b7ba',3);
    const channel=new Path2D('M-90 -30C49 -45 421 -41 465 -22Q521 -2 457 12Q410 24 156 26Q-55 35 -107 124H-206C-106 5 80 15 307 10Q533 -1 435 -20Q318 -42 -90 -30');
    shape(p,channel,
      wash(p,-51,104,'#b1d4d2','#e0f5f1','#80baca'),'#607f69',2);
    p.save();p.clip(channel);ripples(p,t,541,-46,105,61);p.restore();p.restore();
    const scale=.87+roof*.3-.23*row;
    p.save();p.translate(600-133*toHedge+69*roof+287*row+231*water+85*reach,543);
    p.scale(scale,scale);p.drawImage(house,-242,-361,514,413);p.restore();
    const bx=-508+128*row+258*full-562*water-315*reach;
    p.drawImage(flowers,bx,396+82*(1-row)+35*water,868,189);
    if(peaks>0)distantBird(p,557-74*peaks+8*sin(.63*t),367+6*cos(t*.74),.59,t,'#546971');
    if(reach>0){
      p.save();
      p.translate(1875-1052*reach-323*meet,423+18*step);
      const s=.79+.28*meet+.15*peaks+.47*step;
      p.scale(s,s*.91);door(p,-1,turn);door(p,1,turn);p.restore();
    }
    c.drawImage(edge.finish(),0,291);
    c.fillStyle=paper;c.fillRect(0,0,1000,861);
  };
}
