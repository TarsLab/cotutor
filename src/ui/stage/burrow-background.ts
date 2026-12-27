/**
 * 《蟋蟀的住宅》在原画的洞口把孩子缩小。沿同一条弯曲的土道向内投影，休息时转身，从触须上方看那丛草。
 * 随读先讲隧道又回到出口，横滑可以从头走一遍。正文旁只留草梢和土色，近景落在原图的位置。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';
import { antennae, cricket } from './burrow-cricket.ts';

type Art = Extract<LandscapeDesign,{renderer:'burrow'}>['art'];
const { sin, cos, PI } = Math;

// 固定的八片叶中，第二片向上，最左一片斜跨洞沿。转身后左右对换，仍能认出同一扇门。
const gate = [[-12,129,-108,15],[9,165,-16,17],[-9,104,-65,23],[4,147,59,16],[18,96,95,12],
  [-11,142,23,14],[8,92,66,21],[3,105,-27,21]];

function grass(c:Pen,x:number,y:number,h:number,bend:number,w:number) {
  const a = new Path2D(), tip = -h+.18*Math.abs(bend);
  a.moveTo(-w*.54,0);
  a.bezierCurveTo(-w*.65,-h*.43,bend*.38-w*.6,-h*.96,bend,tip);
  a.bezierCurveTo(bend*.49+w*.36,-h*.91,w*.7,-h*.51,w*.44,0);
  c.save(); c.translate(x,y);
  shape(c,a,wash(c,-h,0,'#e0df77','#89a542','#3e6c2a','#3e4c1d'),'#46592666',1);
  stroke(c,`M0 0 Q${-w*.11} ${-h*.65} ${bend*.6} ${tip*.96}`,'#f7ea9180',1.16);
  shape(c,`M${-w*.59} -6q${w*.28} 17 ${w*.38} 19q${w*.22} -5 ${w*.67} -19Z`,wash(c,-6,14,'#435022','#5a561b08'));
  c.restore();
}

function door(c:Pen,x:number,y:number,s:number,t:number,returning=false) {
  c.save(); c.translate(x,y); c.scale(returning?-s:s,s);
  dot(c,0,3,43,5,'#54391947');
  for (const [i,[a,b,u,w]] of gate.entries()) grass(c,a,1,b,u+6*sin(t*1.94+i*.35),w);
  for (let j=0;j<23;j++) {
    const u=57*(seed(j)-.5);
    dot(c,u,3+6*seed(j+9),2+7*seed(j+4),2.3,j%3?'#6f672faf':'#dac175d6',u*.053);
  }
  c.restore();
}

function field() {
  const c=layer(704,456);
  c.fillStyle=wash(c,0,456,'#9ad2dd','#fff4c2','#a7b547','#556930');
  c.fillRect(0,0,704,456);
  for (let i=0;i<530;i++) {
    const x=704*seed(i+61), y=280*seed(i)+101;
    dot(c,x,y,26*seed(i+8),17*seed(i+3),i%3?'#fffac43f':'#91ad5532');
  }
  for (let i=0;i<64;i++) {
    const h=80+155*seed(7*i+2);
    grass(c,seed(7*i)*710,296+seed(7*i+1)*67,h,177*(seed(i+31)-.5),5+seed(i+6)*12);
  }
  light(c,454,94,256,'#fffadb','#ffffd000');
  c.fillStyle=grain(c); c.fillRect(0,0,704,456);
  return c.canvas;
}

function earth() {
  const c=layer(608,412);
  c.fillStyle=wash(c,0,412,'#896134','#b68955','#dab57e','#f7dfae');
  c.fillRect(0,0,608,412);
  for (let i=0;i<2750;i++) {
    const k=9*i, x=seed(k)*608, y=seed(k+1)*412;
    const radius=.6+Math.pow(seed(k+2),4)*8;
    const angle=cos(k+8)*.77;
    dot(c,x,y,1.24*radius,radius*.74,i%4?'#5a381d3a':'#ffe7a861',angle);
    dot(c,x-1,y-radius*.34,radius*.86,radius*.3,'#fff1c944',angle);
  }
  c.fillStyle=grain(c); c.fillRect(0,0,608,412);
  return c.canvas;
}

function opening(x:number,y:number,w:number,h:number,turn:number) {
  const rim = new Path2D();
  for (let i=0;i<=72;i++) {
    const a=i*PI/36, r=1+.031*cos(5*a+turn)+.013*sin(17*a+3*turn)+.02*cos(7*a-turn);
    const xx=x+w*cos(a)*r+h*.095*sin(2*a), yy=y+h*Math.min(sin(a),.68+.36*(sin(a)-.68))*r;
    if (!i) rim.moveTo(xx,yy); else rim.lineTo(xx,yy);
  }
  rim.closePath();
  return rim;
}

// 向前移动视点，近处的弯道会遮挡深处的洞壁。洞深和宽度只按相对距离表现。
function tunnel(c:Pen, soil:HTMLCanvasElement, x:number,y:number,r:number,advance:number) {
  const lip= opening(x,y,r,r*.75,.8);
  c.save(); c.clip(lip);
  c.fillStyle='#412618'; c.fillRect(0,0,660,452);
  for (let i=0;i<10;i++) {
    const z=i*.41, project=1/(1+z*(.54+r/459)), size=r*project, f=z*project;
    const cx=x+f*Math.min(r*.22,211)*sin(.67*z+advance*2.94), cy=y-Math.min(35,r*.06)*f*cos(z+advance);
    const p=opening(cx,cy,size,size*.75,.8+.43*i+advance*.66);
    c.save(); c.clip(p);
    c.drawImage(soil,cx-size*1.22,cy-size*.9,size*2.44,size*1.74);
    c.fillStyle=wash(c,cy-size*.8,cy+size*.63,'#361e0fe1','#4f2e18a8','#46251431');
    c.fillRect(0,0,660,452);
    c.fillStyle=`rgba(47,25,18,${.19+.085*i-.098*advance})`;
    c.fillRect(0,0,660,452);
  }
  for (let i=0;i<11;i++) c.restore();
  if (r<320) stroke(c,lip,'#693b20ba',3);
}

function entrance(c:Pen,sky:HTMLCanvasElement,soil:HTMLCanvasElement,t:number,d:number,a:Art) {
  const find=ease(.07,a.door,d), platform=ease(a.door,a.terrace,d);
  const inside=ease(a.terrace,a.chamber,d), approach=ease(a.terrace,a.bend,d);
  const x=368-42*find-68*platform+29*inside, y=204-17*platform+47*inside;
  const r=44+find*35+platform*55+454*approach;
  c.drawImage(sky,-12-21*find,0,704,456);
  if (approach<.8) {
    const bank=new Path2D();
    bank.moveTo(-10,460);
    for (let i=-6;i<681;i+=7) {
      const h=1.43*r-21, height=y-h+Math.min(112,(i-x)**2/(r*12))+sin(i*.12)*3+cos(i*.03)*7;
      bank.lineTo(i,height);
    }
    bank.lineTo(676,460); bank.closePath();
    c.save(); c.clip(bank);
    c.drawImage(soil,-120-120*platform,-48-48*platform,810+222*platform,506+54*platform);
    c.restore();
  }
  tunnel(c,soil,x,y,r,inside);
  const ledge=y+.56*r, floor=1-ease(.38,.63,d);
  if (floor>0) {
    c.save(); c.globalAlpha=floor;
    shape(c,`M${x-.79*r} ${ledge}Q${x} ${ledge-7} ${x+.82*r} ${ledge-3}L${x+331} 467H-39Z`,
      wash(c,ledge,444,'#8c5b32','#cd9961','#e8c38e','#ecd69e'));
    for (let i=0;i<110;i++) {
      const z=seed(i+44), sw=seed(7*i+2)*3+.5;
      dot(c,x+(seed(7*i)-.45)*(1.55*r+326*z),ledge+z*179,sw*1.87,sw*.57,i%3?'#7d4b283d':'#ffefba98',-.09);
    }
    for (let i=0;i<41;i++) {
      const sign=i%2?-1:1, k=7*i;
      const u=x+sign*(.9+seed(k)*4.96)*r;
      if (u< -193 || u>840) continue;
      const h=(.8+seed(k+2)*1.87)*r;
      const root=ledge+seed(k+1)*66;
      dot(c,u,root,r*.26,r*.058,'#57401d34');
      grass(c,u,root,h,sign*r*(.02+seed(k+3)*1.66)+7*sin(i+t*1.8),r*(.08+seed(i)*.084));
      grass(c,u,root-1,h*.69,-sign*r*.35+7*sin(i+t),r*.075);
    }
    door(c,x+r*(.46+.55*platform),ledge+19,.77+find*.42+.6*platform,t);
    const appear=ease(.145,a.door,d)*(1-ease(a.terrace,.497,d));
    if (appear>0) {
      c.save(); c.globalAlpha*=appear; c.translate(x+15+61*platform,ledge+47);
      c.scale(.63+platform*.3,.63+platform*.3);
      cricket(c,t,0,0,0,ease(.33,.389,d)); c.restore();
    }
    c.restore();
  }
}

function back(c:Pen,sky:HTMLCanvasElement,soil:HTMLCanvasElement,t:number,turn:number,toss:number) {
  const r=116+71*turn, x=600-271*turn, y=161+48*turn;
  c.drawImage(soil,0,0,660,452);
  c.fillStyle=wash(c,0,446,'#321d14f5','#4a2714d7','#6c3b1cc9','#69452169');
  c.fillRect(0,0,660,452);
  for (let j=2;j>=0;j--) {
    const w=r+j*55;
    const arch=opening(x-22*j,y+17*j,w,.766*w,.7+.6*j);
    shape(c,arch,wash(c,y-w*.72,y+w*.63,'#6d422c','#a97541','#edc484'),'#d1a0616f',2.8);
    if (j===0) {
      c.save(); c.clip(arch);
      c.drawImage(sky,x-468+91*turn,y-218,748,463);
      light(c,x+54,y-55,232,'#fffefe96','#fff5d300');
      shape(c,`M0 ${y+35}Q256 ${y+68} 680 ${y+46}V452H0Z`,wash(c,y+45,y+142,'#fde5a2','#e8c692','#b0834c'));
      for (let k=0;k<130;k++) {
        const xx=seed(k+6)*520+110, yy=y+59+seed(k)*62;
        dot(c,xx,yy,1+5*seed(k+7),1.6,k%3?'#a26e3948':'#fff0c5');
      }
      door(c,x-r*.47,y+r*.54,1.52,t,true);
      if (toss>0) for(let i=0;i<18;i++) {
        const f=(t*1.41+seed(i+3)*.24)%1;
        dot(c,x-72+f*(93+171*seed(i)),y+137-f*(1-f)*seed(i+71)*386,
          1+4*seed(i+3),3,i%3?'#835331':'#b6803b',i+f*9);
      }
      c.restore();
    }
  }
  light(c,x-44,y+55,r*1.5,'#fffbd92c','#ffdd9900');
  c.save(); c.globalAlpha=ease(.36,.94,turn);
  antennae(c,t);
  c.restore();
}

export function createBurrowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), sky=field(), soil=earth();
  const image=margin(660,452,.53), p=image.pen;
  const paper=paperWash(1414,'#fffcf0','#fffefb','#fffdf6','#f6f5de');
  const sand=paperWash(1414,'#f4e4c6','#fffaf1','#fffdf7','#f0ddbe');
  const speck=grain(p), entranceLayer=layer(660,452);
  return (time:number,t:number,d:number,manual:boolean,_presence=1,foot=0) => {
    const find=ease(.087,.216,d), near=ease(.21,.512,d);
    const turn=ease(a.push,a.look,d), tools=ease(a.chamber,a.dig,d)*(1-ease(a.push,a.look,d));
    const inside=ease(.354,.607,d)*(1-.68*turn);
    c.drawImage(paper,0,0,1000,1414);
    c.globalAlpha=inside; c.drawImage(sand,0,0,1000,1414);
    const edge=page===2?194:1361;
    if (page===2) {
      c.globalAlpha=1; c.fillStyle=wash(c,0,195,'#ffffff00','#fff'); c.fillRect(0,0,1000,196);
    }
    // 远景延伸到空白处，主景的所有颜色都由画笔自身给出，字层不加底。
    c.globalAlpha=.078*(1-inside);
    c.drawImage(sky,-225-175*near,edge-914-142*near,1432+425*near,1130+265*near);
    c.globalAlpha=.064*inside;
    c.drawImage(soil,-262-165*near,edge-1190,1634,1236);
    c.globalAlpha=.34*(1-inside);
    for (let j=0;j<2;j++) {
      c.save(); if (j) { c.translate(1000,0); c.scale(-1,1); }
      for(let i=0;i<9;i++) {
        const u=i*5.4+13*d;
        grass(c,u-16,edge-37*i,178+143*seed(i+4),32+6*sin(t*2+i)+52*seed(48+i),9+17*seed(53+i));
      }
      c.restore();
    }
    c.globalAlpha=1;
    if (page===2) {
      // 最后两行和旁批共页，接着上页画向门外落下的土粒，不再另画一只蟋蟀。
      const toss=manual?turn:ease(84.8,85.21,time);
      for (let j=0;j<21;j++) {
        const v=(t*.93+seed(5*j+1))%1, x=909+v*seed(j+1)*82;
        dot(c,x,143+seed(j+7)*21-toss*327*v*(1-v)*seed(j+9),1.6+seed(j)*3,2.16,
          j%3?'#a37348bc':'#cd985d8b',j+v*8);
      }
      return;
    }
    p.clearRect(0,0,660,452);
    if (find<1) {
      const r=1.46+find*1.68+d*2.1;
      p.drawImage(ink,351-198*r,223-142*r,a.width*r,a.height*r);
      grass(p,124-98*find,376,326,81+11*sin(t*1.7),19);
      grass(p,576+92*find,319,249,-101+8*sin(t*1.5),18);
    }
    if (find>0) {
      p.save(); p.globalAlpha=find;
      // 入口和弯道在同一视点下投影。原图拉近到门口时再接上土壁。
      if (find<1) {
        const g=entranceLayer;
        g.clearRect(0,0,660,452); entrance(g,sky,soil,t,d,a);
        p.drawImage(g.canvas,0,0);
      } else if (turn<1) entrance(p,sky,soil,t,d,a);
      p.restore();
    }
    if (tools>0) {
      p.save(); p.globalAlpha=tools;
      light(p,339,228,300,'#ffcf77c9','#eda64000');
      p.translate(218,219);
      shape(p,'M-117 106Q121 72 479 86L499 249H-132Z',wash(p,94,210,'#be8b52','#976335','#693519'));
      p.translate(142-38*ease(a.dig,a.push,d),-3); p.scale(2.15,2.15);
      const v=ease(a.dig,a.push,d);
      cricket(p,t,1-ease(.14,.48,v),ease(.08,.36,v)*(1-ease(.44,.71,v)),ease(.45,.81,v),0);
      p.restore();
    }
    if (turn>0) {
      p.save(); p.globalAlpha=ease(0,.67,turn);
      back(entranceLayer,sky,soil,t,turn,manual?0:ease(84.74,85.12,time));
      p.drawImage(entranceLayer.canvas,0,0); p.restore();
    }
    if (!manual && time>=30 && time<31.17) {
      p.save(); p.globalAlpha=.75*ease(30,30.21,time)*(1-ease(30.78,31.16,time));
      for(let i=0;i<59;i++) {
        const h=(t*2.45+seed(i+23))%1;
        stroke(p,`M${seed(i)*664-62*h} ${h*356}l-4 16`,'#e8f9fb',1.8);
      }
      p.restore();
    }
    p.fillStyle=speck; p.fillRect(0,0,660,452);
    const vignette=image.finish();
    const show=(x:number,y:number,w:number,h:number,alpha=1)=>{
      if (alpha<=0) return;
      c.globalAlpha=alpha;
      c.drawImage(vignette,x-w/2,y-h/2,w,h); c.globalAlpha=1;
    };
    if (page===0) {
      show(853,156,445,270,1-foot);
      show(861,1276,333,209,foot);
    } else if (page===1) {
      // 横屏读“后足”只剩右下角一小块空地。把挖土的足和脚下的泥一起收进来。
      // 再往前，正文占满整行时，移到右侧窄空地。
      const side=ease(.69,.88,foot);
      show(748+26*foot,1118-184*foot,617-331*foot,425-234*foot,1-side);
      show(931,345,224,159,side*.72);
    }
  };
}
