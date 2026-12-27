/**
 * 《观潮》两页是同一张长照片。把岸线、浪头和水纹分开，沿海塘固定视点。
 * “听潮”时只有远处的低鸣。白线由东向西展开，再增高，浪头过去以后余波独自向岸边跑。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, leaf, mix, paperWash, seed, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'tide'}>['art'];
const { cos, sin } = Math;

// 原照两个半幅在书脊处有 59 列相同的岸楼和白浪。从重叠区中间接起来，免得放大时浪头断开。
function parts(ink:HTMLImageElement, art:Art) {
  const overlap=59, width=art.width-overlap, cut=Math.floor(width/2);
  const plate=layer(width,art.height);
  plate.drawImage(ink,0,0,cut,art.height,0,0,cut,art.height);
  plate.drawImage(ink,cut+overlap,0,width-cut,art.height,cut,0,width-cut,art.height);
  const lips=layer(width,184), water=layer(1096,237);
  lips.drawImage(plate.canvas,0,-96);
  const foam=lips.getImageData(0,0,width,184);
  for (let x=0;x<width;x++) {
    const crest=42+sin(x*.024)*4+cos(x*.056)*6+sin(x*.31)*1.8;
    const edge=157+cos(.018*x)*4+sin(.26*x)*2;
    for (let y=0;y<184;y++) {
      const p=4*(x+y*width);
      const a=ease(crest-22,crest+14,y)*ease(edge+14,edge-8,y);
      foam.data[p+3]*=a;
    }
  }
  lips.putImageData(foam,0,0);
  // 实拍的水面只有一小条。远处的水纹密，近处的波距和亮斑都大。
  for (let y=0;y<237;y++) {
    const k=y/237, h=1+3*k, u=(sin(y/18)+1)*127+19*cos(y*.59);
    water.drawImage(plate.canvas,43+u,282+sin(y*.228)*9+5*cos(y*.056),1122-359*k,h,0,y,1096,1);
  }
  // 远岸沿河消隐，不能把浪照上沿切成一条先于潮水出现的白线。
  plate.globalCompositeOperation='destination-in';
  plate.fillStyle=wash(plate,98,143,'#000','#0009','#0000');
  plate.fillRect(0,0,width,157);
  return {shore:plate.canvas, crest:lips.canvas, water:water.canvas};
}

function grass() {
  const c=layer(360,244);
  c.lineCap='round';
  for (let i=0;i<29;i++) {
    const x=seed(3*i)*290, h=(1-x/459)*(32+186*seed(9*i+7)), w=-26+69*seed(13*i);
    const tone=['#9e8a53','#5a684a','#747746','#485643','#979553'][i%5];
    stroke(c,`M${x} 248 Q${x+w*.32} ${245-h*.83} ${x+w} ${245-h}`,tone,1.5);
    leaf(c,x+w*.28,239-h*.45,h*.56,11,-1.08+seed(i*5)*.47,tone);
    leaf(c,x+w*.08,248-h*.22,h*.61,13,-1.69-seed(i*41)*.49,tone);
    if (i%4===0) {
      dot(c,x+w,245-h,4,h*.11,'#95774d',w/h);
      dot(c,x+w-2,245-h-1,1,h*.084,'#fcdea081',w/h);
    }
  }
  return c.canvas;
}

// 一粒飞沫离开浪唇后沿抛物线掉回水里。飞沫只出现在已被白线扫过的地段。
function surge(c:Pen,t:number,d:number,a:Art,lip:HTMLCanvasElement) {
  if (d<=a.line || d>=a.pass+.074) return;
  const alive=ease(a.line,a.line+.018,d)*ease(a.pass+.074,a.pass+.01,d);
  const width=ease(a.line,a.across,d), near=ease(a.across-.076,a.crest+.1,d);
  const over=ease(a.crest,a.pass+.063,d);
  const left=831-885*width,right=840+230*ease(0,.57,width);
  const h=1.8+width*11+near*157+over*55, y=170+29*width+near*133+over*228;
  const level=(x:number)=>y+(x/1000-.5)*(3+near*49)+(.55+8*near)*sin(.012*x+2*near+.43*t)+near*4*cos(.031*x-.73*t);
  const swell=(x:number)=>h*(.98+.064*sin(.044*x+1.9*t)+.042*cos(x*.082-1.6*t)+.043*sin(x*.009+t));
  const dz=cos(t*.39)*9;
  c.save();
  c.globalAlpha*=alive;
  const base=c.globalAlpha;
  // 卷浪后的水面略高。浪头向堤上扑来，远处水纹仍然向西走。
  const back=new Path2D();
  back.moveTo(left,150);
  for (let x=left;x<right+9;x+=9) back.lineTo(x,level(x)-swell(x)*.52);
  back.lineTo(right+9,150);
  c.globalAlpha=base*near*.38;
  c.fillStyle=wash(c,148,285,'#edf2e400','#ccb28e','#ae8760');
  c.fill(back);
  // 浪唇按整像素铺满，前一条的取样终点就是下一条的起点。重叠会在半透明的飞沫中留下竖纹。
  const scale=c.canvas.width/1000, first=Math.max(0,Math.floor(left*scale)), end=Math.min(c.canvas.width,right*scale);
  const sample=(x:number)=>(x+64)*(.95-.22*near)+84+212*d+dz+9*near*sin(t+x*.022)+3*sin(t*.79+x*.038);
  let u=sample(first/scale);
  c.save();
  c.scale(1/scale,1);
  for (let i=first;i<end;i+=2) {
    const x=(i+1)/scale, next=sample((i+2)/scale);
    const band=swell(x)*(1+.17*sin(x*.023+3*t)*near);
    c.globalAlpha=base*ease(0,29,Math.min(x-left+2,right-x+2));
    c.drawImage(lip,u,0,next-u,184,i,level(x)-band*.9,2,band);
    u=next;
  }
  c.restore();
  const amount=near*(1-ease(a.pass,a.pass+.069,d));
  c.globalAlpha=base;
  for (let j=0;j<374;j++) {
    const k=51*j,x=mix(left,right,seed(k)), r=seed(k+10), z=level(x), v=(seed(k+31)+t*(.28+seed(k+29)*.52))%1;
    if (j<182) {
      const len=.66+(3+amount*17)*r,gap=v*v*(3+56*amount), b=z+gap-swell(x)*.063;
      dot(c,x-gap*.56,b,len,.45+amount*1.53,j%4?'#fff8ebbd':'#cdb6938f',.055*sin(j)+.06);
    } else if (amount>.002) {
      const h0=amount*(9+38*r);
      const q=z-swell(x)*(.48+.11*seed(k+13))-4*h0*v*(1-v);
      c.globalAlpha=base*(1-v*v)*amount;
      dot(c,x-26*amount*v,q,.58+1.2*r,.47+1.57*r,'#fffcef',.61);
      c.globalAlpha=base;
    }
  }
  c.restore();
}

function current(c:Pen,t:number,d:number,art:Art,water:HTMLCanvasElement) {
  const churn=ease(art.crest-.04,art.pass,d)*ease(1,art.pass+.07,d);
  const race=ease(art.line,art.crest,d)*ease(1,.944,d);
  c.save();
  c.globalAlpha=.24+.3*race;
  for(let i=0;i<19;i++){
    const x=32+17*cos(.51*t+i*.65)+7*sin(i*9+t), y=142+i*15;
    c.drawImage(water,x,i*11,1000,13,0,y,1000,16);
  }
  c.globalAlpha=1;
  for(let j=0;j<275;j++){
    const f=seed(j*23+2), v=f*f;
    const x=seed(j*23+4)*1100-50+(7+v*11)*sin(.65*t+f*158);
    const y=146+289*v+(1+1.6*v)*cos(.85*t+j);
    dot(c,x,y,1+(6+16*v)*seed(11*j),.21+v*.8,j%3?'#fffae57a':'#5f687645',v*.03*sin(j));
  }
  if (churn>.002){
    c.globalAlpha=churn*.76;
    for(let j=0;j<348;j++){
      const cycle=(seed(3*j)+t*.226)%1, x=1120*seed(j*11)-83*cycle;
      const y=164+305*cycle*cycle+sin(.015*x+cycle*9)*13+13*sin(j);
      dot(c,x,y,4+cycle*27*seed(j*19),.55+1.3*cycle,j%4?'#fcfff1':'#564b3f88',.12*cos(.01*x+cycle*9));
    }
  }
  c.restore();
}

export function createTidePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number) {
  const c=brush(canvas), {shore,crest,water}=parts(ink,art), reeds=grass();
  // 海塘在原页顶端。横屏读到“白线”时页首已经滚走，从页脚接上同一条浪。
  const view=layer(1240,546);
  view.scale(1.24,1.24);
  const sky=layer(3,441), veil=layer(3,441);
  sky.fillStyle=wash(sky,0,162,'#f4f8fa','#b9d0d7','#ddd5c3');
  sky.fillRect(0,0,3,137);
  sky.fillStyle=wash(sky,134,423,'#c9cfd0','#b4aba0','#b4a18a','#c9bba4');
  sky.fillRect(0,135,3,306);
  veil.fillStyle=wash(veil,0,178,'#f6fbff85','#eff9fb52','#f3eee1a8','#e1dedb00');
  veil.fillRect(0,0,3,178);
  veil.fillStyle=wash(veil,376,440,'#fdfbf100','#fbf9f0');
  veil.fillRect(0,376,3,65);
  const pageTone=paperWash(1414,'#d8e5e6','#f5f1e6','#f8f6ed','#f1eddf');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0) => {
    view.globalAlpha=1;
    view.drawImage(sky.canvas,0,0,1000,441);
    // 题名时镜头落到海塘。听潮时岸上的塔和房屋位置不变，只有江水在靠近。
    current(view,t,d,art,water);
    const pan=59+260*page+19*ease(.025,.094,d), span=1028;
    view.drawImage(shore,pan,0,span,144,0,0,1000,159);
    if (!page) {
      const x=283-8*ease(.025,.094,d);
      view.fillStyle='#6e7973a9';
      for (let i=0;i<6;i++) {
        const y=131-8*i, b=13-1.3*i;
        view.fillRect(x-b*.56,y-7,b*1.12,8);
        stroke(view,`M${x-b} ${y-9} q${b*.25} 4 ${b} -2 q${b*.75} 6 ${b} 2`,'#606863d4',2);
      }
      stroke(view,`M${x} 82 v-11`,'#5f6a71b4',1.2);
      for(let i=0;i<28;i++) dot(view,x+(seed(i)*2-1)*63,137+sin(i)*2,4+seed(3*i)*11,5+seed(i)*6,'#626e747d');
    }
    view.drawImage(veil.canvas,0,0,3,178,0,0,1000,178);
    // 漫过远岸的薄雾来自场景里的天气，始终留在水面以上。
    for(let i=0;i<18;i++){
      dot(view,1000*seed(i)+58*sin(.091*t+i),122+34*seed(i+92),74+174*seed(i+22),1+5*seed(47*i),'#fffef53b');
    }
    surge(view,t,d,art,crest);
    view.globalAlpha=1;
    view.drawImage(veil.canvas,0,376,3,65,0,376,1000,65);
    c.drawImage(pageTone,0,0,1000,1414);
    const lower=page?0:foot;
    const shift=page?197*foot:0;
    const band=page?414-shift*.93:440;
    c.globalAlpha=1-.94*lower;
    c.drawImage(view.canvas,0,shift,1000,band);
    c.globalAlpha=1;
    if(page){
      c.fillStyle=wash(c,333,436,'#faf8f000','#faf8f0bb','#f8f6ed');
      c.fillRect(0,333,1000,105);
    }
    if(!page&&lower>.001) {
      c.globalAlpha=lower;
      c.drawImage(view.canvas,0,1158,1000,198);
      c.fillStyle=wash(c,1161,1257,'#f1eddf','#f1eddf00');
      c.fillRect(0,1161,1000,98);
      c.fillStyle=wash(c,1254,1342,'#f8f4e600','#f8f4e696','#f8f4e631');
      c.fillRect(0,1254,1000,88);
      c.globalAlpha=1;
    }
    // 江水的倒光在字间延续，上下页都从近岸草尖读出风向。
    for(let i=0;i<87;i++) {
      const x=1000*seed(7*i)+sin(t*.44+i)*14,y=455+866*seed(i*83);
      dot(c,x,y,11+34*seed(17*i),.58+1.26*seed(i),'#fafcf69c',.015*sin(i));
    }
    c.save();
    c.translate(page?1018:-4,page?364:1368);
    c.scale(page ? -.56 : .65,page ? .51 : .62);
    c.rotate(.07*sin(t*1.28)+d*.11);
    c.drawImage(reeds,-10,-258);
    c.restore();
  };
}
