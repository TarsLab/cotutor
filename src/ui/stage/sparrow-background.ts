/**
 * 《麻雀》用白桦林下的同一条小路量距离。幼鸟出现后，落脚处不再移动；
 * 翻过“突然，一”以后才从树梢俯冲。上半页横屏阅读时，让同一组身影接到字旁的空处。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, crown, cut, dot, grain, leaf, mix, paperWash, seed, stroke, wash, type Pen } from './scene-watercolor.ts';
import { margin } from './scene-margin.ts';
import { chick, dog, protect, sparrowFigures } from './sparrow-figures.ts';

type Art = Extract<LandscapeDesign,{renderer:'sparrow'}>['art'];
const { cos, sin, PI } = Math;

// 原画中间一段空路接到两张纸的树下，左右的动物分开画，避免原画里的影子留在原地。
function forest(ink:HTMLImageElement,a:Art) {
  const left=cut(ink,0,0,334,1057,
    'M0 0H334V545L282 622 288 691 318 718 333 812 274 892 333 999 331 1057H0Z');
  const right=cut(ink,1160,0,a.width-1160,1057,
    'M0 0H335V1057H173L195 961 231 862 241 783 147 720 120 636 0 617Z');
  // 只有天光透底，保留白桦树皮的白色。树脚和小路的交界在草丛里化开。
  for (const im of [left,right]) {
    const {width,height}=im, ctx=im.getContext('2d')!, pix=ctx.getImageData(0,0,width,height);
    const data=pix.data;
    for(let y=0;y<height;y++) {
      const tail=ease(702,864,y);
      for(let x=0;x<width;x++) {
        const i=(y*width+x)*4, side=im===left?width-x:x;
        const sky=1-ease(231,251,Math.min(data[i],data[i+1],data[i+2]));
        data[i+3]*=sky*(1-tail*ease(146,51,side));
      }
    }
    ctx.putImageData(pix,0,0);
  }
  const c=layer(1280,501), tree=crown(224,['#abd17c','#86be63','#5b925d']);
  for(let i=0;i<17;i++) {
    const x=89*i-77, s=185+68*seed(i);
    c.drawImage(tree,x-85,21+seed(i+9)*81,s,s*.91);
  }
  c.fillStyle=wash(c,196,502,'#a3c46d','#f3e5ab','#d9d38c','#99b85f'); c.fillRect(0,203,1280,304);
  c.drawImage(ink,757,730,425,327,0,5,1280,497);
  c.fillStyle=wash(c,235,456,'#ffffd000','#fff3b385','#9c9a3b5f'); c.fillRect(0,230,1280,272);
  for(let i=0;i<560;i++) {
    const k=i*7, x=seed(k)*1280,y=256+seed(k+1)*222;
    dot(c,x,y,seed(k+2)*5,1.12,i%2?'#8e864242':'#fffbc376',.21*cos(i));
  }
  for(let i=0;i<16;i++) {
    const x=126*i-118;
    c.drawImage(tree,x-67,412+53*seed(i+4),216,136);
  }
  c.fillStyle=grain(c); c.fillRect(0,0,1280,501);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=wash(c,5,174,'#fff0','#fffc','#fff'); c.fillRect(0,0,1280,501);
  return {left,right,road:c.canvas,tree};
}

function ground(c:Pen,x:number,y:number,r:number) {
  for(let i=0;i<4;i++) dot(c,x+1.4*r,y-1.5,r*(1.5-.16*i),r*(.32-.053*i),'#392f1a28',.008);
}

export function createSparrowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), b=sparrowFigures(ink), trees=forest(ink,a);
  const grove=margin(1024,565,.68);
  const paper=paperWash(1414,'#f8fbec','#fffef8','#fffefc','#ecf4df','#dbeabf');
  const cast=(p:Pen,t:number,d:number,small:boolean)=>{
    const slow=ease(0,a.slow,d), find=ease(a.slow,a.chick,d);
    const close=ease(a.chick,a.close,d), retreat=ease(a.retreat,1,d);
    const x=202+50*slow+45*find+100*close-187*retreat;
    const dive=ease(a.dive,a.land,d), guard=ease(a.land,a.guard,d);
    const show=ease(a.chick-.019,a.chick+.021,d);
    const sniff=ease(.013,a.chick,d)+.46*sin(close*PI)-.33*guard-.61*retreat;
    p.save(); p.translate(x,1177); p.scale(1.11,1.11);
    dot(p,12,1,124,15,'#57421c37');
    dog(p,b,t,(x-202)*.043,sniff,ease(a.close-.055,a.close,d)*(1-guard)); p.restore();
    if (show>0) {
      p.save(); p.globalAlpha*=show;
      ground(p,742,1164,34);
      p.translate(760,1164); p.scale(1.43,1.43);
      chick(p,b,t,ease(a.chick,a.chick+.03,d)*(1-ease(a.chick+.036,a.close,d)));
      p.restore();
    }
    if (d>a.dive) {
      const y=mix(small?701:198,1163,dive*dive);
      const edge=small?773:page?793:945;
      const u=mix(edge,617,ease(small?.36:page?.55:.86,1,dive));
      p.save(); p.globalAlpha*=ease(0,.115,dive);
      if (dive>.66) {
        p.save(); p.globalAlpha*=ease(.66,1,dive); ground(p,590,1161,39); p.restore();
      }
      const scale=.65+.36*dive;
      p.translate(u,y); p.scale(scale,scale);
      protect(p,b,t,dive,guard,ease(a.guard,.72,d)*(1-ease(.75,a.retreat,d)));
      p.restore();
    }
  };
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    const path=ease(0,a.chick,d), rustle=ease(a.slow,a.chick-.024,d)*(1-ease(a.chick,a.chick+.033,d));
    const sway=(.26+rustle)*sin(2.6*t);
    c.drawImage(paper,0,0,1000,1414);
    c.drawImage(trees.road,-73-64*path,845,1177,515);
    c.save();
    if (!page) {
      c.translate(-10-75*path,0);
      c.drawImage(trees.left,0,0,408,1356);
      c.translate(10+75*path,0);
      c.drawImage(trees.right,905-13*path,0,270,1347);
    } else {
      c.drawImage(trees.right,591+32*path,0,424,1358);
    }
    c.restore();
    c.drawImage(trees.tree,page?851:-102,1077,306,206);
    for(let i=0;i<5;i++) {
      const x=(page?943:23)+(i-2)*46;
      c.drawImage(trees.tree,x+3*sway-99,74*i-121,178,158);
    }
    c.save();
    c.globalAlpha=.23;
    for(let i=0;i<11;i++) {
      const x=seed(i+2)*1080-48;
      dot(c,x,1106+97*seed(i+6),84+27*seed(i),8.2,'#42602e66',.11*sway+.23);
    }
    c.restore();
    // 近叶的轨迹跟风走。留在原位的树干和小鸟能帮助孩子比较两次“慢慢地”。
    for(let i=0;i<18;i++) {
      const k=7*i, f=(seed(k+4)+t*(.047+.031*seed(k+1)))%1;
      const x=(page?914:53)+79*seed(k)-52+29*sin(f*32+k)+(page?-1:1)*f*rustle*151;
      c.globalAlpha=.6*sin(f*PI);
      leaf(c,x,1321*f,11+6*seed(i),6,k+cos(t*3.6)+f*PI,i%2?'#789943':'#b7bd65');
    }
    c.globalAlpha=1;
    if(foot<1 && presence>0) {
      c.save(); c.globalAlpha=(1-foot)*presence;
      cast(c,t,d,false); c.restore();
    }
    if (foot>0 && presence>0) {
      c.save(); c.globalAlpha=foot*presence;
      const m=grove.pen; m.clearRect(0,0,1024,565);
      m.save(); m.translate(78,-815); m.drawImage(trees.road,-161,871,1176,491); m.restore();
      c.drawImage(grove.finish(),page?647:-58,page?361:197,415,221);
      c.translate(page?671:4,page?70:-92); c.scale(.374,.374);
      cast(c,t,d,true); c.restore();
    }
    for(let i=0;i<23;i++) {
      const x=i%2?939+90*seed(i):83*seed(i);
      const length=116+143*seed(i+3);
      stroke(c,`M${x} 1357q${10*sway} -81 ${121*seed(i+6)-64+15*sway} ${-length}`,i%3?'#668340bb':'#8c6434ba',3.24);
    }
    c.globalAlpha=1;
  };
}
