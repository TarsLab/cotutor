/**
 * 《长城》在页眉沿山脊入画，转上城墙后接到步行视角，末段从一块条石回望。
 * 山色、云、敌楼都取自课后题照片。原照片仍完整留在题下，供孩子对着图讲。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, paperWash, seed, stroke, wash, type Pen } from './scene-watercolor.ts';
import { margin } from './scene-margin.ts';
import { walk } from './rampart-walk.ts';

type Art = Extract<LandscapeDesign,{renderer:'rampart'}>['art'];
const { sin, cos } = Math;

function ridges(ink:HTMLImageElement,a:Art) {
  const tower=cut(ink,172,156,151,121,
    'M1 117L6 43 33 43 32 26 66 3 136 31 126 35 126 46 146 49 147 100 114 111 105 115Z');
  const hills=layer(1467,347);
  hills.drawImage(ink,402,84,a.width-402,214,0,0,734,347);
  hills.translate(1467,0); hills.scale(-1,1);
  hills.drawImage(ink,402,84,a.width-402,214,0,0,734,347);
  hills.resetTransform();
  hills.fillStyle=wash(hills,16,346,'#dcf5faad','#c1e8eb5c','#f3d59655'); hills.fillRect(0,0,1467,347);
  const slope=layer(1328,334);
  for(let i=0;i<3;i++) {
    const line=(x:number)=>143+54*i+37*sin(x*.012+i)+13*cos(x*.027)+8*sin(x*.042);
    slope.beginPath(); slope.moveTo(0,344);
    for (let x=0;x<1340;x+=5) slope.lineTo(x,line(x));
    slope.lineTo(1340,345); slope.closePath();
    slope.fillStyle=wash(slope,120+44*i,344,['#42727f','#678476','#495e56'][i],'#ad9675'); slope.fill();
    for(let j=0;j<1272;j++) {
      const x=seed(j+98*i)*1338;
      dot(slope,x,line(x)+81*seed(j+33),2+8*seed(j+72),1+5*seed(j+6),j%2?'#c7894357':'#7b36233d');
    }
  }
  return {tower,hills:hills.canvas,slope:slope.canvas};
}

function ridge(c:Pen,tower:HTMLCanvasElement,rise:number) {
  const line='M-40 119Q45 77 132 129T294 156C418 144 429 238 527 206S695 112 765 149C804 168 752 203 865 213S1013 270 1131 279';
  const outline=new Path2D(line);
  c.save(); c.translate(755,154); c.scale(1+.9*rise,1+.73*rise); c.translate(-755,-154);
  const highland=new Path2D(line+'V360H-42Z');
  c.fillStyle=wash(c,94,345,'#5b8a87','#667456','#aa7549'); c.fill(highland);
  c.save(); c.clip(highland);
  for(let i=0;i<238;i++) {
    const x=1050*seed(i*7), y=100+158*seed(i+7);
    dot(c,x,y,6+12*seed(i+2),2+6*seed(i),i%3?'#ac834d61':'#6e462a4e',.41);
  }
  c.restore();
  stroke(c,outline,'#554a46',16);
  c.translate(0,-4); stroke(c,outline,'#d8bfa0',12);
  c.translate(0,-2); stroke(c,outline,'#897663',6);
  c.setLineDash([5,3]); c.translate(0,-3); stroke(c,outline,'#fff1d6',2.9);
  c.setLineDash([]);
  for(const [x,y,w] of [[145,136,23],[304,155,32],[470,203,41],[624,164,44],[757,146,58],[920,221,83]]) {
    c.drawImage(tower,x-w*.5,y-w*.71,w,w*.79);
  }
  c.restore();
}

export function createRampartPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), {tower,hills,slope}=ridges(ink,a), p=layer(1100,332);
  const edge=margin(800,366,.68), paper=paperWash(1414,'#d1edf7','#f4fbfc','#fffeff','#fffcf6','#ebeadb');
  const grainy=grain(p);
  const scene=(t:number,d:number)=>{
    p.fillStyle='#d3edf5'; p.fillRect(0,0,1100,332);
    const close=ease(.042,a.climb,d)*(1-ease(a.stone+.065,1,d));
    const enter=ease(a.climb-.061,a.climb+.027,d)*(1-ease(a.ridge-.019,a.ridge+.041,d));
    const turn=ease(a.stone+.07,1,d);
    const sideways=ease(a.bricks,a.hole,d)*(1-ease(a.look,a.tower,d));
    p.drawImage(hills,-76-135*sideways-96*close-46*turn+8*sin(t*.26),-32,1477,377);
    p.drawImage(slope,-72-134*close-119*turn,23-33*sideways-16*turn,1383,342);
    if(enter<1) {
      p.save(); p.globalAlpha=1-enter;
      // 回望时敌楼已在另一段山脊上，近山比身后的远山移动得多。
      p.translate(-212*turn,-20*turn); ridge(p,tower,close+.53*turn); p.restore();
    }
    if(enter>0) {
      p.save(); p.globalAlpha=enter;
      walk(p,tower,d,a);
      p.restore();
    }
    if (turn>0) {
      p.globalAlpha=.42*turn;
      p.fillStyle=wash(p,24,260,'#fff4d7','#fdc59580','#c5784400'); p.fillRect(0,0,1100,332);
      p.globalAlpha=1;
    }
    p.fillStyle=grainy; p.fillRect(0,0,1100,334);
  };
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.drawImage(paper,0,0,1000,1414);
    scene(t,d);
    if (!page && foot>0) {
      const m=edge.pen;
      m.clearRect(0,0,800,366);
      m.drawImage(p.canvas,300,0,800,332,0,18,800,332);
      c.globalAlpha=foot*presence;
      c.drawImage(edge.finish(),509,1090,537,252);
      c.globalAlpha=1;
    }
    p.save(); p.globalCompositeOperation='destination-in';
    const mask=p.createLinearGradient(0,0,1100,0);
    const tones=page?['#ffffffc4','#ffffff1b','#ffffff19','#ffffff21','#ffffffdc']:
      ['#ffffffe0','#ffffff9e','#ffffff1b','#ffffffed','#fff'];
    for(const [i,k] of [0,.23,.47,.635,1].entries()) mask.addColorStop(k,tones[i]);
    p.fillStyle=mask; p.fillRect(0,0,1100,332);
    p.fillStyle=wash(p,page?115:192,page?289:287,'#fff','#ffffffdb','#fff0');
    p.fillRect(0,0,1100,332); p.restore();
    c.globalAlpha=presence;
    c.drawImage(p.canvas,-27,0);
    c.globalAlpha=1;
    if(page) {
      c.fillStyle=wash(c,145,299,'#ffffff00','#fff'); c.fillRect(0,145,1000,161);
    } else {
      c.globalAlpha=.10;
      c.drawImage(slope,-52-134*d,905,1244,469); c.globalAlpha=1;
    }
  };
}
