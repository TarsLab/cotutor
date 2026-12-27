/**
 * 《繁星》在原画的一片星空下转过三个地方。庭院和后门立在地上，海上只让近处的船舷摇，
 * 水平线不跟着摇。结尾两行字下面是生字栏，星光在它上方收住。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, crown, dot, grain, leaf, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';

type Art = Extract<LandscapeDesign,{renderer:'stargaze'}>['art'];
const { sin, cos, PI } = Math;

function houses() {
  const c=layer(1300,382);
  // 屋瓦、窗格和院墙的不同亮度让人辨出里外两重屋檐。
  for (let i=0;i<10;i++) {
    const x=i*156-39, y=201+21*sin(i*22);
    c.fillStyle=i%2?'#45679a':'#374978'; c.fillRect(x,y,171,122);
    shape(c,`M${x-7} ${y}l47 -42 91 4 48 41Z`,'#304373');
    c.fillStyle='#ffdb98';
    if (i%3) for(let j=0;j<3;j++) c.fillRect(x+42+j*9,y+8,5,11);
  }
  c.fillStyle=wash(c,189,312,'#132750','#35517a','#9480a3');
  c.fillRect(0,161,302,216);
  shape(c,'M0 34Q152 127 358 116L317 160 294 166 292 190 0 176Z','#162850');
  for (let i=0;i<32;i++) {
    const x=i*11, y=40+81*(1-(1-x/344)**2);
    stroke(c,`M${x} ${y}l-34 ${.83*(164-y)}`,'#788da178',2);
    dot(c,x-34,164,5,4,'#7a96b0');
    dot(c,x-33,165,4,3,'#112141');
  }
  shape(c,'M0 31Q135 111 366 111L353 126Q124 124 0 47Z','#173152','#708da9',2);
  c.fillStyle='#23304d'; c.fillRect(234,178,27,156);
  light(c,156,224,111,'#ffd181c4','#ffab6700');
  c.fillStyle='#efc380'; c.fillRect(93,194,114,84);
  for(let i=0;i<9;i++) { c.fillStyle='#503e42'; c.fillRect(90+i*14,190,i%4?2:6,93); }
  for(let i=0;i<4;i++) c.fillRect(90,191+i*28,117,4);
  c.fillStyle='#56779a'; c.fillRect(297,226,1003,152);
  c.fillStyle='#213a60'; c.fillRect(286,218,1014,14);
  c.fillStyle='#a0b2ba'; c.fillRect(286,217,1014,2);
  const leaves=crown(238,['#497d82','#204b67','#162f50']);
  shape(c,'M985 327Q1039 106 791 96Q984 85 994 179L1077 93Q1007 155 1038 326Z','#14284b');
  for(let j=0;j<14;j++) {
    const r=100+125*seed(j+6);
    c.drawImage(leaves,825+287*seed(j)-r*.5,97+114*seed(j+3)-r*.67,r,r);
  }
  c.fillStyle=grain(c); c.fillRect(0,0,1300,380);
  return c.canvas;
}

function trellis() {
  const c=layer(1260,375);
  const plants=crown(128,['#619083','#367570','#2d5164']);
  for(let j=0;j<21;j++) c.drawImage(plants,60*j-28,165+seed(j)*55,152,87);
  c.fillStyle=wash(c,206,301,'#365a65','#152f55'); c.fillRect(0,221,1260,175);
  for(const x of [327,797,909]) {
    stroke(c,`M${x-36} 252l58 -151M${x+49} 253l-50 -148`,'#332c38',6);
    stroke(c,`M${x-35} 231q31 -11 23 -51t28 -55`,'#71a988',2.4);
    for(let i=0;i<24;i++) {
      const u=seed(8*i)*88;
      leaf(c,x-29+u*.47,212-u,12+18*seed(i),15,i%2?3.7:-.45,i%3?'#3d7b67':'#669b70');
    }
  }
  stroke(c,'M784 123L953 112','#523938',5);
  for(let i=0;i<140;i++) {
    const x=1250*seed(7*i), y=238+57*seed(i+2);
    for(let j=0;j<5;j++) leaf(c,x,y,14+17*seed(i+j),14,3.6+j*.59,j%2?'#6b9974':'#2c594f');
  }
  return c.canvas;
}

// 门以合页为轴，远端门边随转角向外缩短，门内的菜畦不跟着转。
function gate(c:Pen,opening:number) {
  for (const sign of [-1,1]) {
    c.save(); c.translate(500+sign*483,0); c.scale(-sign,1);
    const angle=opening*1.42, w=355*cos(angle)/(1+.28*sin(angle)), inset=37*sin(angle);
    c.fillStyle='#172645'; c.fillRect(-31,-5,49,363);
    shape(c,`M17 -14L${w} ${-6+inset}V${336-inset}L17 356Z`,wash(c,0,327,'#182845','#343551','#644838'),'#806049',3);
    for(let i=1;i<7;i++){
      const s=i/7, x=17+(w-17)*s;
      stroke(c,`M${x} -11V337`,i%2?'#0e24458a':'#ad774437',2);
    }
    for (const y of [38,226]) {
      shape(c,`M16 ${y}L${w} ${y+inset*(1-y/155)}v16L16 ${y+23}Z`,'#27273c','#94644288',1);
    }
    c.fillStyle='#916c52'; c.fillRect(w,-8+inset,12,338-2*inset);
    if (w>79) {
      dot(c,w-35,150,16*cos(angle),16,'#bf8b42');
      dot(c,w-35,150,12*cos(angle),12,'#332939');
    }
    c.restore();
  }
}

function rail(c:Pen,t:number,tilt:number) {
  c.save(); c.translate(470,269+tilt*7*sin(t*1.65));
  c.rotate(.006+tilt*.043*sin(t*1.37));
  c.fillStyle='#304262'; c.fillRect(-722,0,1423,151);
  for (let i=0;i<7;i++) {
    const x=236*i-631;
    c.fillStyle=wash(c,-62,1,'#a0bec7','#4c718f','#264563');
    c.fillRect(x,-63,15,73);
    stroke(c,`M${x} -34q118 32 236 0`,'#bfd5ca',3);
  }
  c.fillStyle=wash(c,-74,-59,'#c9e1e1','#7499b1','#294468');
  c.fillRect(-731,-74,1444,15);
  // 舷边缆索、系缆桩和救生圈。
  shape(c,'M328 78L382 -342 393 -342 370 78Z','#203e65','#bbc7c7',2);
  stroke(c,'M388 -239L122 -63 M388 -239L493 -28 M364 -124L235 -63','#bcceda',2.3);
  stroke(c,'M335 -177L421 -176 M360 -144L404 -144','#23324c',6);
  c.translate(-278,-53);
  dot(c,0,9,50,52,'#152f5070');
  for (let i=0;i<8;i++) {
    c.beginPath(); c.arc(0,0,40,i*PI/4,(i+1.02)*PI/4); c.lineWidth=16;
    c.strokeStyle=i%2?'#ed8155':'#e3debe'; c.stroke();
  }
  c.restore();
}

export function createStargazePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), scenery=layer(1160,353), court=houses(), plants=trellis();
  const fade=layer(1160,353), sky=layer(1160,353);
  sky.drawImage(ink,0,0,a.width,272,0,0,1160,370);
  const h=page?75:254;
  // 渐淡的边界属于原画。天空中心留下题名，左右能看到屋瓦、门框和桅杆。
  fade.fillStyle=wash(fade,0,h+39,'#fff','#fffffff5','#ffffffdf','#ffffff9b','#fff0');
  fade.fillRect(0,0,1160,h+39);
  fade.globalCompositeOperation='destination-out';
  fade.save(); fade.translate(593,page?153:131); fade.scale(page?3.8:1.76,1);
  light(fade,0,0,page?108:138,'#000000ef','#00000000');
  fade.restore();
  const corner=margin(658,335,.69);
  const paper=paperWash(1414,'#c5dcee','#f0f3fc','#fffefb','#f7f7f9','#d7e1f0');
  const render=(p:Pen,t:number,d:number)=>{
    const garden=ease(a.gate-.064,a.gate+.014,d), open=ease(a.gate,a.garden,d);
    const sea=ease(a.deck-.083,a.deck,d), rock=ease(a.deck+.051,a.rock,d)*(1-ease(a.rock,.992,d));
    const sleep=ease(a.dream,1,d);
    p.save(); p.translate(80,0);
    p.drawImage(sky.canvas,-68-75*d,-21+18*d);
    for (let i=0;i<113;i++) {
      const k=7*i, x=seed(k)*1140-1-95*d, y=seed(k+4)*203, s=seed(k+1);
      const f=sin(t*(1.07+s)+i*1.44);
      p.globalAlpha=.62+.29*f;
      if(i%4===0) light(p,x,y,8+9*s,'#fff8c4ae','#ffdd6000');
      dot(p,x,y,1+.87*s+.63*f,1+s,'#fcfeea');
      if(i%9===0) stroke(p,`M${x-5} ${y}h10m-5 -6v12`,'#e5f5fa',.87);
    }
    if(garden<1){
      p.globalAlpha=1-garden; p.drawImage(court,-46-378*d,0);
    }
    if(garden>0 && sea<1){
      p.globalAlpha=garden*(1-sea); p.drawImage(plants,-39-59*open,-6);
      gate(p,open);
    }
    if(sea>0){
      p.globalAlpha=sea;
      p.drawImage(ink,0,338,a.width,a.height-338,-118,153,1226,222);
      for (let i=0;i<85;i++) {
        const k=i*7, s=seed(k+4);
        dot(p,1094*seed(k)-54+16*sin(2*t+i),155+s*s*123,1+s*26,.5+1.1*s,'#c0edf57a');
      }
      rail(p,t,rock+.16*(1-sleep));
    }
    p.restore();
  };
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.drawImage(paper,0,0,1000,1414);
    render(scenery,t,d);
    scenery.save(); scenery.globalCompositeOperation='destination-in';
    scenery.drawImage(fade.canvas,0,0); scenery.restore();
    const dream=ease(a.dream,1,d);
    c.globalAlpha=presence*(1-dream*.31);
    c.drawImage(scenery.canvas,-80,0);
    c.globalAlpha=1;
    if(page) {
      c.fillStyle=wash(c,85,233,'#ffffff00','#fff'); c.fillRect(0,85,1000,161);
      return;
    }
    // 横屏读下半页时让星空从纸的下缘接上，注脚旁仍留出窄边。
    foot*=presence;
    if (foot>0) {
      c.save(); c.globalAlpha=foot*.96;
      c.translate(1000,1342); c.scale(-1,-1);
      c.drawImage(sky.canvas,-66,-47);
      c.fillStyle=wash(c,0,256,'#dae3f181','#e1e8f5f0','#edeffa'); c.fillRect(0,0,1000,321);
      c.restore();
      c.save(); c.beginPath(); c.rect(0,1099,1000,299); c.clip();
      c.globalAlpha=foot;
      const pane=corner.pen;
      pane.clearRect(0,0,658,335);
      pane.save(); pane.translate(68,-31);
      const yard=ease(a.gate-.06,a.gate,d), deck=ease(a.deck-.062,a.deck,d);
      if (yard<1) { pane.globalAlpha=1-yard; pane.drawImage(court,0,0); }
      if (yard>0 && deck<1) { pane.globalAlpha=yard*(1-deck); pane.drawImage(plants,-22,0); }
      if (deck>0) {
        pane.globalAlpha=deck; pane.translate(0,-14); rail(pane,t,ease(a.deck,a.rock,d)*(1-dream));
      }
      pane.restore();
      c.drawImage(corner.finish(),560,1183,443,189); c.restore();
    }
    const float=ease(a.rock,a.dream,d)*(1-dream*.86);
    for (let j=0;j<34;j++) {
      const x=seed(j+6)*1132-58+16*sin(t+j), y=361+seed(j)*952+18*cos(t*.7+j);
      c.globalAlpha=.27+float*.54;
      if (float>.04) light(c,x,y,6+7*seed(j+19),'#ffdf6879','#fffef000');
      dot(c,x,y,2+float,2+float,'#fff');
    }
    c.globalAlpha=1;
  };
}
