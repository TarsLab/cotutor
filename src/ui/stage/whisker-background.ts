/**
 * 《胡萝卜先生的长胡子》的金线从原画人物下巴出发。两次剪断各有一个固定端点，
 * 走出画面时已经系上的线仍跟着风筝或树枝。第三页在生字栏上方让眼镜滑落。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'whisker'}>['art'];
const { sin, cos, PI }=Math;
function strand(c:Pen,path:string|Path2D,w=4.5) {
  stroke(c,path,'#8c581dc4',w+1.5);stroke(c,path,'#e7ae4d',w);stroke(c,path,'#ffe59e',w*.43);
}

// 只在剪下这一段的短时间把两刃合拢。沿横向的线取一个点，线回缩后剪口仍留在原处。
function scissors(c:Pen,x:number,y:number,d:number,cut:number,scale=1) {
  const show=ease(cut-.039,cut-.019,d)*(1-ease(cut+.022,cut+.044,d));
  if(!show)return;
  const open=1-ease(cut-.017,cut,d)+.76*ease(cut+.006,cut+.028,d);
  c.save();c.globalAlpha*=show;c.translate(x,y);c.scale(scale,scale);
  c.translate(-10+5*open,19-7*open);c.rotate(.43);
  for (const side of [-1,1]){
    c.save();c.rotate(side*(.084+.38*open));
    shape(c,'M-4 1L-3 -33Q-1 -44 1 -45L5 -3L4 12H-4Z',side<0?'#a8b9b7':'#edeadf','#526866',1.6);
    stroke(c,`M0 6l${-7*side} 11`,'#923e2d',4);
    c.beginPath();c.ellipse(-9*side,23,8,10,0,0,2*PI);
    c.strokeStyle=side<0?'#ae513c':'#cc6842';c.lineWidth=5;c.stroke();
    c.restore();
  }
  dot(c,0,0,4,4,'#775834');dot(c,-1,-1,2,2,'#f7db75');c.restore();
}

function glasses(c:Pen,t:number,d:number,a:Art) {
  const loop=ease(a.shop,a.tie,d), slip=ease(a.tie+.045,a.slip,d);
  const pull=sin(PI*ease(a.slip,1,d))*7;
  const y=slip*31-pull;
  const angle=(1-slip)*-.09+sin(t*2)*.016;
  c.save();c.translate(0,y);c.rotate(angle);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    stroke(c,'M77 -3L124 -22Q148 -30 139 -10','#573a29',5);
    dot(c,43,1,34,23,wash(c,-25,25,'#c7e4ea','#fffdf3','#a8cbd1'));
    c.beginPath();c.ellipse(43,1,34,23,0,0,2*PI);c.lineWidth=5.3;c.strokeStyle='#523d2d';c.stroke();
    stroke(c,'M28 -12L18 6M38 -14L31 -4','#fff',3);
    c.restore();
  }
  stroke(c,'M10 -3Q0 -12 -10 -3','#664531',4);c.restore();
  // 两侧绳端钉在镜腿上，眼镜向下时绳由弯变直。
  c.save();c.globalAlpha*=loop;
  for(const side of [-1,1]){
    const x=side*128, end=y-22+x*angle;
    const sag=mix(66,0,slip);
    strand(c,`M${x} ${end}Q${side*191} ${end+sag-7} ${side*245} -27`,4);
    dot(c,x,end,5,4,'#b38538');c.beginPath();c.arc(x,end,6.5,0,2*PI);c.strokeStyle='#ffe081';c.lineWidth=2;c.stroke();
  }
  c.restore();
}

function kite(c:Pen,t:number,k:number) {
  // 剪线前还在屋脊上面，剪线后才从孩子的手里放高。
  const x=164+93*k+17*sin(1.92*t),y=132-70*k+10*cos(2.18*t);
  for(let j=0;j<7;j++){
    const u=24+85*j;
    const roof=181+39*seed(j);
    c.fillStyle=wash(c,roof,roof+131,j%3?'#e9dcc3':'#efe7d7','#fcf9ee00');c.fillRect(u-30,roof,82,135);
    shape(c,`M${u-43} ${roof}q15 6 49 -24q31 27 55 23l-7 6h-89Z`,'#7b8a84');
    c.fillStyle='#7586838c';c.fillRect(u-10,roof+12,20,22);
    stroke(c,`M${u} ${roof+12}v22m-10 -11h20`,'#e7d9bb',2.6);
  }
  c.save();c.translate(79,219);
  stroke(c,'M-5 34L-7 70L-21 102M11 37L24 69L19 103','#594741',15);
  stroke(c,'M-23 103L-6 103M17 104L34 103','#343830',8);
  shape(c,'M-22 26Q-21 1 -9 -6L18 -4L29 36L-11 44Z','#527b97');
  stroke(c,'M6 4L36 3L45 -19','#527b97',13);
  dot(c,47,-23,7,7,'#dfa478');
  dot(c,2,-20,18,19,'#edbc90');
  shape(c,'M-16 -9Q-29 -45 9 -43Q19 -42 23 -28L-2 -28L-5 -15Z','#40312f');
  dot(c,13,-21,2,2,'#48322c');c.restore();
  const thread=`M126 196Q${178+22*sin(t)} ${169-39*k} ${x} ${y}`;
  if(k>.01) strand(c,thread,2.8); else stroke(c,thread,'#777367',1.2);
  c.save(); c.translate(x,y); c.rotate(.21*sin(t*2.3)-.1);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    shape(c,'M0 -32Q18 -43 51 -29L33 -2L47 17L12 7L0 39Z','#c8573c','#8a442f',1.6);
    shape(c,'M2 -20L39 -25L25 -6L7 -3Z','#2d7484');
    dot(c,18,-13,5,5,'#fff4c9');dot(c,16,-13,3,3,'#372426');
    stroke(c,`M6 25Q${19+8*sin(t*3)} 41 8 55T${13+17*sin(t*2)} 91`,'#db8254',2);
    c.restore();
  }
  stroke(c,'M0 -31V33','#fbca55',4);c.restore();
}

export function createWhiskerPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, a:Art, page:number, bottom:number) {
  const c=brush(canvas),paper=grain(c);
  const man=liftPaper(cut(ink,0,0,379,467),171,247), grove=liftPaper(cut(ink,715,0,717,423),214,244);
  const original=cut(ink,0,570,716,369);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,short=0) => {
    const walk=ease(0,a.kite,d), cut1=ease(a.kite-.01,a.kite+.044,d);
    const cut2=ease(a.branch-.015,a.branch+.041,d);
    const trees=ease(a.kite+.03,a.branch-.056,d), shop=ease(a.shop-.081,a.shop+.025,d);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    if(page===2){
      c.save();c.translate(511,513);c.scale(.91,.87);
      glasses(c,t,d,a);c.restore();return;
    }
    const floor=bottom-(page?26:96),tip=1028-ease(.624,a.shop,d)*697;
    c.save();c.translate(0,floor);
    c.fillStyle=wash(c,-254,43,'#fff0','#f9eddb9c','#d7e1df92','#fff0');
    c.fillRect(0,-254,1000,310);
    const appear=page?1:ease(.17,.271,d);
    // 第二页的路比首页高。风筝线留下来时，下一棵树已从右边移入。
    c.save();c.globalAlpha=appear;
    const z=page?1:.539;
    c.translate(page?320-291*trees-146*shop:519-179*trees,page?-390:-135);
    c.globalAlpha*=1-shop*.95;c.scale(z,z);
    c.save();c.translate(-251*trees,-11);
    c.globalAlpha*=1-(page ? .81 : 1)*trees;
    kite(c,t,cut1);
    c.restore();
    const left=726-588*trees;
    const w=839;
    c.drawImage(grove,left,-43,w,495);
    const anchor=left+168,right=left+639;
    if(cut2>0){
      const y=125+21*cut2;
      c.save();c.globalAlpha*=cut2;
      strand(c,`M${anchor} 96Q${(anchor+right)/2} ${y} ${right} 107`);
      for(let j=0;j<3;j++){
        const px=anchor+222+j*76;
        c.save(); c.translate(px,125-6*j);c.rotate(-.08+.101*sin(2*t+j));
        shape(c,'M0 0H69L63 69L25 76L-3 64Z',['#fffdf3','#cfe3ea','#fbdfc9'][j],'#9179609f',1.4);
        stroke(c,'M1 52L62 57M12 55L10 71','#a39b915e',1.5);
        for(const x of [7,58])stroke(c,`M${x} -7v17`,'#9c6e4e',4);
        c.restore();
      }
      c.restore();
    }
    c.restore();
    if(!page) {
      const pos=-28-46*walk, step=sin(5*t)*2.8*ease(.018,.09,d);
      // 从同一根卷曲的线开始，先展平再向下一处延长。
      if(d<.235) {
        c.save();c.beginPath();c.rect(0,-432,147+849*ease(.047,.221,d),459);c.clip();
        c.globalAlpha=ease(.018,.066,d)*(1-ease(.187,.211,d));
        c.drawImage(original,-11,-263+step,1016,396);c.restore();
      }
      if(d>.17) {
        const end=mix(989,tip,ease(.6,.74,d)),wave=12*sin(2.2*t);
        const length=1-.38*sin(cut1*PI)-.25*sin(cut2*PI)-.68*cut2;
        c.save();c.globalAlpha=ease(.182,.211,d)*(1-shop);
        strand(c,`M143 ${-256+step}C-47 -264 89 -31 313 -47Q${450+87*length} ${44+wave} ${end*length} -11`);
        c.restore();
      }
      c.drawImage(man,pos,-579+step,504,620);
    } else if(d<a.shop){
      const edge=951-697*cut1+649*trees-724*cut2;
      c.save();c.globalAlpha=1-shop;
      const controlY=-229+11*sin(t), endY=-272+27*sin(2*t);
      strand(c,`M-6 -184Q289 ${controlY} ${edge} ${endY}`,5);
      scissors(c,525,-241+14*sin(t*2),d,a.kite-.01);
      scissors(c,313,-223+7*sin(t*2),d,a.branch-.015);
      c.restore();
    }
    if(shop>0){
      c.save();c.globalAlpha=shop;
      c.translate(page?602:653,page?-238:-66);
      const s=page?1.35:.95;
      c.scale(s,s);
      dot(c,0,1,238,57,'#fff9eead');
      glasses(c,t,d,a);c.restore();
    }
    c.restore();
    if(page===1 && short>0){
      c.save();c.globalAlpha=short;
      c.translate(177,4);c.scale(.294,.266);
      if(trees<.72){
        kite(c,t,cut1);scissors(c,215,134,d,a.kite-.01,1.45);
      }
      else {
        c.drawImage(grove,-334,0,739,333);
        scissors(c,-145,112,d,a.branch-.015,1.5);
        if(cut2>0){
          strand(c,'M-180 111Q53 154 265 113',7);
          for(let j=0;j<3;j++){
            c.fillStyle=['#fbe9d7','#e8c4a0','#c4dde9'][j];c.fillRect(28+68*j,130-5*j,58,54);
          }
        }
      }
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,bottom);
  };
}
