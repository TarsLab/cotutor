/**
 * 《望天门山》只画同页下方这首诗。江面上的视点随船前进，山脚位置用同一个消失点投影，
 * 近岸比远山更快退向页边。原画里的小帆船从日光下显现，帆和倒影随水一起起伏。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'tianmen'}>['art'];
const { sin, cos, PI } = Math;

// 山口的一面。山脊沿折线落笔，纹理、侧锋和松树在建景时画好，推进时不会重新随机生成。
function ridge(right:boolean, near:boolean) {
  const p=layer(648,372);
  p.scale(1.2,1.2);
  p.lineCap='round';
  const keys=right
    ? [[0,147],[63,116],[114,135],[200,67],[235,85],[312,17],[362,46],[375,79],[409,68],[450,81],[472,147],[474,193],[521,273]]
    : [[0,107],[69,81],[84,103],[128,54],[169,93],[232,28],[286,65],[318,128],[356,103],[390,74],[428,79],[455,146],[460,199],[493,240],[521,264]];
  const height=(x:number)=>{
    const i=keys.findIndex(k=>k[0]>x);
    if(i<=0)return 273;
    const [x0,y0]=keys[i-1], [x1,y1]=keys[i];
    return mix(y0,y1,(x-x0)/(x1-x0))+3*sin(x*.18)+3*cos(x*.35)+2.7*sin(x*1.21);
  };
  const top=new Path2D();
  top.moveTo(0,height(0));
  for(let x=2;x<=520;x+=2)top.lineTo(x,height(x)+seed(x)*4);
  const stone=new Path2D(top);
  stone.lineTo(526,282); stone.lineTo(0,291); stone.closePath();
  const sky=near?'#356966':'#83a5a1';
  shape(p,stone,wash(p,28,282,sky,near?'#618878':'#86a8a8',near?'#9db497':'#acc6bf','#c2d6c7'));
  p.save(); p.clip(stone);
  for(let j=0;j<68;j++){
    const x=seed(j*20+1)*520,y=height(x)-12+seed(11*j)*58;
    const w=15+seed(j*8)*58, h=69+seed(j*23)*156, bend=25+seed(j*5)*59;
    const patch=new Path2D();
    patch.moveTo(x,y);
    patch.bezierCurveTo(x+15,y+29,x-6,y+55,x+bend,y+h);
    patch.lineTo(x-w/2,y+h-11); patch.lineTo(x-w,y+h*.5);
    patch.lineTo(x-12,y-18);
    shape(p,patch,['#eef4be40','#1b586b36','#16485829','#ebf8dd2d','#37674635'][j%5]);
    for(let k=0;k<6;k++){
      const u=x-3*k+8*seed(11*k+j),v=y+29*seed(22*k+7*j),end=v+(h*.94)*seed(13*k+j+1);
      const crack=new Path2D();
      crack.moveTo(u,v);
      for(let q=v+5;q<end;q+=4.8) {
        const t=(q-v)/h;
        crack.lineTo(u+t*t*bend-7*sin(7*t)+seed(3*q+k)*4,q);
      }
      stroke(p,crack,k%3?'#1a3e502f':'#fbfff557',.7+1.3*seed(k+j));
    }
  }
  for(let j=0;j<1060;j++) {
    const x=seed(j*6)*523,y=seed(j*6+1)*282;
    dot(p,x,y,4+seed(j*6+2)*12,1+seed(j*6+3)*7,j%2?'#1a495016':'#faf6d31f',2*seed(j));
  }
  p.fillStyle=wash(p,139,289,'#ecf2df00','#eff7e934','#fcfdfbb5');
  p.fillRect(0,141,540,153); p.restore();
  for(let i=0;i<149;i++){
    const x=seed(9*i)*465, y=height(x)+5+seed(19*i)*34, h=4+seed(i+7)*16;
    if(i%4===0) stroke(p,'M'+x+' '+y+'l-1 '+(-h),sky,1.45);
    for(let k=0;k<7;k++) {
      const b=7*i+k;
      dot(p,x+10*seed(b)-5,y-h*seed(b+8),1+seed(b+7)*6,1+seed(b)*2.9,
        ['#153f45ac','#2b5d59ab','#608566ba','#89a269ce'][b%4],(seed(b+16)-.5)*.8);
    }
  }
  for(let i=0;i<48;i++)dot(p,seed(i)*470,275+11*seed(i+10),seed(i+7)*56,1.1,'#506b716b');
  return p.canvas;
}

// 水到山脚回旋。泡沫沿着逐渐扩大的螺线流走，水的相位不跟着手势倒转。
function eddy(c:Pen,x:number,y:number,t:number,d:number) {
  c.save(); c.translate(x,y); c.scale(.8+d*.38,.24+d*.09);
  for(let j=0;j<22;j++){
    const r=13+5.7*j, a=t*(.53+18/r)+j*4.12;
    const foam=new Path2D();
    for(let k=0;k<14;k++){
      const b=a+k*.106, z=r+1.36*k;
      const X=cos(b)*z-9*sin(b*2),Y=sin(b)*z;
      if(!k)foam.moveTo(X,Y); else foam.lineTo(X,Y);
    }
    stroke(c,foam,j%3?'#fffef1cf':'#3c828970',2.1+seed(j)*2.6);
  }
  c.restore();
}

function prow(c:Pen,x:number,y:number,lean:number) {
  c.save(); c.translate(x,y); c.rotate(lean);
  shape(c,'M-162 161Q-121 76 -13 1Q-6 -5 9 -1Q104 69 164 161Z',
    wash(c,0,156,'#90734d','#ccae76','#b88e5b','#927250'),'#57493c',3);
  for(let i=-5;i<6;i++){
    const u=i*28;
    stroke(c,'M'+(u*.11)+' 12L'+u+' 167','#56432f87',1.76);
    stroke(c,'M'+(u*.11-2)+' 12L'+(u-2)+' 162','#ffe2ad93',.9);
    for(let j=0;j<4;j++){
      const a=35+seed(i*21+j)*97;
      dot(c,u*(a+13)/175+3*j,a,1.1,13*seed(i*4+j),'#61442f42',-u/168);
    }
  }
  for(const side of [1,-1]) {
    c.save(); c.scale(side,1);
    shape(c,'M-1 -6Q99 49 169 161L146 161Q95 72 -2 7Z','#6c5142','#4b4537',2);
    stroke(c,'M0 -5Q89 45 164 157','#e1c18b',5);
    c.restore();
  }
  dot(c,4,68,37,6,'#56423155',-.05);
  shape(c,'M-11 30L-10 66Q-1 74 12 66L12 30Z','#6a5443','#483a2f',1.5);
  dot(c,.5,30,12,4,'#dec697');
  for(let i=0;i<3;i++)
    stroke(c,'M-13 '+(47+i*4)+'q12 5 26 0','#ebcd93',3);
  stroke(c,'M12 49Q34 68 85 79T132 158','#6f593e',6);
  stroke(c,'M12 48Q34 67 85 78T132 157','#d7bb88',3.6);
  c.restore();
}

export function createTianmenPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas),paper=grain(c);
  const sail=liftPaper(cut(ink,38,779,59,40),177,241);
  const strand=liftPaper(cut(ink,0,913,472,133),177,243);
  // 同页两首诗接缝处是原画里山坡的余墨。顺着它收笔，避免从中间裁平。
  const seam=cut(ink,0,610,746,52);
  const p=seam.getContext('2d')!;
  p.globalCompositeOperation='destination-in';
  p.fillStyle=wash(p,0,52,'#fff','#ffffffd9','#ffffff00');
  p.fillRect(0,0,746,52);
  const mountains=[[ridge(false,false),ridge(true,false)],[ridge(false,true),ridge(true,true)]];
  const land=layer(1000,500);
  land.translate(0,-830);
  // 原诗和右栏注释之间正好有一条江面。远山用淡墨，浓墨只在近岸显色。
  const inkFall=land.createLinearGradient(0,0,1000,0);
  for(const [x,v] of [[0,1],[.108,.94],[.177,.29],[.41,.23],[.56,.58],[.645,.22],[.878,.205],[.935,.88],[1,1]])
    inkFall.addColorStop(x,'rgba(0,0,0,'+v+')');
  let last=-1;
  const project=(x:number,y:number,bend:number,progress:number)=>{
    if (last===progress) return;
    last=progress;
    land.clearRect(0,830,1000,500);
    for(let j=0;j<3;j++) {
      // 深度有别的三道山脊共用船的位置。两岸在世界里的间距不变。
      const z=1/([3.12,2.29,1.37][j]-.99*progress);
      for(let i=0;i<2;i++) {
        const sign=i?1:-1, w=522*z, h=(i?267:231)*z;
        const foot=x+sign*(i?147:159)*z+(bend-1)*48*z;
        const base=y+(j===0?11:58)*z;
        land.save(); land.translate(foot,base); land.scale(-sign,1);
        land.globalAlpha=j===0?.49:j===1?.69:1;
        land.drawImage(mountains[j===2?1:0][i],-w,-h,w*1.035,h*1.065);
        land.scale(1,-.36); land.globalAlpha*=.22;
        land.drawImage(mountains[j===2?1:0][i],-w,-h,w*1.035,h*1.065);
        land.restore();
      }
    }
    land.save(); land.globalCompositeOperation='destination-in'; land.fillStyle=inkFall;
    land.fillRect(0,830,1000,500); land.restore();
  };
  return (_time:number,t:number,d:number)=>{
    const bend=ease(.02,a.bend,d), enter=ease(a.bend-.07,a.pass+.24,d);
    const x=553+9*bend-8*enter, y=1057-11*enter;
    const bob=sin(1.73*t), side=sin(.81*t);
    c.fillStyle='#fff'; c.fillRect(0,0,1000,1414);
    c.fillStyle=wash(c,825,y,'#fff','#fafdfc','#fff6e4','#f5f5dc');
    c.fillRect(0,825,1000,y-824);
    const sx=x+7, sy=941+3*enter;
    const light=c.createRadialGradient(sx,sy,22,sx,sy,162);
    light.addColorStop(0,'#f7b05b6e'); light.addColorStop(1,'#fff1d400');
    dot(c,sx,sy,162,162,light);
    dot(c,sx,sy,25,25,wash(c,sy-26,sy+28,'#e66f4d','#f3a457','#ffcf84'));
    for(let i=0;i<9;i++)
      dot(c,seed(2*i)*900+63+18*sin(t*.08+i)-22*d,916+seed(i+4)*93,58+90*seed(i),2.7+seed(i*3)*4,'#fffefa96');
    c.fillStyle=wash(c,y,1415,'#f8f4d6','#cfe6de','#dcf1eb','#acd5ce','#79b4ae');
    c.fillRect(0,y,1000,1415-y);
    const progress=.29*d+.24*bend+.47*enter;
    project(x,y,bend,progress);
    c.drawImage(land.canvas,0,830,1000,500);
    c.drawImage(seam,0,825,1000,70);
    c.save(); c.globalAlpha=.55;
    c.drawImage(strand,-66-209*progress,1270-24*d,557,178);
    c.restore();
    for(let j=0;j<245;j++) {
      const q=(seed(j*8)+.064*t+.36*d)%1;
      const x0=seed(j*8+1)*1140-70;
      const glint=j%4===0;
      const u=glint?x+(x0-500)*(.043+.14*q):x0;
      const v=y+352*q*q;
      dot(c,u,v,3+q*(12+seed(j*6)*52),.52+q*1.43,
        glint?(j%8?'#f8bc6497':'#fff1bfc7'):j%3?'#fffffca1':'#437f8052',.022*sin(t*1.18+j));
    }
    c.save(); c.globalAlpha=.36+.62*bend-.56*ease(a.pass,.95,d);
    eddy(c,318-228*progress,1254+71*progress,t,d);
    eddy(c,855+129*progress,1328+32*progress,t+.82,d*.45);
    c.restore();
    const arrive=ease(a.sail,1,d);
    if(arrive>0) {
      c.save();
      const width=21+arrive*81, height=width*40/59;
      c.translate(x+6-11*arrive+side*2,y+10+arrive*125+2.1*bob);
      c.rotate(.044*sin(1.53*t));
      c.globalAlpha=ease(0,.23,arrive);
      c.drawImage(sail,-width*.5,-height*.8,width,height);
      c.scale(1,-.62); c.globalAlpha*=.27;
      c.drawImage(sail,-width*.5,-height*.8,width,height);
      c.restore();
    }
    for(let i=0;i<2;i++) {
      const side=i?1:-1;
      c.save(); c.translate(x-39,1290+2*bob); c.scale(side,1);
      for(let j=0;j<8;j++){
        const q=(t*.49+j*.125)%1;
        c.globalAlpha=sin(q*PI)*.82;
        stroke(c,'M'+(23+q*166)+' '+(4+q*105)+'q45 28 84 76','#fffce7',2.2+1.4*seed(j));
      }
      c.restore();
    }
    prow(c,x-37+4*side,1283+4*bob,-.035+.025*sin(t*1.3)+.098*(1-bend));
    c.fillStyle=paper; c.fillRect(0,825,1000,590);
  };
}
