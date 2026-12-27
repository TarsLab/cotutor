/**
 * 《慈母情深》。低梁下的排灯按进深错开。三次回望取原画的机台、背影和眼睛，
 * 不改人物表情。近机的轮、针和布在喊声后停下，背景的机台始终按自己的节奏转。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'sewing'}>['art'];
const {sin,cos,PI}=Math;
const line='#423c31',skin='#ebc3a1';

function shade() {
  const c=layer(236,234);
  const g=c.createRadialGradient(117,87,8,117,110,110);
  g.addColorStop(0,'#ffedacb2');g.addColorStop(1,'#ffdd8400');
  dot(c,117,113,111,111,g);
  dot(c,117,92,14,21,'#fff4cf');
  shape(c,'M68 87 L99 64 L106 49 H130 L137 64 L168 87Q115 102 68 87Z',wash(c,52,93,'#346657','#97bc92','#518364'),line,2);
  stroke(c,'M106 61L88 83 M78 88Q119 95 158 88','#b8d4ab',2.5);
  stroke(c,'M109 53V30H128V52M109 38H127 M109 45H127',line,3);
  return c.canvas;
}

function station() {
  const c=layer(374,275);
  shape(c,'M38 160L75 102H323L369 160L357 176H43Z','#a88461',line,2);
  for(const x of [65,300]){
    shape(c,`M${x} 169v95h18v-95Z`,'#624a38',line);
    stroke(c,`M${x+5} 174v85`,'#d8ac78',2);
  }
  shape(c,'M37 160L78 108H323L368 160Z','#decaac',line,2);
  shape(c,'M87 115V44Q86 29 107 31L259 30Q289 31 286 69L284 133H205L211 82Q213 71 154 72Q126 72 119 91L118 115Z',
   wash(c,28,133,'#131b1e','#424744','#202525'),line,2);
  shape(c,'M197 131H293L301 141L187 140Z','#222d2e',line);
  stroke(c,'M105 102L106 49Q107 41 119 43L252 42Q271 40 269 61V123','#bf9853',2);
  dot(c,248,80,16,14,'#c5a271');dot(c,248,80,11,9,'#333633');
  stroke(c,'M93 113V132L105 135M236 30V4','#241f1b',3);
  shape(c,'M225 10H248V27H225Z','#c0905c',line,2);
  stroke(c,'M226 11L127 16L106 55L105 120','#efe6d4',1.8);
  for(let i=0;i<9;i++)stroke(c,`M${221+i*4} 111v12`,'#a8aaa7',1);
  stroke(c,'M86 174L192 259H286L302 165 M77 262H314 M89 204H306',line,4);
  return c.canvas;
}

function sew(p:Pen,table:HTMLCanvasElement,phase:number) {
  p.save();p.translate(-190,-153);
  p.drawImage(table,0,0);
  const dx=3*sin(phase*.57);
  p.save();p.translate(dx,0);
  shape(p,'M9 134Q55 127 80 137L170 133L177 153Q128 154 129 181L140 230L60 243Q70 192 25 165Z','#e9e6d5','#7f7866',2);
  stroke(p,'M31 147L130 140M101 169L88 229M126 153Q110 171 116 208','#aea58c',2);
  stroke(p,'M40 150L93 141','#77695d',1.7);
  p.restore();
  stroke(p,`M109 112V${130+11*cos(phase)}`,'#262b29',2.1);
  p.save();p.translate(307,69);p.scale(.8,1);p.rotate(phase*.5);
  p.beginPath();p.arc(0,0,39,0,PI*2);p.strokeStyle='#343a34';p.lineWidth=7;p.stroke();
  for(let j=0;j<7;j++) {p.rotate(PI*2/7);stroke(p,'M0 0H38','#303634',3);}
  dot(p,0,0,8,8,line);dot(p,0,0,4,4,'#b7a587');p.restore();
  p.restore();
}

// 纸卷不写面额，递到小手里才收指。袖口、虎口、掌纹和折痕分开落笔。
function offer(p:Pen,show:number,give:number) {
  p.save();p.translate(28+35*give,17*give);
  p.save();p.globalAlpha*=give;
  shape(p,'M-200 111L-119 67Q-101 36 -66 28L-25 0Q-12 -2 -19 11L-40 29L-2 18 Q24 19 8 40L-38 74Q-83 88 -116 118L-178 180Z','#f1c6a2','#825039',2);
  stroke(p,'M-17 35L-55 55M-7 31L-35 50M-122 89Q-99 81 -90 71','#a06c48',1.6);
  shape(p,'M-227 116Q-190 95 -168 90L-146 152L-214 184Q-211 133 -227 116Z',
    wash(p,91,171,'#dbe4dd','#fffefa'),'#b2ae9d',1.6);
  stroke(p,'M-182 99L-160 156M-201 118L-175 127','#ccc6b5',2);
  p.restore();
  p.translate(43-64*give,22-25*show+35*give);
  p.save();p.translate(48*give,-12*give);
  shape(p,'M204 -36L105 -44L72 -58Q58 -65 28 -58L-34 -42Q-46 -31 -31 -29L-6 -33Q-31 -15 -5 7L80 22L220 37Z',skin,'#845c46',2.1);
  shape(p,'M122 -68Q102 -31 113 24L261 63L246 -95Z','#e5dfcd','#544838',2);
  stroke(p,'M136 -72Q112 -41 128 26 M157 -42L235 -60 M180 -18L212 -5','#8a8070',1.9);
  p.restore();
  for(let j=0;j<4;j++){
    p.save();p.translate(-32,-10);p.rotate(-.22-j*.13*show);
    shape(p,'M-49 -32L-21 -27L4 -30L21 -27L44 -29L55 -23L61 29L15 26L-18 29L-50 25Z',j%2?'#cbb78a':'#aaad87','#695e48',1.9);
    stroke(p,'M-38 -19L32 -22L42 17L-37 17Z M-11 -25L-6 -2L-17 25','#796b4f',1.7);
    dot(p,9,-3,13,11,'#8c835f');dot(p,10,-3,9,8,'#d4c59c');p.restore();
  }
  p.translate(46*give,-11*give);
  for(let j=0;j<3;j++){
    p.save();p.translate(-3+14*j,11-2*j);p.rotate(.11*j);
    shape(p,'M30 11Q-11 34 -15 14L-12 -6Q-6 -17 3 -11L3 6L21 -3L48 -4',skin,'#88553e',1.7);
    stroke(p,'M-9 3l5 -3M-9 8l4 -2','#8c5c44',1.2);
    p.restore();
  }
  shape(p,'M96 -45Q67 -57 42 -45L8 -39L-25 -27Q-39 -16 -22 -7L16 -12Q36 -4 61 -23',skin,'#744630',2);
  stroke(p,'M-22 -22L-12 -24L-7 -14L-19 -11M5 -31L10 -21M10 -30L14 -23 M43 -32l12 -5M73 -33l11 -9','#9c654c',1.6);
  p.restore();
}

export function createSewingPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas),lamp=shade(),table=station(),paper=grain(c);
  const lower=softEdge(560,337,[[0,0],[.35,1],[.78,1],[1,0]],[[0,0],[.18,1],[1,1]]);
  const top=softEdge(1000,242,[[0,1],[.51,1],[1,0]]);
  top.reserve(397,130,442,197,.12,.73);
  const strip=softEdge(441,983,[[0,1],[.89,1],[1,0]]);
  const fabric=softEdge(735,1059,[[0,1],[1,1]],[[0,.14],[.13,.8],[.41,1],[1,1]]);
  fabric.pen.drawImage(ink,0,0);
  const art=fabric.finish();
  let cycle=0,last=0;
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0) => {
    const rows=.32*ease(.035,a.door,d)+.68*ease(a.door,a.rows,d);
    const approach=.5*ease(a.rows,a.lamp,d)+.5*ease(a.lamp,a.call,d);
    const pause=ease(.318,a.call,d),turn=ease(a.back,a.turn,d),eyes=ease(a.turn,a.eyes,d);
    const hand=ease(.588,a.roll,d)*(1-ease(a.palm,.776,d)),pass=ease(.703,a.palm,d);
    const sit=ease(.758,a.sit,d),bend=ease(a.sit,a.bend,d),lean=ease(a.bend,a.lean,d),resume=ease(a.lean,a.sew,d);
    const finish=ease(.907,a.book,d);
    const run=rows*(1-pause+resume)*(1-finish);
    // 近机停在当时的相位，重启不会跳到另一格，离屏的时间不补转。
    cycle+=Math.max(0,Math.min(t-last,.09))*run*19;last=t;
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    if(i===1) {
      c.drawImage(art,0,0,1000,1415);
      // 取景沿画的右栏从孩子移向机后的背影，再向上取原画的眼睛。
      // 始终是同一块连续的纸，不把另一张脸叠在人物身上。
      const walk=ease(.224,.317,d)*(1-ease(.563,.631,d));
      if(walk>0) {
        const straight=ease(a.call,a.back,d);
        const frameWidth=mix(324,213,walk)-49*straight*walk-33*eyes*walk;
        const topY=walk*mix(119+78*straight,23-22*eyes,turn);
        const leftX=411+walk*(1-straight)*(1-approach)*78;
        const p=strip.pen;
        p.drawImage(ink,leftX,topY,frameWidth,frameWidth*983/441,0,0,441,983);
        c.drawImage(strip.finish(),559,0);
      }
      // 灯光只照在机板上。纸上的批注、口罩和人物的眼神留在原位。
      c.save();c.globalCompositeOperation='screen';c.globalAlpha=.19+.28*pause;
      dot(c,327,1231,103,34,'#fff3cf');c.restore();
    } else if(!i) {
      const p=top.pen;
      p.clearRect(0,0,1000,242);
      p.fillStyle=wash(p,0,217,'#665643','#baa993','#fff9e7');p.fillRect(0,0,1000,242);
      for(let j=0;j<8;j++){
        const x=650+j*53-145*rows;
        stroke(p,`M${x} 0l-94 139`,'#3f342c66',12);
      }
      for(let j=0;j<4;j++) {
        const x=716+j*(61+31*rows)-47*approach,y=85+j*26,z=.39+.17*j+.13*rows;
        stroke(p,`M${x} -1V${y}`,line,2);
        p.drawImage(lamp,x-118*z,y-88*z,236*z,234*z);
      }
      c.save();c.globalAlpha=(.12+.88*rows)*(1-finish);c.drawImage(top.finish(),0,0);c.restore();
      const q=lower.pen;
      q.clearRect(0,0,560,337);q.fillStyle=wash(q,0,320,'#a5957a','#f4dcaf','#efe1c4');
      q.fillRect(0,0,560,337);
      for(let j=0;j<10;j++){
        const v=Math.pow(.8,9-j),z=.125+.61*v;
        q.save();q.translate(367+(j%2?-1:1)*v*(273+103*rows)-125*approach,117+116*v);
        q.scale(z,z);sew(q,table,t*15.3+j*2.18);
        stroke(q,'M-31 -290V-163',line,3);
        q.drawImage(lamp,-119,-221,192,194);q.restore();
      }
      c.save();c.globalAlpha=rows*(1-finish);
      c.drawImage(lower.finish(),583,967,421,297);c.restore();
    } else {
      const p=top.pen;
      p.clearRect(0,0,1000,242);
      p.fillStyle=wash(p,0,242,'#cebba5','#faf1df','#fff');p.fillRect(0,0,1000,242);
      c.save();c.globalAlpha=i===3?.21:.73;c.drawImage(top.finish(),0,0);c.restore();
    }
    if(i===2) {
      const z=.68+.078*sit+.101*bend+.126*lean;
      c.save();c.globalAlpha=(1-hand)*(1-finish)*(1-foot);c.translate(831-35*bend,116+20*sit);c.scale(z,z);
      sew(c,table,cycle);
      stroke(c,'M-59 -290V-126',line,2.5);
      c.drawImage(lamp,-157,-207,183,184);c.restore();
      if(foot>0) {
        c.save();c.globalAlpha=foot*(1-finish)*(1-hand);c.translate(841-41*bend,1080+3*sit);
        const k=.271+.063*lean;
        c.scale(k,k);sew(c,table,cycle);c.restore();
      }
    }
    if(hand>0&&i!==3) {
      const hands=(x:number,y:number,s:number,opacity:number) => {
        c.save();c.globalAlpha=hand*opacity;c.translate(x,y);c.scale(s,s);
        offer(c,ease(.599,.683,d),pass);c.restore();
      };
      if(i===2) {
        hands(754,376,.81,1-foot);
        hands(799,1071,.389,foot);
      } else hands(811,i===1?585:1106,.607,presence);
    }
    if(finish>0&&i===3){
      c.save();c.globalAlpha=finish;c.translate(833,249);c.rotate(-.12+.23*finish);
      shape(c,'M-119 -37L-6 -21L108 -41V40L0 54L-119 43Z','#808c77',line,1.5);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        shape(c,'M0 -27Q56 -62 103 -45L107 30Q52 21 0 47Z','#fbf0d9','#957659',2);
        stroke(c,'M3 43Q50 13 94 21','#d1b984',2);c.restore();
      }
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i===3?313:1413);
  };
}
