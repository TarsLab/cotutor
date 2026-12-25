/**
 * 算式卡片、点图和数表的画法。例题动画和审稿页按每步的摆法画出一张示范图。
 */
import type { CardsTool } from '../../schema/book-cards.ts';
import { cardsText } from '../../schema/book-cards-moves.ts';

const colors = ['#20746d','#a55a27','#445ca0','#a64364','#5e7b28','#80539c'];
const color = (i: number) => colors[i % colors.length];

function paint(ctx: CanvasRenderingContext2D, {layout:t}: CardsTool, a: number[], paper?: HTMLCanvasElement, pageRatio?: number) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1100, 700);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  function text(s: string, x: number, y: number, w: number, size: number, ink = '#174b47') {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText(s, x, y, w);
  }
  function face(x: number, y: number, w: number, h: number, title: string, size: number,
    fill = '#e2f4ef', ink = '#164c47', radius = 16) {
    ctx.beginPath(); ctx.roundRect(x-w/2+2, y-h/2+2, w-4, h-4, radius);
    ctx.fillStyle = fill; ctx.fill();
    text(title, x, y, w-14, size, ink);
  }
  const result = (n: number) => n < 0 ? ' ＝ □' : ' ＝ ' + n;
  if (t.kind === 'connect') {
    const place = (i: number,n: number) => 350 + (i-(n-1)/2)*Math.min(200,680/n);
    const l = t.left.length, r = t.right.length;
    t.left.forEach((_, i) => {
      if (a[i] < 0) return;
      ctx.beginPath(); ctx.moveTo(405,place(i,l)); ctx.lineTo(695,place(a[i],r));
      ctx.lineWidth = 7; ctx.strokeStyle = color(a[i]); ctx.stroke();
    });
    for (const [col, items] of [t.left,t.right].entries()) items.forEach((s,i) => {
      const x = col ? 890 : 210, y = place(i,items.length), h = Math.min(155,680/items.length), w = 400;
      const box = col ? undefined : t.pictures?.[i];
      const title = s + (!col && t.fill ? result(a[l+i]) : '');
      face(x,y,w,h-4,box && paper ? '' : title,Math.min(44,h*.59),col ? color(i) : '#e2f4ef',col ? '#fff' : '#174b47');
      if (box && paper) {
        const [left,top,right,bottom] = box;
        const height = pageRatio ? pageRatio * paper.width : paper.height;
        const sw = (right-left)*paper.width/1000, sh = (bottom-top)*height/1000;
        const k = Math.min((w-18)/sw,(h-16)/sh);
        ctx.drawImage(paper,left*paper.width/1000,top*height/1000,sw,sh,x-sw*k/2,y-sh*k/2,sw*k,sh*k);
      }
    });
  } else if (t.kind === 'dots' || t.kind === 'layer') {
    const dots = t.kind === 'dots', w = dots ? t.w : a[0], h = dots ? t.h : a[0];
    const d = Math.min(1060/w,660/h,145);
    for (let row=0; row<h; row++) for (let col=0; col<w; col++) {
      const x = 550+(col-(w-1)/2)*d, y = 350+(row-(h-1)/2)*d;
      const group = dots ? a[row*w+col] : 1+Math.max(row,col)%2;
      ctx.beginPath(); ctx.arc(x,y,d*.39,0,Math.PI*2);
      ctx.fillStyle = group ? dots ? color(group-1) : group===1 ? '#234844' : '#fff6da' : '#f1fafb'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = dots ? group ? color(group-1) : '#7caab5' : '#8b764b'; ctx.stroke();
      if (dots) {
        if (group) text(String(group),x,y,d*.62,d*.43,'white');
      }
    }
  } else if (t.kind === 'order') {
    const n = t.cards.length, h = 680/n;
    a.slice(0,n).forEach((k,i) => {
      const s = t.cards[k]+result(a[n+k]), y = 10+(i+.5)*h;
      text(String(i+1),172,y,104,42);
      face(605,y,690,h-5,s,Math.min(48,h*.59));
    });
  } else if (t.kind === 'factors') {
    const pair = a[a[0]+1];
    face(550,115,540,150,(pair ? Math.floor(pair/10)+' × '+pair%10 : '□ × □')+' ＝ '+t.deck[a[0]],70,'#fff0cc');
    t.deck.forEach((n,i) => {
      const x = 125+i%6*170, y = 295+Math.floor(i/6)*150;
      face(x,y,148,137,String(n),60,i===a[0] ? '#20746d' : '#e2f4ef',i===a[0] ? 'white' : '#174b47');
    });
  } else {
    const d = t.size ?? 9, n = d*d, w = d===2 ? 302 : 109, h = d===2 ? 275 : 69, mid = a[n*2]-1;
    const X = (i: number) => (d===2 ? 550 : 600)+(i-(d-1)/2)*w;
    const Y = (i: number) => (d===2 ? 350 : 379)+(i-(d-1)/2)*h;
    if (d===9) for (let i=0; i<d; i++) {
      text(String(i+1), X(i),32,80,37,'#9e5326');
      text(String(i+1), 53,Y(i),80,37,'#9e5326');
    }
    for (let i=0;i<n;i++) {
      const row = Math.floor(i/d), col = i%d, x = X(col), y = Y(row);
      const cross = mid>=0 && Math.abs(Math.floor(mid/d)-row)+Math.abs(mid%d-col)<=1;
      const preset = t.fixed.some(([k]) => k===i);
      const s = a[i+n] ? '？' : cardsText(t,a[i]);
      face(x,y,w,h,s,d===2 ? 80 : 35,a[i+n] ? '#455f80' : cross ? '#ffdc88' : preset ? '#d2eae9' :
        t.form==='word' && row>=col ? '#ffebdc' : '#f1f4f3',a[i+n] ? 'white' : preset ? '#264944' : '#195c99',6);
    }
  }
}

export function drawCards(ctx: CanvasRenderingContext2D, tool: CardsTool, values: number[], x: number, y: number,
  width: number, paper?: HTMLCanvasElement, pageRatio?: number) {
  ctx.save(); ctx.translate(x,y); ctx.scale(width/1100,width/1100);
  paint(ctx,tool,values,paper,pageRatio);
  ctx.restore();
}
