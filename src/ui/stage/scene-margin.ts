/**
 * 原页的题名、注脚旁只留出不规则的空地。把画在边上的近景收成水彩边，原字仍在单独的 PDF 层。
 * 同一幅近景可以在横屏接到页脚，不需要再算一遍透视和关节。
 */
import { layer } from './garden-art.ts';
import type { Pen } from './scene-watercolor.ts';

export function light(c: Pen, x: number, y: number, radius: number, tone: string, end: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, tone);
  g.addColorStop(1, end);
  c.fillStyle = g;
  c.fillRect(x-radius, y-radius, radius*2, radius*2);
}

// 只在建立图层时画一次边缘。笔触的深浅不随时间变动。
export function margin(width: number, height: number, solid = .61) {
  const c = layer(width,height), edge = layer(width,height);
  edge.translate(width/2,height/2);
  edge.scale(width/2,height/2);
  const mask = edge.createRadialGradient(0,0,0,0,0,1);
  mask.addColorStop(0,'#000'); mask.addColorStop(solid,'#000');
  mask.addColorStop(.78+solid*.18,'#0004'); mask.addColorStop(1,'#0000');
  edge.fillStyle = mask;
  edge.fillRect(-1,-1,2,2);
  c.lineCap = c.lineJoin = 'round';
  return {
    pen:c,
    finish() {
      c.save();
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(edge.canvas,0,0);
      c.restore();
      return c.canvas;
    },
  };
}
