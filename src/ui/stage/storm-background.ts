/**
 * 《雷雨》原页。课本里的雨丝已经印在屋顶和树上，晴时按同一屋脊和山墙补一幅干景。
 * 画面、风和声场都看滑杆的位置，停读后仍能把同一扇窗前后的景色来回比较。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, crown, cut, dot, grain, leaf, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'storm' }>['art'];
const { sin, cos, PI } = Math;

function cottage(c: Pen, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  shape(c,'M10 46H146L183 25L216 47V99H10Z',wash(c,43,102,'#abb5af','#fffce6','#e3dec6'),'#6f8382a8');
  shape(c,'M147 46L184 24L217 43V100H146Z','#fdffeeb8','#65766b7d');
  shape(c,'M0 46Q24 31 41 2H194Q196 21 222 44L186 24L141 46Z',
    wash(c,0,48,'#6d8e91','#a9bbb9','#647f85'),'#486070');
  for (let k=0; k<8; k++) {
    const yy=4+k*5;
    stroke(c,'M'+(42-4*k)+' '+yy+'h'+(148-k*1.5),'#45596861',1);
  }
  for (let k=0; k<15; k++) {
    c.save(); c.translate(44+k*9.4,3);
    stroke(c,'M0 0Q-13 31 -34 42','#e9fcfb62',1.5);
    c.restore();
  }
  stroke(c,'M-2 44Q70 48 139 44L185 22L221 42 M39 3Q108 6 194 2','#384e55bb',3);
  for (const x of [31,98,185]) {
    c.fillStyle='#688288'; c.fillRect(x,59,21,23);
    c.fillStyle='#455e68'; c.fillRect(x+2,61,17,17);
    c.fillStyle='#fee6a5ab'; c.fillRect(x+3,62,6,14);
    c.fillStyle='#f3e6bd'; c.fillRect(x-1,81,23,2);
  }
  c.restore();
}

// 三层树冠围住原画中的白墙灰瓦，塘边留出映天的一道水面。
function dryTown() {
  const c=layer(1200,354);
  c.scale(1.6,1.6);
  const far=crown(160,['#c8d7a0','#92b291','#638888']);
  const near=crown(180,['#a7c466','#77a060','#346b52']);
  for(let k=0;k<24;k++) {
    const w=74+seed(k+24)*58, y=62+28*sin(.32*k)+26*seed(k);
    c.globalAlpha=.3+seed(k+8)*.32;
    c.drawImage(far,k*32-44,y,w,w);
  }
  c.globalAlpha=1;
  c.fillStyle=wash(c,131,221,'#7b9a7600','#6e965b','#bbcb82');
  c.fillRect(0,131,750,90);
  for(let k=0;k<17;k++) c.drawImage(near,k*46-20,97+seed(k+4)*31,116,102);
  cottage(c,-8,115,.53); cottage(c,58,119,.46);
  cottage(c,128,120,.39); cottage(c,396,108,.8);
  c.drawImage(near,215,108,119,92);
  c.drawImage(near,535,100,107,125);
  c.drawImage(near,544,75,221,188);
  const hill=wash(c,145,219,'#c3d99100','#e3eac6','#a9c883');
  shape(c,'M0 139Q207 188 348 144L467 221H0Z',hill);
  return c.canvas;
}

function spray() {
  const b=layer(301,330);
  b.lineCap='round';
  stroke(b,'M248 337 Q247 235 196 176 L147 110 M218 213 Q192 194 98 181','#48544c',8);
  stroke(b,'M261 335 Q211 224 264 125 M235 275 Q249 239 300 200','#616441',6);
  const leaves=crown(210,['#acc958','#75a34f','#2d7357']);
  for(let k=0;k<11;k++) b.drawImage(leaves,8+k*19,51+51*cos(k*.42),141,129);
  for (let k=0;k<54;k++) {
    const x=48+236*seed(k), y=146+56*cos(x/57)+76*seed(71+k);
    leaf(b,x,y,16+seed(k+2)*16,9+seed(k+10)*8, k*.81,k%3?'#387446aa':'#bfd362cc');
  }
  return b.canvas;
}

function web() {
  const p=layer(224,230);
  p.translate(101,115);
  const point=(i:number,r:number)=> {
    const t=i*PI/6;
    return [r*(83+seed(i)*15)*cos(t),r*(82+seed(i)*21)*sin(t)] as const;
  };
  for(let k=0;k<2;k++) {
    p.lineWidth=k?1:2.4;p.strokeStyle=k?'#fffef6db':'#546d725e';
    p.beginPath();
    for(let i=0;i<12;i++) {
      p.moveTo(0,0);p.lineTo(...point(i,1.15));
      for(let j=1;j<=7;j++) {
        const r=j/7;
        p.moveTo(...point(i,r));
        const [x,y]=point(i+.5,r*.82);
        p.quadraticCurveTo(x,y+2,...point((i+1)%12,r));
      }
    }
    p.stroke();
  }
  return p.canvas;
}

function spider(c:Pen, drop:number, swing:number, alpha:number, dew:number) {
  c.save();c.translate(848,141);
  c.rotate(swing*.12);
  for (let i=0;i<14 && dew>0;i++) {
    const t=i*PI/6, r=24+seed(i)*56;
    dot(c,cos(t)*r,sin(t)*r,2,2.8,'rgba(255,255,253,'+dew+')');
  }
  c.globalAlpha=alpha;
  const y=drop*175, x=16*swing*drop;
  stroke(c,'M0 0 L'+x+' '+y,'#617782b0',1.7);
  c.translate(x,y);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    stroke(c,'M2 -3L14 -15L21 -12M6 -2L19 -8L24 -2M5 3L19 7L20 14M5 5L12 14L11 19','#483e33',2);
    c.restore();
  }
  dot(c,0,-3,9,10,'#352d2d');dot(c,0,7,7,6,'#493b35');
  dot(c,-2,-5,4,6,'#a06238');dot(c,-3,-7,2,2,'#f5d591');
  c.restore();
}

function arch() {
  const p=layer(900,223);
  for (const [i,color] of ['#ee7864','#f5a65d','#ffdb68','#8fcb75','#5ec3c9','#77a3db','#ab8aca'].entries()){
    p.beginPath();
    p.arc(450,577,558-6*i,3.87,5.55);
    p.lineWidth=8; p.strokeStyle=color; p.stroke();
  }
  p.globalCompositeOperation='destination-in';
  p.fillStyle=wash(p,60,205,'#fff','#fffd','#fff0');p.fillRect(0,0,900,223);
  return p.canvas;
}

export function createStormPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, art:Art) {
  const c=brush(canvas), paper=grain(c);
  const storm=cut(ink,0,0,716,381), lightning=cut(ink,0,381,715,318);
  const town=dryTown(), tree=spray(), silk=web(), rainbow=arch();
  const clouds=layer(1430,310);
  for(let j=0;j<160;j++) {
    const x=seed(j)*1430, y=seed(j+302)*104+23*cos(x*.01);
    const g=clouds.createRadialGradient(x,y,10,x,y,144);
    g.addColorStop(0,j%5?'#46617e45':'#f1f8fc35'); g.addColorStop(1,'#acc6d500');
    clouds.fillStyle=g;clouds.fillRect(x-146,y-146,292,292);
  }
  return (_time:number, t:number, d:number) => {
    const wind=ease(art.wind,art.drop,d)*(1-ease(.36,.72,d));
    const rain=ease(art.rain,.52,d)*(1-ease(.54,art.clear,d));
    const dark=.62+.38*ease(0,.11,d)-ease(.54,art.clear+.04,d);
    const sun=ease(art.clear,art.rainbow,d);
    const bow=ease(art.rainbow,art.rainbow+(art.return-art.rainbow)*.45,d);
    const back=ease(art.return,art.return+(1-art.return)*.37,d);
    const down=(d-art.drop)/(art.rain-art.drop);
    const drop=ease(0,.41,down)*(1-back);
    const sway=sin(3.38*t)+.45*sin(6.51*t);
    const puff=wind*sway;
    const bright=ease(.45,1,down)*(1-ease(.41,.59,d));
    c.fillStyle='#fffefa';c.fillRect(0,0,1000,1414);
    c.fillStyle=wash(c,0,385,'#97d4f3','#deeff6','#fffefa00');c.fillRect(0,0,1000,390);
    c.globalAlpha=dark;
    c.fillStyle=wash(c,0,470,'#63809d','#c0d9e6','#f6fafc00');c.fillRect(0,0,1000,480);
    c.drawImage(clouds.canvas,-206+124*sin(.14*t)+35*d,-129+127*dark);
    c.drawImage(clouds.canvas,-180+98*cos(.19*t),-152+103*dark);
    c.globalAlpha=bright;
    c.globalCompositeOperation='multiply';
    c.drawImage(lightning,0,0,1000,445);
    c.globalCompositeOperation='source-over';
    c.globalAlpha=bright*(.75+.2*cos(1.6*t));
    stroke(c,'M102 -4 L128 39 L111 84 L151 64 L176 114 L266 126 L293 161 M141 73L205 83L236 57 L259 68','#ffffffcf',4);
    c.globalAlpha=sun;
    const g=c.createRadialGradient(149,117,28,149,117,132);
    g.addColorStop(0,'#fff2af');g.addColorStop(1,'#fff1b800');c.fillStyle=g;c.fillRect(0,0,282,250);
    dot(c,149,117,40,40,'#ffdb75');
    c.globalAlpha=bow*.73;
    c.drawImage(rainbow,51,32,766,243);
    c.globalAlpha=1;
    c.drawImage(silk,747+2*puff,26);
    stroke(c,'M925 -15Q883 66 780 71 M1008 183 Q941 185 937 54','#584e34',4);
    for(let k=0;k<22;k++) {
      const right=k>10,x=right?964+(k-16)*4:798+k*13,y=right?42+(k-10)*14:65-k*5;
      leaf(c,x,y,47+seed(k)*30,18+seed(k+1)*22,k*3.5+puff*.36,k%2?'#619032':'#49794a');
    }
    spider(c,drop,puff,1-ease(.36,.53,down)+back,back);
    // 房子与树之间的空间要能被雨幕遮住。原画只在落雨时叠入，退雨时露出相同的屋檐。
    c.fillStyle=wash(c,1020,1414,'#cee5e500','#dceeee','#83adb9');c.fillRect(0,1020,1000,398);
    c.drawImage(town,-14,1038,1044,289);
    c.globalAlpha=.55*dark;
    c.fillStyle=wash(c,1030,1370,'#69889b00','#7691a4','#506c84');c.fillRect(0,1030,1000,350);
    c.globalAlpha=Math.min(1,rain*1.55);
    c.drawImage(storm,-8,805,1016,540);
    c.globalAlpha=1;
    const water=1318-41*ease(.34,.79,d);
    c.save();c.translate(1023,1343);c.rotate(puff*.061);
    c.globalAlpha=1-.46*rain;c.drawImage(tree,-282,-298,286,318);c.restore();
    c.fillStyle=wash(c,water-4,1420,'#45858f','#a7ccd2','#81b9ba');
    c.save();
    const bank=new Path2D('M-10 1322 Q345 1325 538 1293 T1020 1266V1416H-10Z');
    c.clip(bank);c.fillRect(0,water,1000,1416-water);
    for(let k=0;k<78;k++) {
      const x=seed(k)*992+7*sin(t*.68+k),y=water+2+seed(k+124)*88;
      dot(c,x,y,3+seed(k+5)*26,.5+seed(k+201),k%5?'#fefff566':'#46869366');
    }
    c.restore();
    // 远雨先盖住山和房屋，近雨经原字背后滑过。无频闪，雷光缓升缓落。
    if (rain>0) {
      c.globalAlpha=rain*.78;
      c.fillStyle=wash(c,0,1414,'#99b7d1ad','#d2e3eca3','#d7e5efb8','#b9ceddd4','#c6dbea');
      c.fillRect(0,0,1000,1414);
      for (let k=0;k<3;k++) {
        const speed=540+k*323, dx=13+17*k;
        c.beginPath();
        for(let j=0;j<140+130*rain;j++){
          const y=(seed(j+k*321)*1550+t*speed)%1550-100;
          const x=(1320*seed(j+407+k*317)+y*.29)%1320-150;
          c.moveTo(x,y);c.lineTo(x+dx,y+dx*2.98);
        }
        c.globalAlpha=rain*(.25+.09*k);c.lineWidth=.8+.4*k;
        c.strokeStyle=k===1?'#668aa485':'#fff'; c.stroke();
      }
      c.globalAlpha=rain;
      for(let i=0;i<23;i++) ring(c,1000*seed(35+i),water+48*seed(i),32,6,t*1.32+seed(i+55),'#fff');
    }
    c.globalAlpha=1;
    for(let i=0;i<12;i++) {
      const x=772+seed(i+5)*239, y=1318+seed(i)*49;
      leaf(c,x,y,38+seed(i+2)*79,5+seed(i)*10,-2.32+seed(i)*1.03+puff*.23,i%2?'#4c825a':'#789b4e');
    }
    if(back) {
      const y=1306+2*sin(t*2), throat=1+Math.pow(.5+.5*sin(4*t),5)*6;
      c.globalAlpha=back;
      ring(c,727,y+4,68,10,t*.53,'#ffffff');
      dot(c,730,y+3,55,10,'#699a49');
      dot(c,730,y-11,25,13,'#609741');dot(c,730,y-7,18,5+throat,'#d0df89');
      for(const x of [717,743]) {
        dot(c,x,y-22,9,10,'#49824d');dot(c,x,y-23,6,7,'#fffdec');dot(c,x-2,y-24,3.5,4,'#1f3532');
      }
    }
    c.globalAlpha=.82;c.fillStyle=paper;c.fillRect(0,0,1000,1414);c.globalAlpha=1;
  };
}
