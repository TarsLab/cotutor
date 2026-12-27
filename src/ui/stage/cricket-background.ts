/**
 * 《在牛肚子里旅行》跟着草叶上的红头看。三页的空处大小不同，同一步都看得见同一片草。
 * 动景只走课文写到的两间。回到嘴里和喷嚏分开，重逢才露出教材里的两位朋友。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'cricket'}>['art'];
const { sin, cos, PI } = Math;

// 近景里始终认得出的草叶有个缺口。草梗和露珠一起滚动，触角在视点两侧摆动。
function raft(c:Pen,t:number,slide:number,still:number) {
  c.save();
  c.translate(14*sin(slide*16),82+6*sin(t*1.57+slide*34));
  c.rotate(.083*sin(t*.91)+.19*sin(slide*25));
  shape(c,'M-22 110C-46 46 -16 -34 113 -109Q101 -86 97 -66L80 -63L92 -51C64 29 19 39 -6 114Z',
    wash(c,-103,83,'#eff272','#9fb942','#629339','#456f2a'),'#648334',2.1);
  stroke(c,'M-11 96C-5 42 29 -9 108 -103','#eef092',3.5);
  for(let i=0;i<9;i++) {
    const x=9+i*7,y=35-i*12;
    stroke(c,'M'+x+' '+y+'q-3 -11 9 -23','#e5ef875c',1.9);
    stroke(c,'M'+(x+3)+' '+(y+2)+'q13 0 24 -15','#3f812858',1.4);
  }
  const q=.5+.32*sin(12*slide+t*.67);
  const x=19+41*q, y=14-71*q;
  dot(c,x-1,y+3,10,6,'#41762b74',-.52);
  dot(c,x,y,9,8,'#d9fac16d');
  dot(c,x+2,y-2,3.7,2.6,'#f7fff5',-.97);
  c.restore();
  for(const s of [-1,1]) {
    const sway=(1-still)*(9*sin(t*2.42+s)+16*sin(slide*41+s));
    const tip=s*(117+sway);
    const path='M'+(s*31)+' 151Q'+(s*39)+' 34 '+tip+' '+(-21+sway);
    stroke(c,path,'#633b23',3.1);
    stroke(c,path,'#f6c384',.91);
    dot(c,tip,-21+sway,2.3,3.3,'#5c391f',.71*s);
  }
}

// 两个相通的空间。先是柔软的绒面，再是网格。颜色和表面纹理都可以用来辨认回程。
function wall(net:boolean) {
  const p=layer(612,432);
  p.scale(1.2,1.2); p.translate(255,180);
  const g=p.createRadialGradient(4,8,19,0,7,253);
  const colors=net?['#8b5132','#c5863c','#df9a3e','#edc874']:['#824c33','#a8603c','#c9844a','#e6ad66'];
  colors.forEach((v,i)=>g.addColorStop(i/3,v));
  p.fillStyle=g; p.fillRect(-255,-180,510,360);
  if(net) {
    for(let i=-8;i<=8;i++) for(let j=-6;j<=6;j++){
      const x=33*i, y=(j+(i%2)*.5)*38;
      const cell=new Path2D();
      for(let k=0;k<=6;k++){
        const angle=k*PI/3, u=x+22*cos(angle),v=y+22*sin(angle);
        const r=.59+.0026*Math.hypot(u,v);
        const a=u*r,b=v*r;
        if(k===0)cell.moveTo(a,b); else cell.lineTo(a,b);
      }
      cell.closePath();
      shape(p,cell,(i+j)%4?'#79492822':'#ffee8b20','#915126a1',6);
      stroke(p,cell,'#ffe8a0b7',3.3);
    }
  } else for(let i=0;i<1370;i++) {
    const x=seed(i*4)*534-267,y=seed(i*4+1)*398-199;
    const r=Math.atan2(y,x)+.45*sin(x/54);
    const w=3+6*seed(4*i+2),h=2+3*seed(4*i+3);
    dot(p,x,y,w,h,'#853f246b',r);
    dot(p,x+1,y-2,w*.8,h*.8,'#f0b5629c',r);
  }
  for(let i=0;i<1680;i++) {
    const x=seed(4*i+2)*520-260,y=seed(i*8)*376-188;
    dot(p,x,y,1+8*seed(2*i),1+seed(i)*5,i%2?'#fff0b114':'#5028000d',i);
  }
  return p.canvas;
}

// 前进时能看见下一道褶皱先在远处出现，再从视野边缘掠过去。没有箭头、数字或路线答案。
function passage(c:Pen,travel:number,t:number,net:number) {
  for(let i=0;i<6;i++){
    const z=(i+travel*4.5)%6/6;
    const r=13+z*z*319;
    const x=33*sin(travel*10-2*z)+5*sin(t*.64),y=-21*cos(4*z+travel*9);
    c.save(); c.translate(x*(1-z),y*(1-z)); c.rotate(.28*sin(z*5+travel*3));
    c.scale(r/100,r*.77/100);
    c.globalAlpha*=.85*ease(0,.18,z)*ease(1,.77,z);
    const path='M-89 -17C-70 -99 24 -91 65 -71C109 -47 103 43 60 73C2 114 -114 79 -89 -17Z';
    stroke(c,path,net>.5?'#a45d2942':'#75391865',16);
    stroke(c,path,net>.5?'#fee8a17f':'#ffcc835c',8);
    stroke(c,'M-89 -17C-70 -99 24 -91 65 -71','#fff3ac95',2);
    c.restore();
  }
}

function opening(c:Pen,w:number,t:number,day:number) {
  const h=(34+71*day)*w;
  c.save(); c.scale(w,1); c.translate(0,-3);
  const arch=new Path2D();
  arch.moveTo(-189,0);
  arch.bezierCurveTo(-128,-h*.84,-67,-h*1.28,4,-h*.96);
  arch.bezierCurveTo(63,-h*1.36,121,-h*.82,188,0);
  arch.bezierCurveTo(122,h*.82,47,h*1.27,0,h*.94);
  arch.bezierCurveTo(-77,h*.98,-149,h*.51,-189,0);
  shape(c,arch,'#ffe8af','#9b5231',19);
  stroke(c,arch,'#edab6c',12);
  c.clip(arch);
  c.fillStyle=wash(c,-h,h,'#b1dedd','#faffd9','#ffef9f','#b7cf75','#85af4b');
  c.fillRect(-202,-h*1.5,404,h*3);
  for(let i=0;i<23;i++){
    const x=seed(3*i)*390-195;
    leaf(c,x,h,13+49*seed(i),4+8*seed(3*i+1),-1.76+.18*sin(i+t),'#60913a8a');
  }
  if(day<.83) for(const s of [-1,1]){
    c.save(); c.scale(s,1);
    c.globalAlpha*=ease(.83,.46,day);
    for(let j=0;j<3;j++) {
      const x=113+26*j;
      c.save(); c.translate(x,-h*(.9-j*.22)); c.rotate(.42);
      shape(c,'M-14 -21L-12 6Q-11 16 3 16Q15 16 15 6L16 -21Z',
        wash(c,-13,18,'#ecbc87','#fff7c9','#f6e7b8'),'#b58650',1.1);
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

// 野草从纸边探进来。纸心始终取自然浅色，三页原字留在前景。
function verge(c:Pen,t:number,d:number,inside:number,hide:number,page:number) {
  const h=page===2?608:1414;
  c.fillStyle=wash(c,0,h,'#e0f2ef','#fafff4','#fcfef2','#fdfdf7','#f8f9de');
  c.fillRect(0,0,1000,h);
  c.save(); c.globalAlpha=inside;
  c.fillStyle=wash(c,0,h,'#f9e7bd','#fff9e7','#fff8e8','#fff5dc','#fce7c4'); c.fillRect(0,0,1000,h);
  c.restore();
  for(const s of [-1,1]) {
    c.save(); c.translate(s===1?0:1000,0); c.scale(s,1);
    const width=page===0&&s===1?103:74;
    const base=c.createLinearGradient(0,0,136,0);
    base.addColorStop(0,inside>.5?'#cf894345':'#9eb64047'); base.addColorStop(1,'#fff7da00');
    c.fillStyle=base; c.fillRect(0,0,136,h);
    if(inside<1)for(let i=0;i<15;i++) {
      const x=seed(i*6+1)*width;
      const y=h*(i+.19)/14+18*sin(d*6+i);
      const sway=6*sin(t*.94+i);
      c.globalAlpha=(1-inside)*(.34+.31*seed(i));
      const path=new Path2D();
      path.moveTo(-14,y+96);
      path.quadraticCurveTo(x*.48,y,x+sway+hide*21,y-94);
      path.quadraticCurveTo(.57*x+34,y-29,0,y+94);
      shape(c,path,i%4?'#8cac45':'#44804c');
      if(!(i%5)) {
        for(let j=0;j<6;j++) dot(c,x+sway+7*cos(j*PI/3),y-94+7*sin(j*PI/3),6,3.2,'#fff',j*PI/3);
        dot(c,x+sway,y-94,5,5,'#fdac1b');
      }
    }
    if(inside>0)for(let j=0;j<4;j++) {
      const p=new Path2D();
      c.globalAlpha=inside*(.4-j*.077);
      for(let k=0;k<=48;k++){
        const v=k/48, bend=19*sin(v*12+d*22+j*.36+1)+6*sin(v*16+t*.68);
        const x=9+j*19+bend, y=h*v;
        if(k===0)p.moveTo(x,y); else p.lineTo(x,y);
      }
      stroke(c,p,'#bf6f32',24);
      stroke(c,p,'#f5ae5f',17);
      stroke(c,p,'#ffebac',5);
    }
    c.restore();
  }
  if(page===2) {
    c.fillStyle=wash(c,520,606,'#ffffff00','#fff'); c.fillRect(0,520,1000,88);
  }
}

export function createCricketPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),paper=grain(c);
  const cow=liftPaper(cut(ink,0,0,399,283,'M0 0H167L166 43L205 41L218 0H399V283H0Z'),177,242);
  const outside=page===1?liftPaper(cut(ink,0,0,399,283),177,242):null;
  const pair=liftPaper(cut(ink,399,0,262,186),176,244);
  const friend=liftPaper(cut(ink,399,0,262,186,
    'M86 120L78 88L94 109L110 94L116 83Q106 61 135 64Q152 73 140 88L131 94L141 99L137 102L125 99L132 106L126 110L121 106L129 134L124 143L135 147L130 150L119 145L124 132L116 117L121 137L115 149L124 154L109 153L114 135L110 124Q86 139 85 121Z'),172,242);
  const soft=wall(false),net=wall(true);
  const p=layer(625,450);
  p.scale(1.25,1.25); p.translate(250,180);
  const edge=p.createRadialGradient(0,0,106,0,0,244);
  edge.addColorStop(0,'#fff'); edge.addColorStop(.72,'#fffffff0'); edge.addColorStop(1,'#ffffff00');
  const [cx,cy,w,h]=[[717,1300,266,185],[326,226,564,411],[781,306,350,252]][page];
  return (time:number,t:number,d:number,manual:boolean,presence=1,foot=0)=>{
    const hide=ease(.04,a.hide,d)*ease(a.mouth,.177,d);
    const enter=ease(a.mouth-.068,a.mouth,d);
    const home=ease(a.release,.98,d);
    const inside=enter*(1-home);
    const first=ease(a.mouth+.019,a.first,d);
    const second=ease(a.first+.09,a.second,d);
    const back=ease(a.second+.043,a.return,d);
    const mouth=enter*(1-first)+back*(1-home);
    const still=ease(a.return,a.release-.026,d)*ease(a.release+.026,a.release,d);
    const rush=ease(a.release-.012,a.release+.049,d);
    const motion=1-.87*still;
    const travel=ease(a.mouth,a.first,d)*.41+ease(a.first+.057,a.second,d)*.3+.29*back;
    const reunited=ease(.956,.99,d);
    verge(c,t,d,inside,hide,page);
    if(page===0) {
      c.save();
      if(inside<1) {
        const near=ease(a.hide,.215,d);
        c.globalAlpha=(1-inside)*(1-home)*ease(.115,.15,d);
        c.drawImage(cow,750-32*near,31-26*near,235+99*near,166+72*near);
        c.globalAlpha=(1-inside)*(1-home);
        for(let j=0;j<36;j++){
          const x=seed(j+6)*195;
          leaf(c,x,221+16*seed(j+2),39+135*seed(j),8+j%17,-1.33+.45*cos(j+t*.59)+hide*.28,'#6b9748a6');
        }
      }
      if(inside>0) {
        c.globalAlpha=inside;
        for(let i=0;i<5;i++)
          leaf(c,764+25*i,199+sin(i+t)*10,83+27*seed(i),18+7*seed(i+1),-1.47+.7*cos(i+travel*12+t*.42),'#8a9e41a6');
      }
      c.restore();
    }
    p.save();
    p.clearRect(-250,-180,500,360);
    p.fillStyle=wash(p,-166,154,'#b0dfe2','#fffdea','#d5e995','#77a248');
    p.fillRect(-250,-180,500,360);
    for(let i=0;i<42;i++) {
      const x=seed(3*i)*515-258;
      leaf(p,x,160,62+121*seed(i),16+10*seed(3*i+1),-1.73+.23*sin(t*.91+i),'#81a93887');
    }
    if(inside<1&&!home) {
      const near=ease(a.hide,.226,d);
      if(d>a.hide&&page!==0) {
        p.save(); p.globalAlpha=near;
        p.drawImage(cow,-12-88*near,-172-57*near,195+234*near,138+166*near);
        p.restore();
      }
      p.save(); p.translate(-63-56*hide,-11+3*sin(t*3));
      p.scale(.83+hide*.33,.83+hide*.33);
      shape(p,'M-176 95Q-76 6 63 46Q-42 59 -176 114Z','#83aa46','#819645',2);
      stroke(p,'M-133 85Q-49 47 62 46','#d7e787',2);
      p.translate(0,44); p.rotate(.068*sin(t*1.61)); p.translate(0,-44);
      p.drawImage(friend,-115,-105);
      for(const s of [-1,1]) stroke(p,'M17 -29Q41 -57 '+(70+11*s)+' '+(-74+12*s+4*sin(t*2+s)),'#51492c',1.5);
      p.restore();
      for(let i=0;i<18;i++) {
        const side=i%2?1:-1;
        const x=side*(138+62*seed(3*i));
        leaf(p,x,126,163+146*seed(i),16+21*seed(i*3+2),-PI/2+side*(-.24-hide*.53+.16*cos(i+t*.85)),'#7a9c38d4');
      }
    }
    if(inside>0) {
      p.save(); p.globalAlpha=inside;
      p.drawImage(soft,-255,-180,510,360);
      if(second>0) {
        const q=second*(1-back);
        p.globalAlpha*=q;
        p.drawImage(net,-255,-180,510,360);
        p.globalAlpha=inside;
      }
      passage(p,travel,t,second*(1-back));
      if(mouth>.001) {
        const daylight=ease(.78,.84,d)*.47+rush*.53;
        p.globalAlpha=inside*ease(0,.25,mouth);
        opening(p,mouth*(1+.59*rush),t,daylight);
      }
      for(let i=0;i<26;i++) {
        const r=(seed(5*i+3)+travel*1.7)%1;
        const angle=i*2.4+travel*.81+.09*sin(i+t*.73);
        const l=7+121*r*r;
        p.globalAlpha=inside*ease(0,.26,r);
        const x=(67+233*r)*cos(angle),y=(38+163*r)*sin(angle);
        leaf(p,x,y,l,3+23*r*r,angle+1.97+.37*sin(t*.8+i),i%3?'#9aa445':'#c5bd53');
      }
      p.restore();
    }
    for(let j=0;j<42;j++) {
      const phase=(seed(j)+.044*t+travel*.28)%1;
      const x=seed(5*j+4)*443-223+7*sin(j+t), y=148-294*phase;
      const r=1.2+seed(25*j)*2.4;
      dot(p,x,y,r,r,'#ffface87');
    }
    if(reunited<1) {
      p.save(); p.globalAlpha=1-reunited;
      p.translate(8*sin(27*d),22+motion*1.9*sin(2*t)+37*sin(PI*rush));
      p.rotate(motion*(.028*sin(t*2)+.12*sin(d*26))+.26*sin(PI*rush));
      raft(p,t,d,still);
      p.restore();
    }
    if(reunited>0) {
      const s=.74+.26*reunited;
      p.save(); p.globalAlpha=reunited;
      p.translate(0,-5+sin(t*1.38)*1.26); p.scale(s,s);
      p.drawImage(pair,-224,-150,448,318); p.restore();
    }
    p.scale(1,.73);
    p.globalCompositeOperation='destination-in'; p.fillStyle=edge; p.fillRect(-255,-260,510,520);
    p.restore();
    // 横屏读到“随着草一起移动”时，上一处插图已滚走。页尾留一眼随草回去的近景。
    // 青头隔着肚皮对话时，页首切回教材中的牛背，两个位置都能看清谁在说话。
    const speak=outside&&!manual?ease(50.5,51.6,time)*ease(70,68.6,time):0;
    c.save(); c.globalAlpha=presence*(page===0?ease(.1,.148,d):1-speak);
    c.drawImage(p.canvas,cx-w/2,cy-h/2,w,h);
    c.restore();
    if(outside&&speak>0) {
      c.save(); c.globalAlpha=speak*presence;
      const dy=1.78*sin(t*1.58);
      c.drawImage(outside,60,39+dy,538,382-dy); c.restore();
    }
    if(page===0&&d<.15) {
      c.save(); c.globalAlpha=ease(.15,.115,d);
      c.drawImage(p.canvas,706,22,294,212);
      for(let i=0;i<31;i++){
        const x=525+seed(i+8)*341;
        leaf(c,x,1356,27+94*seed(i),16+14*seed(3*i+1),-1.64+.37*sin(t*.91+i),'#81a93894');
      }
      c.restore();
    }
    if(page===1&&foot>0&&first>0&&home<1) {
      c.save(); c.globalAlpha=foot*presence*first*(1-home);
      c.drawImage(p.canvas,686,1154,294,212); c.restore();
    }
    c.fillStyle=paper; c.fillRect(0,0,1000,page===2?608:1414);
  };
}
