/**
 * 《丁香结》的原页花枝和窗外两行树，供朗读底画与手动观察共用。
 * 四枚裂片和圆花蕾长在同一枝上，回拖只改观察位置，雨水沿枝向下。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'lilac'}>['art'];
const { sin, cos, PI } = Math;

function blossom(p:Pen,x:number,y:number,size:number,angle:number,pale:boolean) {
  p.save();p.translate(x,y);p.rotate(angle);p.scale(size,size);
  for(let j=0;j<4;j++){
    p.rotate(PI/2);
    shape(p,'M-1 3Q-17 -9 -12 -23Q-7 -35 1 -32Q10 -32 13 -21Q16 -10 -1 3',
      wash(p,-32,1,pale?'#fffefd':'#eee6fb',pale?'#faf9ff':'#d1c8e4','#afa0cf'),'#8174a8a8',1.15);
    stroke(p,'M0 0Q-4 -8 -7 -12 M0 0Q2 -8 6 -14','#7d69a254',1);
  }
  dot(p,0,0,4,4,'#c5a963');dot(p,-1,-1,2,2,'#fff7ac');p.restore();
}

function flowerTree(v:number) {
  const p=layer(242,225);
  stroke(p,'M104 228Q104 157 126 63M115 124L45 67M112 153L171 83','#635346',13);
  stroke(p,'M106 228Q113 157 126 63M119 124L45 67','#b4946f',4);
  for(let j=0;j<70;j++){
    const k=731*v+j*11;
    const x=120+96*cos(k)*seed(k+1),y=95+56*sin(k)*seed(k+2);
    dot(p,x,y,13+12*seed(k+5),17,seed(k+6)>.42?'#819e70':'#567d62',k);
  }
  for(let j=0;j<49;j++){
    const k=74*v+j*10;
    const x=29+179*seed(k+2),y=26+83*seed(k+1)+Math.abs(x-126)*.29;
    for(let z=0;z<13;z++)blossom(p,x+(21-z)*.55*cos(z*4),y+z*1.92,.154+seed(k+z)*.084,k+z,!v||z>8);
  }
  return p.canvas;
}

function closeBranch() {
  const p=layer(640,370);
  stroke(p,'M-8 298 Q199 201 427 174L528 117','#78684a',11);
  stroke(p,'M-8 296 Q211 200 424 172L528 115','#b6bb72',4);
  for(let j=0;j<5;j++){
    const x=51+j*54,y=271-j*18;
    p.save();p.translate(x,y);p.rotate((j%2?-1:1)*1.4-.4);
    shape(p,'M0 0C-46 -34 25 -81 82 -33Q108 -11 130 -4Q106 3 81 22C51 53 -26 54 0 0',
      wash(p,-58,42,'#b7c98f','#8ca677','#5f885a'),'#4e7448',2);
    stroke(p,'M-1 -1Q25 -9 123 -4M16 -4L42 -32M48 -6L72 -28M19 -4L51 25M48 -6L84 16','#e6edb696',2);
    p.restore();
  }
  for(let j=0;j<38;j++){
    const x=226+171*seed(j+21), y=58+157*seed(j+50);
    stroke(p,'M'+(x-71)+' 197L'+x+' '+y,'#718956',3);
    blossom(p,x,y,.5+seed(j+41)*.58,j*2.01,j%3!==1);
  }
  for(let j=0;j<15;j++){
    const k=13*j;
    const x=435+121*seed(k+4),y=87+130*seed(k+5);
    stroke(p,'M405 179Q'+(x-49)+' 164 '+x+' '+y,'#7c8555',3);
    p.save();p.translate(x,y);p.rotate(Math.atan2(y-168,x-393));
    shape(p,'M-10 1L-3 -6L10 -6L2 3L7 9L-7 5Z','#68794b');
    shape(p,'M0 0C7 -29 40 -19 35 1C36 17 6 24 0 0Z',wash(p,-17,16,'#f9d9e5','#d689ad','#ab5378'),'#94476b',1.7);
    stroke(p,'M3 2Q28 5 34 -5M5 -4Q22 -15 28 -10','#ffecf2b5',2);p.restore();
  }
  blossom(p,395,204,1.83,.03,true);blossom(p,318,240,1.23,.66,true);
  return p.canvas;
}

function windowPair() {
  const p=layer(422,277);
  p.fillStyle='#b36c57';p.fillRect(0,0,422,277);
  for(let j=0;j<2;j++){
    const x=13+205*j;p.fillStyle='#834638';p.fillRect(x,9,191,255);
    p.fillStyle=wash(p,10,250,'#69555a','#9f9494','#dfc6a9');
    p.fillRect(x+7,15,175,239);
    for(let n=1;n<4;n++){
      p.fillStyle='#ad5441';p.fillRect(x+n*45,14,8,242);p.fillRect(x+7,n*61,175,8);
      p.fillStyle='#dfa27e';p.fillRect(x+n*45,14,2,242);p.fillRect(x+7,n*61,175,2);
    }
  }
  return p.canvas;
}

export function createLilacPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const orig=liftPaper(cut(ink,0,0,506,393),226,251);
  const branch=closeBranch(),trees=[flowerTree(0),flowerTree(1)],windows=windowPair();
  const art=layer(1000,478),upper=softEdge(1000,478,i?[[0,1],[.82,1],[1,0]]:[[0,1],[.31,1],[.456,0],[1,0]]);
  if(!i)upper.reserve(517,139,256,108,.15);
  const lower=i?null:softEdge(1000,478,[[0,0],[.39,.055],[.585,.225],[.691,1],[.846,.97],[.94,.36],[1,0]]);
  lower?.reserve(341,326,445,42,.16,.68);
  const margin=i?null:softEdge(246,900,[[0,0],[.2,.94],[.78,.88],[1,0]],[[0,1],[.44,.85],[.66,.22],[1,0]]);
  function view(p:Pen,t:number,d:number) {
    const move=ease(0,a.street,d),row=ease(a.street,a.rows,d),wall=ease(a.rows,a.wall,d),yard=ease(a.wall,a.school,d);
    const night=ease(a.school,a.moon,d)*(1-ease(a.moon,a.sill,d));
    const home=ease(a.moon+.019,a.sill,d),pale=ease(a.sill,a.white,d),green=ease(a.white,a.green,d),show=ease(a.green,a.red,d);
    const flower=ease(a.red,a.single,d),cluster=ease(a.single,a.many,d),rain=ease(a.many,a.shower,d);
    const bead=ease(a.shower,a.bead,d),damp=ease(a.bead,a.wet,d),soft=ease(a.wet,a.question,d);
    const stem=ease(a.question,a.stem,d),bud=ease(a.stem,a.bud,d),knot=ease(a.bud,a.knot,d),rest=ease(a.knot,a.after,d);
    const drop=rain*(1-.81*stem-.19*rest),zoom=.9+.23*green+.25*show+.43*flower-.6*cluster;
    p.fillStyle=wash(p,0,473,'#bcd6e5','#eef1dc','#f0dcc3');p.fillRect(0,0,1000,478);
    p.save();p.globalAlpha=night;p.fillStyle=wash(p,0,390,'#354270','#828da8','#bbc0c4');p.fillRect(0,0,1000,478);
    dot(p,693-60*night,93,48,48,'#fef9e6');p.restore();
    const road=409-126*move-103*wall;
    p.save();p.globalAlpha=1-home;
    shape(p,'M-48 72L'+(road-8)+' 270L'+road+' 278L-48 507Z','#cca78a');
    stroke(p,'M-30 81L'+(road-7)+' 269','#697673',11);
    for(const side of [-1,1])for(let j=0;j<6;j++){
      const size=.38+(j+.73*row+1.02*wall+yard)*.182;
      const x=road+side*(63+23*j+10*j*j+row*12*j+wall*24*j+yard*46*j);
      const y=307+j*j*4;
      p.drawImage(trees[yard>.53?(j+1)%2:0],x-121*size+1.9*sin(t+j),y-223*size,242*size,223*size);
    }
    p.restore();
    p.save();p.globalAlpha=home;
    p.fillStyle=wash(p,0,467,'#ead9c4','#ffefd3','#dbc9b9');p.fillRect(0,0,1000,478);
    const ox=711-53*show+70*cluster+211*stem;
    p.save();p.globalAlpha=.16+.84*show;p.translate(ox,210);p.scale(zoom,zoom);
    p.drawImage(windows,-211,-130);
    shape(p,'M-254 -129H246L286 -173H-276Z','#5c615b');
    p.fillStyle='#9d7867';p.fillRect(-240,145,480,16);p.restore();
    for(let j=0;j<3;j++){
      const s=1.33+.37*pale+.17*cos(j*9)-.26*green;
      const x=387+196*j+73*pale-197*green-136*show+32*cluster+41*damp;
      p.drawImage(trees[damp>.25&&j!==1?1:0],x-247+2*sin(t+j),123-46*pale+17*j+38*show,242*s,225*s);
    }
    p.restore();
    const reach=.26*wall+.37*yard+.28*pale-.31*green+.39*flower-.27*cluster+.54*damp+.19*soft;
    const size=.79+reach*.65-.51*home;
    p.save();p.translate(-400+375*wall+44*yard-60*home-177*stem,-88+157*wall-138*yard+176*home+21*flower);
    p.rotate(.021*sin(t*1.51)+.033*damp);p.scale(size,size);p.drawImage(orig,0,0);p.restore();
    const look=flower*(1-cluster)+.54*bead+.46*stem;
    const bx=-720+520*flower-562*cluster+508*bead+164*soft+162*stem+25*bud-139*knot+65*rest;
    const by=117-79*look+56*bead-66*stem+12*rest+3*sin(.89*t);
    const f=1+look*.36+bud*.26+knot*.35-.59*rest;
    if(bx>-697){
      p.save();p.translate(bx,by);p.scale(f,f);p.rotate(.01*sin(t*1.16)-.035*bud);
      p.drawImage(branch,0,0);
      p.globalAlpha=bead*(1-.7*rest);
      for(let j=0;j<9;j++){
        const x=186+337*seed(14*j+2),y=106+106*seed(5*j);
        dot(p,x,y,4,4.9,'#566a8081');dot(p,x,y-.6,3.4,4,'#c5dceabf');dot(p,x-1.4,y-2,1.7,1.5,'#fff');
      }
      p.restore();
    }
    if(drop>0){
      p.save();p.globalAlpha=.66*drop;p.strokeStyle='#f9fdffb5';p.lineWidth=1.45;
      p.beginPath();
      for(let j=0;j<86;j++){
        const x=(1120*seed(13*j)+121*t)%1120-60,y=(589*seed(9*j+3)+619*t)%590-46;
        p.moveTo(x,y);p.lineTo(x+5,y+26);
      }
      p.stroke();p.restore();
    }
  }
  return (_read:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);view(art,t,d);
    const u=upper.pen;u.clearRect(0,0,1000,478);
    if(i)u.drawImage(art.canvas,0,0);
    else u.drawImage(art.canvas,0,35,1000,345,0,-14,1000,245);
    c.save();c.globalAlpha=i?1:mix(.89,1,foot);
    c.drawImage(upper.finish(),0,0);c.restore();
    if(lower&&margin){
      const b=lower.pen;b.clearRect(0,0,1000,478);
      const close=ease(a.wall,a.moon,d);
      const slide=80+213*close-211*ease(a.many,a.shower,d);
      b.drawImage(art.canvas,slide,54,698,373,0,191,1000,262);
      c.save();c.globalAlpha=.48+.52*presence;c.drawImage(lower.finish(),0,934);c.restore();
      const m=margin.pen;m.clearRect(0,0,246,900);m.save();m.translate(43,320-254*d);
      m.rotate(.87+.07*sin(.6*t));m.drawImage(orig,0,0,619,481);m.restore();
      c.drawImage(margin.finish(),0,141);
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i?834:1367);
  };
}
