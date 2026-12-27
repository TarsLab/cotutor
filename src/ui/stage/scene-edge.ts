/**
 * 原页动景制作时给画的边缘收色。收的是插图颜料，文字、拼音和批注仍由课本独立绘制。
 * 每个笔触都在建景时画好，同页的题名和页脚可以用不同的留纸位置。
 */
import { layer } from './garden-art.ts';

type Stop = [number,number];
export function softEdge(width:number,height:number,rows:Stop[],cols:Stop[]=[]) {
  const mask=layer(width,height);
  for (const stops of [rows,cols]) {
    if(!stops.length) continue;
    const g=mask.createLinearGradient(0,0,stops===cols?width:0,stops===rows?height:0);
    for (const [x,value] of stops) g.addColorStop(x,'rgba(0,0,0,'+value+')');
    mask.fillStyle=g; mask.fillRect(0,0,width,height);
    mask.globalCompositeOperation='destination-in';
  }
  // 一小处椭圆形的留纸。用不等比的渐变让插画的颜色在题名前自然收住。
  function reserve(x:number,y:number,w:number,h:number,remain:number,core=.54) {
    mask.save();
    mask.translate(x,y); mask.scale(w,h);
    mask.globalCompositeOperation='destination-out';
    const g=mask.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(0,0,0,'+(1-remain)+')');
    g.addColorStop(core,'rgba(0,0,0,'+(1-remain)+')'); g.addColorStop(1,'#0000');
    mask.fillStyle=g; mask.fillRect(-1,-1,2,2); mask.restore();
  }
  const pen=layer(width,height);
  function finish() {
    pen.save(); pen.resetTransform(); pen.globalCompositeOperation='destination-in';
    pen.drawImage(mask.canvas,0,0); pen.restore();
    return pen.canvas;
  }
  return {pen,reserve,finish};
}
