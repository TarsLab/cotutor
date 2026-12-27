/**
 * 《稚子弄冰》。只换第二首的纸面。把冰片转到侧面对准两栏的留白，落到石阶才散开。
 * 完整和碎裂用同一块冰的切面，反向拖动能停在敲响、还没有碎的一刻。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'icedisc'}>['art'];
const { sin, cos, PI } = Math;

function ice() {
  const p=layer(232,232);
  p.translate(116,116);
  dot(p,2,4,104,104,'#7092a6');dot(p,0,0,104,104,'#f2ffff');
  const face=p.createLinearGradient(-92,-60,89,65);
  for(const [i,color] of ['#8cc9d9','#d4f0f6','#fffffd','#a6d4e5','#cce8ed','#fafef7','#a0c3d2'].entries())
    face.addColorStop(i/6,color);
  dot(p,0,0,100,100,face);
  p.save();p.clip();
  for(let i=0;i<141;i++){
    const x=220*seed(i)-110,y=220*seed(i+50)-110;
    dot(p,x,y,.7+2*seed(i*7),1.2,i%3?'#ffffffaa':'#6cabc15c');
  }
  for(let i=0;i<8;i++){
    p.rotate(.79);
    stroke(p,'M76 2L55 8L66 12M99 -21L73 -7L87 -6L60 3','#ffffff9d',1.8);
  }
  p.restore();dot(p,0,-72,8,9,'#518cab');dot(p,1,-70,6,7,'#f7f2e6');
  return p.canvas;
}

function basin(c:Pen,offset:number){
  c.save();c.translate(767+offset*317,845+56*offset);c.scale(.94,.86);
  shape(c,'M-136 4Q-132 91 -69 103Q0 121 69 103Q132 91 136 4Z',
    wash(c,14,109,'#b66c2a','#edbe5a','#ffdf84','#b36d31'),'#965621',2);
  dot(c,0,1,143,43,'#aa6724');dot(c,0,-3,143,42,'#ffdf86');
  dot(c,0,-3,133,35,wash(c,-40,35,'#8c5322','#cc8a38','#ffdf8a'));
  stroke(c,'M-118 26Q-12 65 124 21M-95 5L-54 20','#fff3bc',4);
  stroke(c,'M-78 83Q0 108 78 83','#bb7e34',4);c.restore();
}

export function createIcediscPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const disc=ice(),hamlet=liftPaper(cut(ink,0,0,715,250),160,239);
  const h=hamlet.getContext('2d')!;
  const edge=h.createLinearGradient(395,0,715,0);
  edge.addColorStop(0,'#000');edge.addColorStop(1,'#0000');
  h.globalCompositeOperation='destination-in';h.fillStyle=edge;h.fillRect(0,0,715,250);
  h.fillStyle=wash(h,115,250,'#000','#0000');h.fillRect(0,0,715,250);
  // 棱角共边。以撞击点为极点预切，碎片各自有独立速度和旋转。
  const pieces=Array.from({length:21},(_,j)=>{
    const p=layer(222,222);
    const path=new Path2D(),u=2*PI*j/21,v=2*PI*(j+1)/21;
    path.moveTo(111,116);
    path.lineTo(111+121*cos(u),116+121*sin(u));path.lineTo(111+121*cos(v),116+121*sin(v));path.closePath();
    p.save();p.clip(path);p.drawImage(disc,-5,-5);p.restore();stroke(p,path,'#407388db',1.4);
    return p.canvas;
  });
  return (_time:number,t:number,d:number)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    c.fillStyle=wash(c,686,1367,'#f6f7f000','#eff5f4','#fcf7eb','#d9e7eb');
    c.fillRect(0,686,1000,682);
    c.save();c.globalAlpha=.57;
    c.drawImage(hamlet,-67*d,687,581,206);c.restore();
    c.fillStyle=wash(c,1213,1348,'#eaf2ee00','#adbfbe66','#fafbfc');
    c.fillRect(0,1213,1000,153);
    for(let j=0;j<39;j++)dot(c,seed(32+j)*1072-80*d,1244+seed(11+j)*84,48*seed(79+j),1.3,'#738e983d');
    const rise=ease(a.basin,a.lift,d),turn=ease(a.lift-.09,a.thread,d);
    const tied=ease(a.lift,a.bell,d),ring=ease(a.tap-.009,a.ripples,d);
    const fall=ease(a.slip,a.breakage,d),breakUp=ease(a.breakage,a.shards+.023,d);
    const x=767+mix(0,14,turn)+sin(2*t)*turn*4-mix(0,211,ease(.717,a.slip+.022,d));
    const y=mix(842,774,rise)+56*turn+fall**2*423;
    const width=1-.77*ease(.746,a.slip+.014,d), height=(.256+.73*turn)*(.82+.18*rise);
    if(d<a.thread)basin(c,ease(a.lift-.064,a.thread,d));
    if(tied>0){
      c.save();c.globalAlpha=tied;
      const release=ease(a.slip,a.breakage,d);
      const tip=mix(x,586+13*sin(2*t),release),end=(y-70*height)*(1-release)+731*release;
      stroke(c,'M777 683Q'+(tip+27)+' 697 '+tip+' '+end,'#be5246',5);
      stroke(c,'M781 683Q'+(tip+32)+' 697 '+(tip+2)+' '+end,'#eeb04b',2);
      stroke(c,'M'+tip+' '+end+'q22 16 31 -4q-6 -12 -31 4q-28 -23 -33 -3q14 14 33 3','#16867e',4);c.restore();
    }
    if(d<a.breakage){
      c.save();c.translate(x,y);c.scale(width,height);
      c.rotate((.04*sin(t)+.21*sin(ring*15)*(1-ring))*turn+.53*fall);
      c.drawImage(disc,-116,-116);
      if(tied>0)stroke(c,'M0 -71L0 -106','#cd4b39',4.9*tied);
      c.restore();
      const knock=ease(a.bell-.023,a.tap,d)*(1-ease(a.tap,a.ripples,d));
      if(knock>0){
        c.save();c.translate(1115-knock*234,775+52*knock);c.rotate(.4-.69*knock);
        stroke(c,'M6 0h194','#8b4b2b',11);stroke(c,'M9 -3h193','#e8b16a',3);
        dot(c,5,0,15,19,'#af622b');c.restore();
      }
      if(ring>0&&ring<1)for(let j=0;j<4;j++){
        c.save();c.globalAlpha=1-ring;
        c.beginPath();c.arc(x,y,109+67*ring+14*j,2.73,3.73);
        c.strokeStyle='#61a3ad';c.lineWidth=2;c.stroke();c.restore();
      }
    }else{
      for(const [j,piece]of pieces.entries()){
        const z=breakUp, u=seed(13+j), s=seed(j*4+91),distance=(s-.48)*775;
        const px=566+z*distance,py=1256+35*z*u-(48+17*seed(37+j))*4*z*(1-z);
        c.save();c.translate(px,py);c.scale(.27+.4*u*z,.76-.46*z);
        c.rotate(.53+z*(2*u-1)*4);
        c.drawImage(piece,-111,-111);c.restore();
      }
    }
    c.fillStyle=paper;c.fillRect(0,687,1000,679);
  };
}
