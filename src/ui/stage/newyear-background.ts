/**
 * 《北京的春节》原页动景。两幅街市沿铺面接起来，门框、过街的灯和近处摊子单独移动。
 * 除夕亮起窗灯，初一上板歇业，元宵挂走马灯，收灯后回到白天。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { cut, dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { broom, fair, glow, lantern, provisions } from './newyear-stalls.ts';
import { narrativePaper } from './narrative-paper.ts';

type Art = Extract<LandscapeDesign,{renderer:'newyear'}>['art'];
const { sin, cos, PI } = Math;

function shutters(){
  const p=layer(2048,451);
  p.fillStyle=wash(p,0,450,'#5591a1','#b7ac89','#e2d4ac');p.fillRect(0,0,2048,451);
  for(let j=0;j<9;j++){
    const x=j*246;
    p.save();p.translate(x,21+8*sin(j));p.fillStyle='#554b38';p.fillRect(0,0,242,323);
    for(let k=0;k<10;k++){
      p.fillStyle=wash(p,30,349,'#292e2e','#5a5751',k%2?'#7a6b57':'#84775e','#63564b');
      p.fillRect(5+k*23,43,21,265);
      stroke(p,'M'+(6+k*23)+' 57v240','#8e8066',2);
      dot(p,16+k*23,108,2,2,'#242d33');
    }
    shape(p,'M-13 46L-5 12 249 9 253 49Z','#384448');
    for(let k=-2;k<20;k++)stroke(p,'M'+(k*14)+' 42l8 -29','#606f6d',6);
    for(const y of [76,286])stroke(p,'M4 '+y+'H230','#40392d',11);
    shape(p,'M-6 309H241L248 340H-14Z','#888579');
    for(const xx of [8,210]){
      p.fillStyle='#ad3924';p.fillRect(xx,74,12,195);
      for(let k=0;k<13;k++)stroke(p,'M'+(xx+3)+' '+(88+k*13)+'l5 2 -4 4','#f0bd63a8',1.5);
    }
    p.restore();
  }
  for(let j=0;j<270;j++){
    const x=seed(j+4)*2048,y=358+91*seed(j);
    dot(p,x,y,j%7?4:27,1.9,j%3?'#76644770':'#ae3937cf',sin(j));
  }
  return p.canvas;
}

function crowd(p:Pen,t:number,x:number,y:number,scale:number,dir:number,j:number){
  p.save();p.translate(x,y);p.scale(scale*dir,scale);
  const step=sin(4*t+j),lift=Math.abs(step)*4;
  dot(p,0,-2,42,5,'#452d273b');
  const color=['#213645','#475151','#684833','#383f57','#844034'][j%5];
  for(const k of [-1,1]){
    stroke(p,'M-2 -39L'+(k*step*14)+' -7','#343940',11);
    dot(p,k*step*14+2,-5-lift*(k+1)*.4,9,4,'#252729');
  }
  p.translate(0,-lift);
  shape(p,'M-6 -95Q17 -106 17 -61L21 -27Q3 -16 -21 -21L-17 -79Z',color,'#262a31',1.4);
  stroke(p,'M-1 -86Q-7 -58 '+(9+8*step)+' -51','#e9c49d4a',7);
  dot(p,2,-103,11,14,'#bc8360');
  shape(p,'M11 -104l4 3 -4 2Z','#be8261');
  stroke(p,'M-4 -92Q2 -89 10 -94','#c7a672',2.1);
  stroke(p,'M9 -92L15 -71 9 -47 15 -25','#0f181896',1.5);
  stroke(p,'M-9 -70L-13 -43 -9 -31','#ffdfb53a',2.1);
  dot(p,1,-113,13,8,'#242931');dot(p,5,-108,12,3,'#282d32');p.restore();
}

function moonlight(p:Pen,x:number,y:number,light:number) {
  if(light<=0)return;
  p.save();p.globalAlpha*=light;
  glow(p,x,y,129,.54);dot(p,x,y,31,31,'#fff6cf');
  for(let j=0;j<18;j++)dot(p,x+22*cos(j)*seed(j+2),y+17*sin(j),6,3,'#e2be805c',j);p.restore();
}

export function createNewyearPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const page=narrativePaper(canvas,i%2===1,462),p=page.p;
  const pot=cut(ink,714,332,716,291,'M22 175Q32 112 149 64L156 53H178L177 63Q244 57 261 87L386 72Q473 69 495 103L482 87 494 80 575 138Q641 142 629 188Q607 219 535 199L521 178Q479 237 262 211L203 201Q97 262 25 204Z');
  const doors=shutters();
  const night=layer(1000,i===4?841:1);
  const high=i<2?page.panel(0,499,[[0,1],[.81,1],[.975,0]],[[519,28,263,69,.045],...(i===1?[[833,457,172,84,.16] as [number,number,number,number,number]]:[])]):null;
  const low=i<4?page.panel(1017,383,[[0,0],[.374,0],[.535,.16],[.635,.96],[.798,1],[.952,0]],
      i<2?[[i?702:226,195,367,71,.13]]:[],[[0,0],[.141,0],[.225,.95],[.751,.99],[.856,0],[1,0]]):null;
  const home=i===4?page.panel(542,861,[[0,0],[.19,1],[.84,1],[.98,.19],[1,0]],[[816,40,196,71,.13]]):null;
  const end=i===4?page.panel(0,311,[[0,0],[.43,.11],[.855,.64],[1,0]],[[461,154,562,136,.22]]):null;
  return (_time:number,t:number,d:number,manual:boolean,presence=1,foot=0,local=0)=>{
    page.start(i<2||i===4?'#fcf8ee':'#fff');
    const frost=1-ease(a.cold,a.grain,d),stove=ease(a.cold,a.grain,d)*(1-ease(a.steam,a.garlic,d));
    const jar=ease(a.steam,a.garlic,d)*(1-ease(a.garlic,a.market,d));
    const goods=ease(a.shop,a.nuts,d)*(1-ease(a.nuts,a.year,d));
    const cane=ease(a.year,a.sugar,d)*(1-ease(a.sugar,a.sweep,d));
    const early=ease(a.sweep,a.eve,d)*(1-ease(a.reunion,a.board,d)),closed=ease(a.reunion,a.board,d)*(1-ease(a.temple,a.busy,d));
    const lights=ease(a.moon,a.lamps,d)*(1-ease(a.round,a.quiet,d)),full=ease(a.lamps,a.street,d);
    const moon=ease(a.busy,a.moon,d)*(1-ease(a.round,a.quiet,d)),after=ease(a.quiet,a.work,d);
    const pan=ease(a.cold,a.sweep,d),second=ease(a.board,a.street,d);
    const x=(i===1?-620:0)-pan*(i===1?418:886)+second*524-132*after;
    const scale=1.405+.088*sin(PI*pan);
    p.fillStyle='#c0a887';p.fillRect(0,0,1000,462);
    p.save();p.translate(x,-7+(1-scale/1.406)*92);p.scale(scale,scale);
    for(let j=0;j<3;j++) {
      const base=(j-1)*1424;
      if(x+(base+1427)*scale<0||x+base*scale>1000)continue;
      p.drawImage(ink,0,0,714,327,base,0,714,331);
      p.drawImage(ink,714,0,714,324,base+712,0,715,331);
      // 两幅原图的铺面交界处是一根街柱，前后景各有自己的投影速度。
      p.fillStyle='#4e392f';p.fillRect(base+701,0,21,284);
      p.fillStyle='#9d5241';p.fillRect(base+707,0,12,281);
      dot(p,base+712,282,24,5,'#514334b8');
    }
    p.restore();
    if(closed>0){
      p.save();p.globalAlpha=closed;
      p.drawImage(doors,-551+143*second,-12,2265,490);p.restore();
    }
    const dark=Math.max(early,.86*moon);
    p.fillStyle='rgba(29,36,69,'+(.61*dark)+')';p.fillRect(0,0,1000,462);
    if(frost>0){p.fillStyle='rgba(193,216,237,'+(.24*frost)+')';p.fillRect(0,0,1000,462);}
    moonlight(p,816-162*full,76,moon);
    if(early>0)for(let j=0;j<5;j++){
      const u=j*254-56;
      glow(p,u,171+14*sin(j*4),122,early*.77);
      glow(p,u+28,389,87,early*.31);
    }
    const bulbs=Math.max(early,lights);
    for(let k=0;k<3;k++){
      const hang=k===0?bulbs:lights;
      if(hang===0)continue;
      p.save();p.translate(0,(1-hang)*-172);
      const line=(u:number)=>23+31*k+sin(u*.0046+.4+k)*24;
      const spacing=204-55*k,offset=(x*(1.18+.09*k))%spacing;
      for(let j=-2;j<17;j++){
        const u=offset+j*spacing;
        if(u>1130||u< -177)continue;
        const v=line(u);
        stroke(p,'M'+(u-spacing)+' '+(line(u-spacing)-16)+'Q'+(u-spacing*.5)+' '+(line(u-spacing*.5)-7)+' '+u+' '+(v-16),'#492d24',2.1);
        lantern(p,u,v,(.73-.18*k)*(1+.12*sin(j)),t+.44*j,bulbs,(j+21+k)%2);
      }
      p.restore();
    }
    if(early+lights+second>0&&closed<1){
      p.save();p.globalAlpha=(1-closed)*Math.max(.9*early,.9*lights,second*(1-after)*.57);
      for(let j=0;j<7;j++){
        const dir=j%2?-1:1;
        const z=1+seed(16+j)*.53;
        const walk=((t*41*z+j*326+536*second)%1254)-111;
        crowd(p,t,dir>0?walk:1000-walk,383+51*seed(j),z,dir,j);
      }
      p.restore();
    }
    const market=ease(a.board+.024,a.board+.031,d)*(1-ease(a.temple+.015,a.busy,d));
    const clean=ease(a.sweep-.017,a.sweep,d)*(1-ease(a.sweep+.014,a.sweep+.025,d));
    if(clean>0){
      p.save();p.globalAlpha=clean;broom(p,t);p.restore();
    }
    if(market>0){
      const people=ease(a.temple-.016,a.temple-.008,d);
      p.save();p.globalAlpha=market;fair(p,t,people);
      crowd(p,t,551,364,.92,-1,1);
      p.globalAlpha*=people;
      for(let j=0;j<4;j++){
        crowd(p,t,950-(t*(47+j*3)+j*243)%1035,394+j*18,.85+.19*(j%2),-1,j+1);
      }
      p.restore();
    }
    const shop=Math.max(stove,jar,goods,cane);
    if(shop>.001){
      p.save();p.globalAlpha=shop;
      p.translate(81+105*sin(d*21),30);
      provisions(p,pot,t,stove,jar,goods,cane);p.restore();
    }
    if(lights>0){
      p.save();p.translate(1003-257*full,-289*(1-lights));
      lantern(p,0,68,2.37,t*.81,lights,2);p.restore();
    }
    if(high)high(1);
    if(low){
      const show=i<2?foot:1-.81*foot;
      const center=market>.1?221:clean>.12?296:shop>.27?307:lights>.14?135:early>.3?112:closed>.48?146:204;
      low(show*presence,139,257-.72*center,.72);
      if(!manual&&foot>0){
        const focus=market>.1?364:clean>.2?497:shop>.2?424+91*jar:lights>.23?752:closed>.4?322:492;
        const fade=i<2?ease(228,419,local)*(1-ease(445,639,local)):1;
        page.margin(foot*fade,local,focus,lights>.23?161:239,.476);
      }
    }
    if(home){
      // 门外看灯的孩子还在原处。回望街上与走近院门时，月亮、门灯和地上反光分别移动。
      const close=Math.max(early,lights,1-after*.32);
      night.fillStyle=wash(night,0,827,'#fffbef','#243f56','#65412f');night.fillRect(0,0,1000,844);
      const z=1.46+.151*close;
      const left=500-357*z+29*(d-.47),top=780-714*z+21*d;
      night.drawImage(ink,0,329,715,759,left,top,715*z,759*z);
      night.save();night.globalAlpha=.18*(1-bulbs);night.fillStyle='#b6d6e6';night.fillRect(0,0,1000,829);night.restore();
      for(const [u,v,r] of [[289,546,63],[424,516,47],[482,588,59],[339,281,97],[363,658,92]]){
        glow(night,left+u*z,top+v*z,r*z,(.16+.67*bulbs)*(.84+.16*sin(t*2+u)));
      }
      if(lights>0)lantern(night,859,26-234*(1-lights),1.46,t,lights,2);
      home(1,0,0,1,night.canvas);
      end?.(foot,0,-36,1);
    }
    page.finish();
  };
}
