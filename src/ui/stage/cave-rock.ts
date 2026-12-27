/**
 * 双龙洞的岩顶和内洞。用原图岩纹给轮廓着色，进洞时让不同深度的石棱从视野上方经过。
 * 提灯照到哪里，就只显出那一段钟乳和石纹，不给两道蜿蜒的石脉画眼睛和爪子。
 */
import { ease, layer } from './garden-art.ts';
import { dot, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';

const { sin, cos } = Math;

function splinter(c: Pen, x: number, y: number, w: number, h: number, tone: string) {
  const p='M'+(x-w)+' '+y+'l'+(.88*w)+' '+(.96*h)+'l'+(.47*w)+' '+(-.11*h)+'l'+(.68*w)+' '+(-.87*h)+'Z';
  shape(c,p,tone);
  shape(c,'M'+x+' '+y+'l'+(-.15*w)+' '+(.94*h)+'l'+(-.75*w)+' '+(-.91*h)+'Z','#121b2391');
  stroke(c,'M'+(x+.32*w)+' '+(y+.8*h)+'l'+(.26*w)+' '+(-.48*h),'#f6cea142',1.5);
}

/** 所有拱口共用水面处的消失点 (600, 360)。近处的顶低，洞口两边依次从眼前移到身后。 */
export function vault(ink: HTMLImageElement, id: number) {
  const c=layer(1200,580), hole=new Path2D();
  const roof=(q:number) => 375 - (199+6*id)*Math.sqrt(Math.max(0,1-q*q)) +
    11*cos(8*q-id)+12*sin(15*q+id*3)+3*cos(71*q+id);
  const rock=new Path2D();
  rock.rect(0,0,1200,580);
  hole.moveTo(72,613);
  for(let k=-68;k<=68;k++) {
    const q=k/68;
    hole.lineTo(600+394*q,roof(q)+seed(k+id)*12);
  }
  hole.lineTo(1130,613); hole.closePath();
  rock.addPath(hole);
  c.save(); c.clip(rock,'evenodd');
  c.fillStyle=wash(c,0,462,'#111d24','#585456','#716453','#2a3634');
  c.fillRect(0,0,1200,583);
  for(let j=0;j<385;j++){
    const x=1240*seed(j+id*67), y=612*seed(j+328), w=32+129*seed(j+180);
    const a=x<410?-.57:x>824?.58:.16*sin(j);
    c.save(); c.translate(x,y); c.rotate(a); c.scale(w,w*(.29+.54*seed(j+547)));
    shape(c,'M-.7 -.1L-.33 -.72L.38 -.33L.81 .06L.45 .69L-.21 .54Z',
      ['#1624316e','#9683715b','#91745757','#2c3032a1','#968e7377'][j%5]);
    shape(c,'M-.67 -.11L.09 -.21L.42 .66L-.21 .53Z','#0b172b32');
    stroke(c,'M-.19 .54L.45 .69L.81 .06','#edcc973f',.018);
    c.restore();
  }
  // 洞外树梢止于原图 y=75，取上方纯石纹和左右岩壁。
  c.globalAlpha=.38;
  for(let k=0;k<6;k++) {
    c.save(); c.translate(0,k*96+(k%2)*96); c.scale(1,k%2?-1:1);
    c.drawImage(ink,0,0,714,72,0,0,1200,97);
    c.restore();
  }
  c.globalAlpha=1;
  c.fillStyle=wash(c,0,523,'#15212f77','#4c48421c','#1726328e'); c.fillRect(0,0,1200,580);
  c.restore();
  for(let j=0;j<76;j++){
    const q=seed(j+3*id)*1.94-.97, h=11+62*seed(j+88);
    splinter(c,600+394*q,roof(q)-18,6+16*seed(j),h,'#61554a');
  }
  // 远拱在视口内时沿石缝消失，石面不露矩形的四条边。
  c.globalCompositeOperation='destination-in';
  const edge=c.createLinearGradient(0,0,1200,0);
  for (const [at,k] of [[0,0],[.079,.4],[.164,1],[.835,1],[.922,.4],[1,0]]) edge.addColorStop(at,'rgba(0,0,0,'+k+')');
  c.fillStyle=edge; c.fillRect(0,0,1200,580);
  const depth=c.createLinearGradient(0,0,0,580);
  for(const [at,k] of [[0,0],[.14,.56],[.28,1],[.76,1],[1,0]]) depth.addColorStop(at,'rgba(0,0,0,'+k+')');
  c.fillStyle=depth; c.fillRect(0,0,1200,580);
  return c.canvas;
}

function crystalWall() {
  const c=layer(1190,484);
  c.fillStyle=wash(c,0,453,'#373135','#705539','#51433e','#413e35');
  c.fillRect(0,0,1190,484);
  for(let k=0;k<226;k++) {
    const x=1190*seed(31*k), y=116*seed(31*k+1);
    const h=56+177*seed(k+98);
    const w=4+22*seed(k+3);
    splinter(c,x,y,w,h,['#efca8a','#995c3d','#8b8269','#907967'][k%4]);
    splinter(c,x+9,469,w*1.47,-h*.74,'#917247');
  }
  for(let j=0;j<2;j++) {
    const x0=369+28*j, y0=115+47*j;
    const p=new Path2D();
    for(let k=0;k<115;k++) {
      const x=3.15*k, y=y0+24*sin(x*.027+j*1.66)+14*sin(x*.045+j)+4*seed(k);
      p.lineTo(x0+x,y);
      if(k%2) splinter(c,x+x0,y,7,12+27*seed(89+k),j?'#648174':'#c28c45');
    }
    stroke(c,p,'#382e2eaf',27); stroke(c,p,j?'#48685e':'#a77139',19);
    c.translate(0,-6); stroke(c,p,j?'#83b0a0':'#edc26f',9); stroke(c,p,'#faecc385',2.4); c.translate(0,6);
  }
  for(let k=0;k<300;k++) dot(c,1190*seed(k+21),417*seed(k),1.8,4,'#f9e0a65c');
  return c.canvas;
}

/** 回程从孔隙望向外洞。先露一线天光，水面碎光伸到船头后，岩顶才退到身后。 */
export function outwardLight(c:Pen,ink:HTMLImageElement,t:number,travel:number) {
  const x=550-19*travel, y=287+29*travel, k=.19+.86*travel*travel;
  c.save();
  c.globalAlpha=ease(.05,.19,travel);
  light(c,x,y,159+253*travel,'#ffedaa81','#cbddc800');
  c.save();
  c.translate(x,y);
  const height=.38+.62*travel;
  c.scale(k,k*height);
  c.clip(new Path2D('M-397 0L-351 -113L-318 -117L-248 -165L-97 -211L-48 -182L113 -203L229 -158L325 -143L395 0Z'));
  c.scale(1,1/height);
  c.drawImage(ink,82,99,498,164,-444,-289,896,295);
  c.fillStyle=wash(c,-211,0,'#fff3ae27','#f5ffcb60','#fff8c327');
  c.fillRect(-405,-217,822,218);
  c.restore();
  for(let j=0;j<115;j++) {
    const v=seed(j+13), u=(seed(j*31)+.3*t)%1;
    const dx=(2*v-1)*(328+134*u)*k+13*sin(j+t*2);
    dot(c,x+dx,y+u*u*142,1+k*(19-7*v),.6+1.8*u,j%3?'#f9f2b8b6':'#a3ca849e');
  }
  c.restore();
}

export function gasLight() {
  const rock=crystalWall(), beam=layer(504,467);
  const g=beam.createRadialGradient(252,231,0,252,231,228);
  g.addColorStop(0,'#fff'); g.addColorStop(.49,'#fffd'); g.addColorStop(.83,'#fff2'); g.addColorStop(1,'#fff0');
  return (c:Pen,t:number,amount:number,raise:number,turn:number,away:number) => {
    if(amount<=0) return;
    const x=608+61*sin(turn*5)-116*turn, y=336-205*raise+74*turn;
    const dx=3*sin(t*1.7), dy=2*cos(t*1.39);
    beam.clearRect(0,0,504,467);
    beam.drawImage(rock,252-x+65-90*turn,231-y);
    beam.save(); beam.globalCompositeOperation='destination-in';
    beam.fillStyle=g; beam.fillRect(0,0,504,467); beam.restore();
    const r=amount*(.72-.26*away+.012*cos(t*2.9));
    c.save(); c.globalAlpha*=amount;
    c.drawImage(beam.canvas,x+dx-252*r,y+dy-231*r,504*r,467*r);
    light(c,x+dx,y+dy,273*r,'#ffc55a59','#f5853500');
    const u=x+57+dx, v=mix(347,224,raise)+dy+18*turn;
    light(c,u,v,97*r,'#ffdb89b4','#ffa23e00');
    c.save(); c.translate(u,v); c.scale(.82,.82);
    stroke(c,'M-14 0Q-18 -63 0 -61Q18 -63 14 0','#d7b980',2);
    shape(c,'M-16 22L-12 12L-13 -21L-18 -23L-11 -34H10L18 -23L13 -21L12 12L16 22Z','#2c2824','#bd9557',1.2);
    dot(c,0,-4,12,18,'#ffda7c'); dot(c,0,-3,8,13,'#fffde1');
    stroke(c,'M-9 -24V14M9 -24V14','#604422',2.5);
    c.restore();
    for(let k=0;k<69;k++){
      const v=seed(k+30), a=seed(k)*2-1;
      dot(c,u+a*(35+69*v)+8*sin(k+t*1.6),383+v*136,4+15*seed(k+55),1.3,'#ffce7599');
    }
    c.restore();
  };
}
