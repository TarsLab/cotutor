/**
 * 《桂花雨》的两页共一树。折枝从原画的蓝天里取下，梢头可以摆，抱树的手仍在原处。
 * 花的离枝和落点由滑杆决定，翻到下一页时接着落，不重新下一场。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'osmanthus'}>['art'];
const {sin,cos}=Math;

// 压低天色的透明度，保留黄色的小花和冷绿的叶脉。
function branch(ink:HTMLImageElement) {
  const clump=cut(ink,894,0,598,289), c=clump.getContext('2d')!;
  const pixels=c.getImageData(0,0,598,289);
  const a=pixels.data;
  for(let i=0;i<a.length;i+=4) {
    const x=i/4%598,y=Math.floor(i/2392);
    const weight=Math.max(ease(11,37,a[i+1]-a[i+2]),1-ease(143,193,a[i+1]),1-ease(104,187,a[i+2]));
    a[i+3]*=weight*ease(0,22,x)*(1-ease(270,288,y));
  }
  c.putImageData(pixels,0,0);
  return clump;
}

function bloom() {
  const p=layer(46,46);
  for(let i=0;i<4;i++){
    const a=i*1.57;
    dot(p,23+11*cos(a),23+11*sin(a),10,7.7,'#b47826',a);
    dot(p,23+11*cos(a),22+11*sin(a),9.6,7.5,i%2?'#fff3bf':'#ffdc78',a);
  }
  dot(p,23,23,5.4,5,'#ca7a24');
  dot(p,22,20,2.2,2,'#fff9dd');
  return p.canvas;
}

function tin(p:Pen,flower:HTMLCanvasElement) {
  dot(p,2,61,129,15,'#5d704437');
  p.save();p.translate(60,-32);p.rotate(.61);
  dot(p,0,0,67,63,'#697e77');dot(p,0,0,64,59,'#e1d4a9');
  dot(p,0,0,57,54,'#778e83');dot(p,0,0,50,47,'#e9cc98');
  p.restore();
  shape(p,'M-111 -30L45 -30L44 48C42 77 -113 79 -113 47Z',wash(p,-20,72,'#6a897a','#d4d4aa','#759f90','#466a68'),'#585e4e',2);
  dot(p,-33,-26,79,28,'#d9cc9b');dot(p,-33,-26,74,24,'#756039');
  for(let j=0;j<269;j++){
    const z=Math.sqrt(seed(j)),x=-33+67*z*cos(j*41),y=-21+17*z*sin(j*41);
    p.drawImage(flower,x-6,y-7,11,11);
  }
  stroke(p,'M-112 -29C-97 7 43 1 46 -30 M-112 47C-101 71 38 75 44 47','#ddedda',2);
  leaf(p,-39,18,26,16,.18,'#356358');
  p.drawImage(flower,-56,5,26,26);
}

export function createOsmanthusPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), bloomTip=branch(ink),flower=bloom(),box=layer(284,228);
  box.translate(140,131);tin(box,flower);
  const yard=softEdge(418,646,[[0,0],[.27,1],[.85,1],[1,0]],[[0,0],[.31,1],[1,1]]);
  yard.pen.drawImage(ink,1074,284,418,646,0,0,418,646);
  const family=yard.finish();
  const bg=layer(746,1059);
  bg.drawImage(ink,0,0,746,1059,0,0,746,1059);
  if(page) {
    const lower=softEdge(746,806,[[0,0],[.15,1],[1,1]]);
    lower.pen.drawImage(ink,746,253,746,806,0,0,746,806);
    bg.drawImage(lower.finish(),0,253);
  }
  const bunch=layer(231,166);
  stroke(bunch,'M24 133Q117 62 242 30','#876a36',4);
  for(let i=0;i<32;i++){
    const n=seed(i+13);
    const x=67+71*n+39*(seed(i)-.5),y=108-36*n+43*(seed(i*4)-.5);
    bunch.drawImage(flower,x,y,16,16);
  }
  const cluster=layer(231,166);
  for(let j=0;j<16;j++) {
    const v=seed(j),u=seed(j+88);
    leaf(cluster,52+144*v,107-63*v,57+37*u,22+14*v,j%2?1.46-u:.09*u-2.35,['#627c4e','#498375','#6b965f','#8fa361'][j%4]);
  }
  const crown=softEdge(362,298,[[0,0],[.32,1],[.74,1],[1,0]],[[0,0],[.29,1],[1,1]]);
  crown.pen.drawImage(ink,1130,293,362,298,0,0,362,298);
  const foliage=crown.finish();
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0) => {
    const close=(.45*ease(0,a.leaf,d)+.55*ease(a.leaf,a.hidden,d))*(1-ease(a.bloom,a.yard,d));
    const open=ease(a.hidden,a.bloom,d),memory=ease(a.tea,a.home,d);
    const shake=ease(a.grip,a.shake,d)*(1-ease(a.shake,a.fall+.052,d));
    const gust=shake*(.43*sin(125*d)+.57*sin(176*d+t*3)),fly=ease(a.shake,a.fall,d);
    const gather=ease(a.earth,a.tin,d)*(1-ease(a.tea,a.tea+.064,d));
    c.fillStyle='#f8fbf6';c.fillRect(0,0,1000,1414);
    c.drawImage(bg.canvas,-2,0,1004,1418);
    if(!page) {
      const z=.36+.096*ease(.34,a.shake,d);
      c.save();c.globalAlpha=ease(.189,.395,d);
      c.drawImage(family,1000-416*z,923-141*z,418*z,646*z);
      c.translate(1000-141*z,923+154*z);c.rotate(.048*gust);
      c.drawImage(foliage,-221*z,-286*z,362*z,298*z);c.restore();
    } else {
      // 树冠绕树干上端微摆，画面下半的手、衣袖、竹箩和孩子不参与。
      c.save();c.translate(812,782);c.rotate(.004*sin(t)+.037*gust);
      c.drawImage(foliage,-299,-390,488,400);c.restore();
    }
    const x=(page?207:637)-close*(page?54:104)+(page?58:31)*memory;
    const width=(page?871:590)*(1+.23*close);
    c.save();c.translate(x+width,-51+8*gust);c.rotate(-.008*sin(t*.8)-.047*gust);
    c.drawImage(bloomTip,-width,0,width,width*.485);c.restore();
    c.save();c.globalAlpha=close*.92;
    c.translate(page?832:909,161+68*close);
    c.scale(page?1.29:.978,page?1.29:.978);
    c.rotate(-.22+sin(t*.83)*.022);
    c.drawImage(bunch.canvas,-111,-92);
    c.drawImage(cluster.canvas,-111+43*open,-94-43*open);c.restore();

    // 先有受力的枝条，才有三层落花。每朵分配固定落点，回拖时仍走原来的路。
    const show=ease(a.grip,a.shake,d);
    const last=ease(a.home,1,d);
    for(let j=0;j<255&&show>0;j++) {
      const u=seed(7*j),v=seed(j+522),z=seed(3*j+6);
      const from=a.fall-.02+.061*z;
      const fall=mix(ease(from,a.shower+.022+.061*z+.024*v,d),ease(.22+.38*z,1.16+.09*v,last),last);
      const side=page?615+403*u:55+937*u;
      const sx=(page?271+773*u:239+882*u)+49*gust*(1-fall),sy=54+223*v;
      const xpos=mix(sx,side,fall)+sin(z*37+7*fall+t*.69)*36*sin(fall*3.14);
      const ypos=sy+(fall*.48+fall*fall*.52)*((page?1052:1075)+119*v-sy);
      const size=(4.4+z*z*12)*(1-.43*fall);
      const clear=page?xpos>633 || ypos<213:xpos>863||xpos<73||ypos<206;
      const rain=fly*ease(from-.012,from+.009,d);
      c.save();c.globalAlpha=show*(.23+.73*rain)*(clear?.99:.29)*Math.max(last,1-ease(a.earth,a.tin,d));
      c.translate(xpos,ypos);c.rotate(9*u+9*fall);
      c.scale(.47+.53*Math.abs(sin(z*31+fall*10)),1);
      c.drawImage(flower,-size/2,-size/2,size,size);
      c.restore();
    }
    if(gather>0&&presence>0){
      c.save();c.globalAlpha=presence*gather;
      c.translate(page?807:924,page?386+67*gather:1096-567*foot);
      c.scale(page?.96:.5,page?.96:.5);
      c.drawImage(box.canvas,-140,-131);
      if(d>a.tin) {
        const tea=ease(a.tin,a.tea,d);
        c.save();c.translate(94,52);c.scale(tea,tea);
        shape(c,'M-62 -20Q-56 47 0 42Q58 48 63 -20Z','#fffbe4','#628d83',2);
        dot(c,0,-20,63,22,'#fffced');dot(c,0,-19,55,17,'#b88c49');
        for(let j=0;j<9;j++) c.drawImage(flower,64*seed(j)-39,22*seed(j+31)-39,14,14);
        c.restore();
      }
      c.restore();
    }
  };
}
