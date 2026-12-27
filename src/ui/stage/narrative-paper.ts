/**
 * 六下长文的原页取景。插图在页首、页底、练习之后的纸上留出不同的边，
 * 正文很长的横屏窗口再从当帧取主角附近的一小段，接到没有文字的外侧。
 * 纸上只有原图和景物，文字与题区仍由课本负责。
 */
import { layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, grain } from './scene-watercolor.ts';

type Row=[number,number];
type Reserve=[number,number,number,number,number,number?];

export function narrativePaper(canvas:HTMLCanvasElement,left:boolean,height=440) {
  const sheet=brush(canvas),paper=grain(sheet),p=layer(1000,height);
  const side=softEdge(196,388,[[0,0],[.21,.86],[.53,1],[.81,.71],[1,0]],
    left?[[0,.79],[.4,.98],[.62,.37],[.74,.13],[1,0]]:[[0,0],[.26,.12],[.44,.51],[.67,.97],[1,.84]]);
  p.lineJoin=p.lineCap='round';
  return {
    p,sheet,
    start(color='#fff') {
      sheet.fillStyle=color;sheet.fillRect(0,0,1000,1414);
      p.clearRect(0,0,1000,height);
    },
    // 画幅只建一次。图外空白交给书页，各段缩放仍保持原画宽高比。
    panel(y:number,h:number,rows:Row[],reserves:Reserve[]=[],cols:Row[]=[]) {
      const edge=softEdge(1000,h,rows,cols);
      for (const args of reserves) edge.reserve(...args);
      return (alpha=1,x=0,dy=0,s=1,image=p.canvas)=>{
        if(alpha<=0)return;
        edge.pen.clearRect(0,0,1000,h);
        edge.pen.drawImage(image,x,dy,image.width*s,image.height*s);
        sheet.save();sheet.globalAlpha=alpha;
        sheet.drawImage(edge.finish(),0,y);sheet.restore();
      };
    },
    margin(alpha:number,local:number,x:number,y:number,s=.52) {
      if(alpha<=.001)return;
      const v=side.pen;
      v.clearRect(0,0,196,388);
      const dx=Math.min(0,Math.max(196-s*1000,(left?65:128)-s*x));
      // 先让图填满蒙版，再按画幅高度还原纵横比，窄页边也不露出矩形的上下两条边。
      v.drawImage(p.canvas,dx,0,s*1000,388);
      sheet.save();sheet.globalAlpha=alpha;
      sheet.drawImage(side.finish(),left?0:804,Math.max(76,Math.min((left?1336:1310)-height*s,local+(left?486:311)-s*y)),196,height*s);sheet.restore();
    },
    finish(end=1369) {
      sheet.fillStyle=paper;sheet.fillRect(0,0,1000,end);
    },
  };
}
