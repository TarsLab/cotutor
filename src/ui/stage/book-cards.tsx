/**
 * 算式卡片、点图和数表。按同一张图定位按钮与老师的示范，选中、输入中的数只留在面板里。
 * 移动支持两次点按，长表在小屏内可以滚动。连线与填数各自记一步，允许留空和改配。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CardsTool } from '../../schema/book-cards.ts';
import { cardsMove, cardsText } from '../../schema/book-cards-moves.ts';
import './book-cards.css';

interface Props {
  tool: CardsTool;
  values: number[];
  readonly?: boolean;
  paper?: HTMLCanvasElement;
  pageRatio?: number;
  send(input: number[]): void;
}
type Spot = { x: number; y: number; w: number; h: number; name: string };
const colors = ['#20746d','#a55a27','#445ca0','#a64364','#5e7b28','#80539c'];
const color = (i: number) => colors[i % colors.length];

function paint(ctx: CanvasRenderingContext2D, {layout:t}: CardsTool, a: number[], paper?: HTMLCanvasElement, pageRatio?: number) {
  const spots: Spot[] = [];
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
  const spot = (x: number, y: number, w: number, h: number, name: string) => spots.push({x,y,w,h,name});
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
      spot(x,y,w,h,title);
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
        spot(x,y,d,d,'第'+(row+1)+'行第'+(col+1)+'点'+(group ? '，第'+group+'组' : ''));
      }
    }
  } else if (t.kind === 'order') {
    const n = t.cards.length, h = 680/n;
    a.slice(0,n).forEach((k,i) => {
      const s = t.cards[k]+result(a[n+k]), y = 10+(i+.5)*h;
      text(String(i+1),172,y,104,42);
      face(605,y,690,h-5,s,Math.min(48,h*.59));
      spot(605,y,690,h,'第'+(i+1)+'位，'+s);
    });
  } else if (t.kind === 'factors') {
    const pair = a[a[0]+1];
    face(550,115,540,150,(pair ? Math.floor(pair/10)+' × '+pair%10 : '□ × □')+' ＝ '+t.deck[a[0]],70,'#fff0cc');
    t.deck.forEach((n,i) => {
      const x = 125+i%6*170, y = 295+Math.floor(i/6)*150;
      face(x,y,148,137,String(n),60,i===a[0] ? '#20746d' : '#e2f4ef',i===a[0] ? 'white' : '#174b47');
      spot(x,y,164,145,'积卡'+n);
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
      spot(x,y,w,h,'第'+(row+1)+'行第'+(col+1)+'列，'+(s||'空格'));
    }
  }
  return spots;
}

export function drawCards(ctx: CanvasRenderingContext2D, tool: CardsTool, values: number[], x: number, y: number,
  width: number, paper?: HTMLCanvasElement, pageRatio?: number) {
  ctx.save(); ctx.translate(x,y); ctx.scale(width/1100,width/1100);
  paint(ctx,tool,values,paper,pageRatio);
  ctx.restore();
}

function Fill({form, put}: {form: 'word'|'divide'|'times'|'answer'; put(value: number): void}) {
  const [fields,set] = useState(['','','']);
  const field = (i: number, label: string, digits: number) =>
    <input aria-label={label} inputMode="numeric" autoComplete="off" placeholder="□" value={fields[i]} onChange={e=>{
      const next = fields.slice();
      next[i] = e.target.value.replace(/\D/g,'').slice(0,digits);
      set(next);
    }} />;
  const [a,b,c] = fields.map(Number);
  const word = form==='word', div = form==='divide';
  const allowed = word ? a && b && c : div ? a && b : fields[0] && (form==='answer' || a);
  return <>
    {field(0,word?'第一个乘数':div?'被除数':'得数',word?1:2)}
    {word && <>×{field(1,'第二个乘数',1)}＝{field(2,'积',2)}</>}
    {div && <>÷{field(1,'除数',1)}</>}
    <button disabled={!allowed} onClick={()=>put(word ? a*1000+b*100+c : div ? a*10+b : a)}>填入</button>
    <button onClick={()=>put(form==='answer'?-1:0)}>擦去</button>
  </>;
}

export function CardsCanvas({tool,values:a,send,readonly,paper,pageRatio}: Props) {
  const t = tool.layout;
  const ref = useRef<HTMLCanvasElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [pick, choose] = useState(-1), [group, setGroup] = useState(1);
  const [factor, first] = useState(0), [swap, exchange] = useState(false);
  const [anchor, grab] = useState(-1);
  useLayoutEffect(()=>{
    setSpots(paint(ref.current!.getContext('2d')!,tool,a,paper,pageRatio));
  },[tool,a,paper,pageRatio]);
  const n = t.kind==='table' ? (t.size??9)**2 : 0;
  function act(input:number[]) {
    if (!readonly && cardsMove(tool,a,input)) send(input);
    choose(-1); first(0); exchange(false);
  }
  function tap(i:number, start=pick) {
    if (readonly) return;
    if (t.kind==='dots') return act([0,i,group]);
    if (t.kind==='factors') return act([0,i]);
    if (start>=0 && start!==i) {
      if (t.kind==='connect') {
        const l = Math.min(i,start), r = Math.max(i,start)-t.left.length;
        if (l<t.left.length && r>=0) return act([0,l,r]);
      }
      if (t.kind==='order') return act([0,start,i]);
      if (swap) return act([3,start,i]);
    }
    exchange(false); choose(i===start ? -1 : i);
  }
  const drag = t.kind==='connect' || t.kind==='order';
  const index = t.kind==='order' ? a[pick] : pick;
  const fixed = t.kind==='table' && t.fixed.some(([i])=>i===pick);
  const covered = !!a[n+pick];
  return <div className="bk-cards-board" data-kind={t.kind}>
    {!readonly && <div className="bk-cards-tools">
      {t.kind==='layer' && <>
        <button disabled={a[0]<=1} onClick={()=>act([0,0])}>拿走一层</button>
        <button onClick={()=>act([0,1])} disabled={a[0]>=9}>添一层</button>
      </>}
      {t.kind==='dots' && <>
        <button disabled={group===1} onClick={()=>setGroup(group-1)}>上一组</button>
        <span style={{color:color(group-1)}}>第 {group} 组</span>
        <button disabled={group===a.length} onClick={()=>setGroup(group+1)}>下一组</button>
      </>}
      {t.kind==='factors' && <>
        <span>{factor ? factor+' × □' : '选两个乘数'}</span>
        {Array.from({length:9},(_,i)=><button key={i} onClick={()=>factor ? act([1,factor*10+i+1]) : first(i+1)}>{i+1}</button>)}
        {factor>0 && <button onClick={()=>first(0)}>重选</button>}
      </>}
      {drag && (pick>=0 && (t.kind==='order' || (t.fill && pick<t.left.length))
        ? <Fill form="answer" key={pick} put={v=>act([1,index,v])} />
        : t.kind==='order' ? '点一张卡填数，再点另一张移到那里' : '两边各点一张连线，再连一次取消')}
      {t.kind==='table' && (pick<0 ? '点格子，填一填、盖一盖或圈十字' : swap
        ? <button onClick={()=>exchange(false)}>点另一格换位 · 取消</button> : <>
          {!fixed && !covered && <Fill form={t.form} key={pick} put={v=>act([0,pick,v])} />}
          {!!a[pick] && <button onClick={()=>act([1,pick])}>{covered?'揭开':'盖住'}</button>}
          <button onClick={()=>act([2,pick])}>{a[n*2]===pick+1?'去十字':'圈十字'}</button>
          {!fixed && !covered && <button onClick={()=>exchange(true)}>换位</button>}
        </>)}
    </div>}
    <div className="bk-cards-sheet">
      <canvas ref={ref} width={1100} height={700} />
      {!readonly && spots.map(({x,y,w,h,name},i)=>
        <button type="button" key={i} aria-label={name} aria-pressed={pick===i || anchor===i} data-spot={i}
          style={{left:(x-w/2)/11+'%',top:(y-h/2)/7+'%',width:w/11+'%',height:h/7+'%'}}
          onPointerDown={e=>{
            if (drag) {e.currentTarget.setPointerCapture(e.pointerId);grab(i);}
          }}
          onPointerCancel={()=>grab(-1)}
          onPointerUp={e=>{
            if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            grab(-1);
            const end = document.elementFromPoint(e.clientX,e.clientY);
            if (!end || !e.currentTarget.parentElement?.contains(end)) return;
            const j = Number(end.getAttribute('data-spot') ?? -1);
            if (j>=0) tap(j, j===i ? pick : i);
          }}
          onClick={e=>{if (!drag || e.detail===0) tap(i);}} />)}
    </div>
  </div>;
}
