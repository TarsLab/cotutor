/**
 * 《金字塔夕照》。原画的三座塔和天空分层，先见水面金光，再从塔脚向上望。
 * 塔身石缝按同一个顶点收束。退远时沿来路还原原画，独立篇题和合篇都只在本文出现。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, mix, seed, shape, stroke, wash } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'nile'}>['art'];
const { sin, cos } = Math;

function masonry(){
  const c=layer(687,499);
  for(const side of [0,1]){
    c.save();
    const x=side?668:11,cx=216,tip=341;
    const u=side?-1:1;
    const point=(h:number,k:number)=>[tip+h*(mix(x,cx,k)-tip),8+h*(mix(396,473,k)-8)];
    const line=(h:number,j:number,n:number)=>point(h,j/n).join(' ');
    for(let j=0;j<25;j++){
      const h=(j/25)**1.52,h2=((j+1)/25)**1.52;
      const n=1+Math.floor(2.9*h+Math.sqrt(j)*1.8);
      for(let k=0;k<n;k++){
        const f=k===0?0:k+.33*(j%2),b=k===n-1?n:k+1+.33*(j%2);
        const path='M'+line(h,f,n)+'L'+line(h,b,n)+'L'+line(h2,b,n)+'L'+line(h2,f,n)+'Z';
        const v=seed(16*j+2*k);
        shape(c,path,(side?['#de8135','#ed9d49','#ffaf58','#f4a743']:['#934717','#a65629','#783718','#a55229'])[Math.floor(4*v)],side?'#b66427':'#69371e',.5+1.7*h);
        const [a,y]=point(h+.003,f/n),[z,r]=point(h+.003,b/n);
        stroke(c,'M'+(a-u*.5)+' '+(y+1)+'L'+z+' '+(r+1),side?'#ffe08d':'#df8b45',.9+2.3*h);
        for(let m=0;m<4;m++){
          const [tx,ty]=point(mix(h,h2,.5+.38*sin(j*k+m)),mix(f,b,seed(m+j+33*k))/n);
          dot(c,tx,ty,.6+4*h*v,.9+2.3*v,m%3?'#7f341934':'#f3bc6559',u*.2);
        }
      }
    }
    c.restore();
  }
  return c.canvas;
}

export function createNilePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const texture=softEdge(1000,1366,[[0,.83],[.122,.77],[.19,0],[.302,0],[.474,.51],[1,.7]]);
  texture.pen.drawImage(ink,0,0,716,175,0,0,1000,260);
  texture.pen.drawImage(ink,42,425,620,565,0,260,1000,1106);
  const sheet=texture.finish();
  const old=cut(ink,0,168,299,147,'M0 98L13 96L79 29L95 43L109 26L160 70L169 64L233 116L299 122L293 138L0 144Z');
  const stones=masonry();
  const edge=softEdge(534,342,[[0,0],[.16,1],[.80,1],[1,0]],[[0,1],[.68,1],[1,0]]);
  edge.reserve(477,203,118,64,.09);
  edge.reserve(401,76,241,104,.14,.795);
  edge.reserve(366,329,298,51,.07);
  const p=edge.pen;
  const low=softEdge(526,154,[[0,0],[.18,1],[.92,1],[1,0]],[[0,0],[.32,1],[1,1]]);
  low.reserve(420,104,87,80,.24);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle=wash(c,0,1318,'#f7b57b','#ffefcd','#fcf3e4','#fff6e7','#fcf2e0','#f9dfb6');c.fillRect(0,0,1000,1414);
    const sun=ease(0,a.field,d),gold=ease(a.field,a.river,d), shimmer=ease(a.river,a.float,d);
    const flash=ease(a.float,a.source,d)*(1-ease(a.source,a.road,d));
    const near=ease(a.road,a.foot,d), close=ease(a.foot,a.face,d);
    const out=ease(a.name,a.evening,d),end=ease(a.evening,a.last,d);
    const z=1.16+.26*sun-.21*shimmer+.44*near-.18*end;
    c.drawImage(sheet,0,0);
    p.fillStyle=wash(p,0,331,'#ffae6c','#ffd686','#ffe9a9','#ecae63');p.fillRect(0,0,534,342);
    const x=58+84*sun+221*shimmer+38*end,y=108+24*gold+47*end;
    const glow=p.createRadialGradient(x,y,19,x,y,191);
    glow.addColorStop(0,'#ffffcaee');glow.addColorStop(1,'#ffdd7200');
    p.fillStyle=glow;p.fillRect(0,0,534,342);
    dot(p,x,y,28,28,'#fff8bd');
    for(let j=0;j<19;j++)dot(p,seed(j)*508+8*sin(j+t*.22),78+j*6,62,2.2,'#e4764835',.038*cos(j));
    shape(p,'M0 221Q102 167 207 195T549 185V316H0Z','#d28935');
    shape(p,'M0 224Q72 173 211 190T549 194V316H0Z','#eba54d');
    p.save();p.translate(174-57*near+57*out,215+6*gold);p.scale(z,z);
    p.globalAlpha=1-near*(1-out);p.drawImage(old,-121,-138);
    p.globalAlpha=flash*.36;
    p.fillStyle='#ffd561';p.fillRect(-217,-206,544,228);p.restore();
    p.fillStyle=wash(p,215,316,'#ffa949','#ffdb78','#c58155');p.fillRect(0,219,534,127);
    ripples(p,t,534,220,103,106,'#ffefa4d3','#c8733e63');
    glitter(p,t,x-53*gold,224,28+gold*35,92,'#fff9bb');
    if(near>0&&out<1){
      p.save();
      const stone=.44+close*.72-.12*out;
      p.globalAlpha=near*(1-out);
      p.translate(134+56*close,262+51*close);p.scale(stone,stone);
      p.drawImage(stones,-291,-472);p.restore();
    }
    c.drawImage(edge.finish(),0,183);
    if(foot>0){
      low.pen.clearRect(0,0,526,154);
      low.pen.drawImage(p.canvas,0,68,522,240,20,0,516,154);
      c.save();c.globalAlpha=foot;
      c.drawImage(low.finish(),479,1211);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,1366);
  };
}
