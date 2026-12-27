/**
 * 四下《白桦》从原插图左边的树干找到同一串雪，近看花边、流苏和反光，再退回看全树。
 * 树皮和雪团按枝条坐标画一次，不随帧重抽。朝霞从林后升起，最后只给积雪勾银边。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';

type Art=Extract<LandscapeDesign,{renderer:'frostbirch'}>['art'];
const {sin,cos}=Math;
const barkX=(y:number)=>161+11*sin((y-60)/249)-7*cos(y/86);

function birch() {
  const b=layer(470,1701);b.scale(1.28,1.28);
  const ink='#455061',crown='#6d747a';
  let trunk='M154 1251';
  for(let y=1250;y>=30;y-=20)trunk+='L'+(barkX(y)-9-y*.008)+' '+y;
  for(let y=30;y<1251;y+=20)trunk+='L'+(barkX(y)+6+y*.009)+' '+y;
  shape(b,trunk+'Z',wash(b,31,1251,'#d7d7ce','#eeebdb','#e4e2d3','#d7d3c1'),crown,1.5);
  for(let i=0;i<304;i++){
    const y=48+1186*seed(i),x=barkX(y),r=6+y*.008;
    dot(b,x-r*.7,y,4,10,'#6379813b',.09);
    dot(b,x+r*.24,y,4,10,'#fffdf787',-.15);
    const k=seed(i+39), side=i%3?-1:1;
    dot(b,x+r*.73*side,y,k*r*.68+1,1.4+2.7*seed(i+83),i%4?'#75674d56':'#43464fbd',.17*side);
    if(i%8===0)stroke(b,'M'+(x-r)+' '+y+'l'+(k*r*1.7)+' 1',ink,1);
  }
  stroke(b,'M159 753Q190 656 210 543T294 343M189 641Q200 551 258 542M166 535Q178 347 134 175',crown,3.3);
  stroke(b,'M176 625Q220 375 256 398M157 803Q200 659 238 612','#fafafa',4);
  for(let i=0;i<9;i++)dot(b,135+64*seed(i),1247+11*seed(i+8),26,7,'#f7fcffb8');
  return b.canvas;
}

// 每根细梢独立悬垂。雪落在枝上，花穗从枝下分出来，不随视点加速落下。
function lace(n:number) {
  const b=layer(461,454),top=layer(461,454),threads=layer(461,454);
  const coords:number[][]=[];
  for(const p of [b,top,threads]){p.scale(2,2);p.translate(8,132);}
  const y=(x:number)=>-.92*x+.00232*x*x+4*sin(x*.043+n);
  const branch=new Path2D();
  for(let x=0;x<192;x+=2)branch.lineTo(x,y(x));
  stroke(b,branch,'#4c5861',4.1);stroke(b,branch,'#928474',1.6);
  for(let j=0;j<7;j++) {
    const x=37+21*j,v=y(x),h=18+27*seed(j+n);
    const twig='M'+x+' '+v+'q7 -29 29 '+(-h);
    stroke(b,twig,'#556271',1.1);
    for(let i=0;i<13;i++){
      const u=seed(i+j*26)*29;
      dot(top,x+u,v-h*(1-(1-u/29)**2)-2+5*seed(i),3.5+5.2*seed(i+j+32),4.6,'#fffcf8db',.31);
    }
  }
  for(let i=0;i<105;i++) {
    const x=i*1.75+8,v=y(x)+4*seed(i);
    dot(top,x,v-5,5+7*seed(i+8),4+6*seed(i),'#d2e2ee');
    dot(top,x,v-10,6+6*seed(i),4+6*seed(i+4),'#fffef9');
  }
  for(let j=0;j<14;j++){
    const x=42+147*seed(n+j*2),v=y(x),h=29+84*seed(12+j+n);
    const dx=14+25*seed(j);
    stroke(threads,'M'+x+' '+v+'q'+dx+' 9 '+(dx-4)+' '+h,'#516171b3',1.33);
    for(let m=0;m<26;m++){
      const u=m/26,k=1-.61*u;
      const px=x+dx*(1-(1-u)**3)-4*u+2*sin(m),py=v+h*u;
      dot(threads,px-3*k,py,4.7*k,7.1*k,'#a3b4c5a8',-.74);
      dot(threads,px+2*k,py-2,5.6*k,7.1*k,m%2?'#f1f8ffdc':'#fffef9',.51);
      if(m===16&&j%3===1)coords.push([px,py]);
    }
  }
  return {twig:b.canvas,ice:top.canvas,snow:threads.canvas,coords};
}

function glint(p:Pen,x:number,y:number,k:number) {
  p.save();p.translate(x,y);p.scale(k,k);
  light(p,0,0,22,'#fffdd9fa','#fff8a900');
  shape(p,'M0 -16L2 -3L12 0L2 3L0 16L-2 2L-12 0L-2 -2Z','#fffdf6');p.restore();
}

export function createFrostbirchPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas),trunk=birch(),flocks=[lace(71),lace(33),lace(146)],texture=grain(c);
  const branches=[
    [171,-1,.67],[199,1,.85],[280,-1,.83],[384,1,.69],[508,-1,.81],
    [571,1,.63],[684,-1,.79],[728,1,.71],[841,-1,.47],
    [58,1,.58],[86,-1,.45],[119,1,.54],[315,-1,.45],[487,1,.42],[499,-1,.53],
  ];
  return (_time:number,t:number,d:number)=>{
    const e=(l:number,r:number)=>ease(l,r,d);
    const near=e(a.window,a.tassel)-.97*e(a.quiet+.064,1);
    const frost=e(.047,a.snow),catkins=e(.34,a.tassel),quiet=1-e(.537,a.quiet);
    const gold=e(a.quiet,a.shine),dawn=e(a.shine,a.dawn),silver=e(a.dawn,1);
    const sunX=919-121*dawn,sunY=594-281*dawn;
    c.fillStyle='#fafaf6';c.fillRect(0,0,1000,1414);
    c.save();c.translate(-133*near,-317*near);
    c.scale(1+.46*near,1+.46*near);
    c.drawImage(ink,0,0,1000,1299);
    c.restore();
    c.save();c.globalAlpha=.46+.19*near;
    c.fillStyle=wash(c,0,1320,'#7e9bba9d','#7999bd64','#42739d6f','#bfd3e900');
    c.fillRect(0,0,1000,1340);c.restore();
    c.save();c.globalAlpha=gold;
    c.fillStyle=wash(c,38,1230,'#ffb6a494','#ffda98c2','#ffe9b34d','#ffefea00');c.fillRect(0,0,1000,1250);
    light(c,sunX,sunY,353,'#fffde5','#ffcb7000');
    dot(c,sunX,sunY,45,45,'#fffdf0');
    for(let i=0;i<14;i++)dot(c,sunX-99+77*sin(i*3),sunY+45*cos(i*2),65+97*seed(i),2+8*seed(i+5),'#fff6e548',-.07);
    c.restore();
    c.save();c.translate(165-105*near,667-49*near);c.scale(1+.67*near,1+.67*near);c.translate(-165,-667);
    c.globalAlpha=.47+.44*e(.048,a.window);
    c.drawImage(trunk,0,0,367,1329);
    for(const [j,[y,dir,size]] of branches.entries()) {
      const twig=flocks[j%flocks.length],s=size*(1+.09*sin(j+3));
      c.save();c.translate(barkX(y),y);c.scale(dir*s,s);c.rotate((j>8?-.32:.015)+.19*cos(j)+.012*sin(t*.52+j)*quiet);
      c.drawImage(twig.twig,-8,-132,230.5,227);
      c.globalAlpha=.35+.63*frost;
      c.drawImage(twig.ice,-8,-132,230.5,227);
      c.globalAlpha=.14+.83*catkins;
      c.drawImage(twig.snow,-8,-132,230.5,227);
      if(gold) {
        c.globalAlpha=.81*gold;
        for(const [k,[x,v]] of twig.coords.entries()){
          glint(c,x,v,.19+.91*(.5+.5*cos(t*1.83+j+k*7+13*d))**5);
        }
      }
      c.restore();
    }
    c.restore();
    if(silver>0) {
      c.save();c.globalAlpha=.5*silver;
      light(c,174,466,442,'#d7edff9c','#eaf6ff00');
      light(c,112,991,338,'#fffefe91','#eaf6ff00');c.restore();
    }
    for(let j=0;j<67;j++){
      const x=995*seed(j)+17*sin(.7*t+j),y=(1344*seed(j+80)+t*(12+16*seed(j)))%1344;
      if(quiet&&(x<329||x>722))dot(c,x,y,2.5,2.5,'rgba(255,255,255,'+(.84*quiet)+')');
    }
    c.fillStyle=texture;c.fillRect(0,0,1000,1414);
  };
}
