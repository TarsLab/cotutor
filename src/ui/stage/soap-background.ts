/**
 * 《肥皂泡》在廊下固定竹管，镜头跟着一只泡离开管口，轻扇和急扇给出两种不同的薄膜形变。
 * 屋檐保留原画。球面的反光和色带沿切线移动，散开只剩几滴水，末段另起一串小泡。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'soap'}>['art'];
const { sin, cos, PI }=Math;
const colors=['#fffaaa','#f88cad','#b68fea','#9adafe','#70f0e3','#fff9bc'];

function film(c:Pen,x:number,y:number,r:number,t:number,s=1,shake=0) {
  if (r<1) return;
  c.save();c.translate(x,y);c.rotate(.08*sin(t)+shake*.16*sin(18*t));
  // 气泡拉长时横向收窄。内圈接近全透明，彩色薄膜集中在球边和背光处。
  c.scale(r/Math.sqrt(s),r*s);
  const rim=new Path2D();
  for(let j=0;j<=76;j++){
    const a=j*PI/38, q=1+shake*(.041*sin(3*a+12*t)+.033*cos(4*a-6*t));
    rim.lineTo(q*cos(a),q*sin(a));
  }
  rim.closePath();
  const radial=c.createRadialGradient(-.09,-.07,.04,0,0,1.025);
  radial.addColorStop(0,'#fff7fa02');radial.addColorStop(.6,'#a4daed14');radial.addColorStop(.85,'#8b88bf50');
  radial.addColorStop(.939,'#25598068');radial.addColorStop(.975,'#fffcf4d9');radial.addColorStop(1,'#bb83be32');
  shape(c,rim,radial,'#4967758f',.014);
  c.clip(rim);
  const arc=(a:number,b:number,rr:number,w:number,color:string)=>{
    c.beginPath();c.arc(0,0,rr,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  };
  for(let j=0;j<6;j++){
    const a=PI*j/3+t*.51+.2*cos(t+j);
    arc(a,a+.96,.918-.04*cos(j+t),.072+.072*sin(.94*t+j),colors[j]+'af');
    arc(a+.26,a+.8,.765,.043,colors[(j+2)%6]+'68');
  }
  c.rotate(.19*sin(t*.9));
  arc(3.56,4.68,.781,.065,'#ffffffcc');arc(.55,1.75,.89,.038,'#fafef5e5');
  shape(c,'M-.92 .26Q-.48 .65 -.23 .42Q.39 .76 .92 .24Q.43 1.13 -.26 .85Q-.78 .73 -.92 .26Z','#92d9f44d');
  dot(c,-.39,-.598,.19,.094,'#fffdf4e8',-.43);dot(c,-.59,-.4,.048,.043,'#fff');
  dot(c,.42,.65,.1,.05,'#fff5bada',-.7);c.restore();
}

function sky(c:Pen,x:number,y:number,t:number,p:number) {
  c.save();c.translate(x,y);
  c.fillStyle=wash(c,0,231,'#6a8fba','#d2c1d6','#fbd59f','#90c3d2');c.fillRect(0,0,1000,286);
  dot(c,743-p*542,77,33,33,'#fff7c9');
  for(let j=0;j<71;j++)dot(c,1000*seed(j),seed(j+74)*108,1.2+1.5*seed(j+121),1.4,'#fffde8cd');
  for(let k=0;k<3;k++){
    const ridge=new Path2D();
    ridge.moveTo(0,290);
    for(let i=0;i<=101;i++){
      const u=i*.11+p*(1.4+k)*2;
      ridge.lineTo(i*10,154+20*k+(12+17*sin(u*2.7))*cos(u)+16*sin(u*2));
    }
    ridge.lineTo(1010,290);
    c.fillStyle=['#9098ac83','#6c929f88','#558990a3'][k];c.fill(ridge);
  }
  for(let j=0;j<60;j++)dot(c,1000*seed(j+29),203+29*seed(j+4),2+15*seed(j)*(.6+.4*sin(t+j)),1,'#ffecbecf');
  c.restore();
}

export function createSoapPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number,bottom:number) {
  const c=brush(canvas),paper=grain(c), roof=cut(ink,686,0,714,209,undefined,true);
  const court=cut(ink,0,248,543,499);
  // 原画管口已经有一串小泡。先补齐小泡后面的门板，再让新泡沿原竹管起飞。
  const wall=court.getContext('2d')!;
  wall.save();wall.beginPath();wall.ellipse(360,207,25,17,-.3,0,2*PI);wall.clip();
  wall.drawImage(ink,332,476,54,35,332,190,56,35);wall.restore();
  stroke(wall,'M353 207L387 202','#996835',4);stroke(wall,'M352 206L387 201','#e5b765',1.6);
  return (time:number,t:number,d:number,manual:boolean,_presence=1,foot=0)=>{
    const dream=manual?0:ease(...a.dream,time), rise=ease(a.lift,.394,d);
    const rush=ease(.595,a.stretch,d);
    const split=ease(a.small-.016,.556,d);
    const stretch=ease(a.stretch-.069,a.burst-.087,d);
    const tremble=ease(.795,.892,d);
    const burst=ease(a.burst-.012,a.burst+.025,d);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const x=page?540:630,y=page?167:882;
    if(page) {
      c.save();c.globalAlpha=1-ease(.12,.47,dream);
      c.drawImage(roof,-4,-7,1008,296);c.restore();
      if(dream>0) {
        c.save();c.globalAlpha=ease(0,.47,dream);
        sky(c,0,0,t,dream);c.restore();
        c.fillStyle=wash(c,0,78,'#fdf9eecc','#fff0');c.fillRect(0,0,1000,79);
      }
      c.fillStyle=wash(c,213,294,'#fff0','#fff');c.fillRect(0,213,1000,84);
    } else {
      c.drawImage(ink,0,0,686,248,20,9,958,346);
      c.drawImage(court,114,580,798,734);
      if(!manual && time>3.9 && time<12) {
        c.save();c.globalAlpha=.49*ease(3.9,4.88,time)*(1-ease(8.5,12,time));
        for(let j=0;j<51;j++){
          const y=812+(t*213+241*seed(j+61))%233;
          stroke(c,`M${289+255*seed(j)} ${y}l-2 15`,'#87acb5',1.21);
        }
        c.restore();
      }
    }
    const radius=mix(7,76,ease(0,a.lift,d));
    const cx=page ? x-131*rise+68*rush : x-radius-182*rise+40*rush;
    const cy=y-(page?26:103)*rise+27*rush+(6*rise+tremble*5)*cos(2*t);
    const sway=sin(1.58*t)*9*rise;
    if(dream>0){
      for(let j=0;j<7;j++){
        const u=seed(j)*.72+dream*.84+.057*sin(t+j);
        film(c,995-729*u,y-23+58*sin(4*u+2*j)+8*cos(t+j),21+36*seed(j+2),t+j,1);
      }
    } else {
      if(split>0 && rush<1){
        c.save();c.globalAlpha=1-ease(.535,.636,d);
        for(let j=0;j<3;j++){
          const a=(j-1)*2.15-1.49;
          film(c,cx+sway+split*131*cos(a),cy+split*(page?65:78)*sin(a),mix(18,49,split),t+.75*j);
        }
        c.restore();
      }
      c.save();c.globalAlpha=(1-ease(.03,.64,split)*(1-ease(.564,.64,d)))*(1-burst);
      film(c,cx+sway,cy,radius*(1+.09*rush-.166*stretch),t*(1+1.54*tremble),1+.58*stretch,tremble);
      c.restore();
      if(burst>0 && d<1) {
        const step=ease(a.burst-.009,1,d);
        c.save();c.globalAlpha=(1-step)*burst;
        for(let j=0;j<29;j++){
          const a=2*PI*seed(j+25),r=61+38*step;
          dot(c,cx+cos(a)*r,cy+sin(a)*r*1.49+step*step*217*seed(j+4),2.4,3+step*4,'#8eceea',a*.08);
        }
        c.restore();
      }
    }
    if(page && foot>0 && (dream>0 || d<a.burst)){
      // 横屏读到页中时，页眉小泡从侧边延续，正文的中轴留空。
      c.save();c.globalAlpha=foot;
      for(const s of [-1,1]){
        const x=s>0?946:58;
        for(let j=0;j<3;j++)film(c,x+9*sin(t+j),441+343*j+31*cos(t*.75+s*j),
          28+12*cos(j+s),t+j,1+(dream?0:stretch*.48),dream?0:tremble);
      }
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,bottom);
  };
}
