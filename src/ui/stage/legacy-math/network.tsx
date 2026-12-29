/**
 * 描路线和连线共用一张点图。跟学逐步走，答卷只画孩子选的边。操作按钮不截进交卷图，
 * 不显示最短值或尚未连出的配对。触屏可依次点两端，也可从一个点拖向另一个点。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { ballColors } from '../../../schema/legacy-math/chance-draw.ts';
import { CubeFace } from './cube-face.tsx';
import { capturePencil, usePencilCancel } from '../pencil.tsx';
import { longPairs, linkWidth, networkSteps, diagramRoutes, roadLength, joinDots, readLinks, linkInk, type Edge, type Links } from '../../../schema/legacy-math/network.ts';
import type { BookInk } from '../../../schema/index.ts';

const ink = '#193f50', selected = '#087565', blue = '#1462aa', orange = '#b45b20';
function Link({ g, edge, progress=1, road }: { g:Links; edge:Edge; progress?:number; road?:number|true }) {
  let [p,q] = edge.map(i=>g.dots[i]);
  if(g.rule==='boxes'){
    const i=Math.min(...edge),j=Math.max(...edge),side=j<8?-1:1;
    p={...g.dots[i],x:400+73*side,y:g.dots[i].y+(j%4-1.5)*12};
    q={...g.dots[j],x:400+191*side,y:g.dots[j].y+(i-1.5)*11};
  }
  const a = q.x-p.x, b = q.y-p.y;
  const vertical = Math.abs(a)<Math.abs(b);
  const x = (p.x+q.x)/2 + (vertical ? 43 : 0), y = (p.y+q.y)/2 + (vertical ? 1 : -16);
  return <g data-link-edge={road ? undefined : edge.join('-')}>
    <path d={'M'+p.x+' '+p.y+'l'+a*progress+' '+b*progress}
      stroke={road ? g.map ? '#d5ad45' : '#cdd5cc' : g.rule==='boxes'?['#216997','#b04d1c','#684db0','#186843'][Math.min(...edge)]:selected} strokeWidth={road ? 12 : g.rule === 'path' ? 6.5 : 3.5} strokeLinecap="round"/>
    {typeof road==='number' && <text x={x} y={y+2} fill={ink} fontSize="21">{road}米</text>}
  </g>;
}

const lengthOf=(g:Links,edges:Edge[])=>edges.reduce((s,[a,b])=>s+(roadLength(g,a,b)??0),0);
function Net({ g, edges, at, partial, previous, pictures }: { pictures?:string[]; g:Links; edges:Edge[]; at?:number; partial?:{row:Edge[];t:number}; previous?:number }) {
  const route = g.rule === 'path';
  const scale=g.map?560/Math.max(1,...diagramRoutes(g,'任意').map(r=>r.length)):0;
  const walked=g.map?(lengthOf(g,edges)+(partial?lengthOf(g,partial.row)*partial.t:0))*scale:0;
  return <g textAnchor="middle">
    {g.segments?.map((edge,i)=><Link key={i} g={g} edge={edge} road/>)}
    {g.map&&<g fill={ink} fontSize="22">
      <text x="88" y="329">走过的路</text>
      {previous!==undefined&&<path d={'M155 313h'+previous*scale} stroke="#92a1a9" strokeWidth="7" strokeDasharray="8 4"/>}
      {walked>0&&<path d={'M155 326h'+walked} stroke={selected} strokeWidth="8"/>}
    </g>}
    {g.roads?.map(([a,b,len],i)=><Link key={i} g={g} edge={[a,b]} road={len}/>)}
    {edges.map((edge,i)=><Link g={g} edge={edge} key={'e'+i}/>)}
    {partial?.row.map((edge,i)=><Link g={g} edge={edge} progress={Math.min(1,Math.max(0,partial.t*partial.row.length-i))} key={'t'+i}/>)}
    {g.dots.map(({x,y,name},i)=>{
      const w = linkWidth(g,i);
      const color = i === at ? orange : edges.some(edge=>edge.includes(i)) ? selected : blue;
      // 三视图直接连方向和图形，触区覆盖整幅小图，窄屏无需往返查图号。
      if(pictures)return <g key={i} data-dot={i} transform={'translate('+x+' '+y+')'}>
        <rect x="-98" y="-66" width="196" height="132" rx="18" fill={i===at?'#fff5df':'#fffef9'} stroke={color} strokeWidth={i===at?8:4}/>
        {i<3?<text y="19" fontSize="56" fill={color}>{name}</text>:
          <g transform="scale(.73)"><CubeFace s={pictures[i-3]}/></g>}
      </g>;
      if(g.rule==='boxes'&&i<4)return <g key={i} data-dot={i} transform={`translate(${x} ${y})`}>
        <rect x="-74" y="-36" width="148" height="72" rx="12" fill={i===at?'#fff0d2':'#f0f8fb'} stroke={color} strokeWidth={i===at?5:3}/>
        <text x="-53" y="10" fontSize="28" fill={ink}>{i+1}</text>
        {[...name].map((c,k)=><circle key={k} r="12" cx={-16+33*(k%3)} cy={k<3?-16:16}
          stroke={ink} strokeWidth="1.3" fill={ballColors[c as keyof typeof ballColors]}/>)}
      </g>;
      const label = route && i === 0 ? '起点' : route && i === g.dots.length-1 ? '终点' : '';
      return <g key={i} data-dot={i}>
        <rect x={x-w/2} y={y-25} width={w} height="50" rx={w<=52?25:14} fill={i===at?'#fff5df':'#fffef9'} stroke={color} strokeWidth={i===at?4:2.5}/>
        <text x={x} y={y+8} fill={color} fontSize={Math.min(26,(w-9)/name.length)}>{name}</text>
        {label && <text x={g.map?x+(i===0?-61:61):x} y={g.map?y+7:y+(y < 170 ? -33 : 49)} fontSize="19" fill={ink}>{label}</text>}
      </g>;
    })}
  </g>;
}

export function NetworkPicture({ graph:g, step, fraction }: {graph:Links; step:number; fraction:number}) {
  const lines = networkSteps(g), row = lines[step];
  return <Net g={g} at={row?.[0][0]} edges={lines.slice(0,step).flat()} partial={row ? {row,t:fraction} : undefined}/>;
}

type Ink = BookInk['ink'];
type Props = { pictures?:string[]; g:Links; id:string; ink:Ink; disabled:boolean; onChange(ink:Ink):void;
  match?: { edit?():void; undo?():void } };
type Pointer = PointerEvent<SVGSVGElement>;
export function NetworkPaper({ g, pictures, id, ink, disabled:busy, onChange, match }:Props) {
  const disabled = busy || !!match?.edit;
  const [first, start] = useState<number>();
  const [previous,remember] = useState<number>();
  const [to, aim] = useState<Edge>();
  const gesture = useRef<{pointer:number; surface:SVGSVGElement; from:number; moved:boolean}>();
  const interrupted = useRef<number | undefined>(undefined);
  const reset = () => {
    gesture.current = undefined;
    interrupted.current = undefined;
    aim(undefined);
    start(undefined);
  };
  usePencilCancel(gesture, reset);
  useLayoutEffect(() => {
    reset();
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, [id, disabled]);
  const edges = readLinks(g,ink) ?? [];
  // 窄屏连线图会等比缩小，给一一配对的文字题加上等价的大按钮。与点图共用同一份边。
  const compact = g.rule === 'match' && g.unique && !pictures && !longPairs(g);
  const path = g.rule === 'path';
  const at = path ? edges.at(-1)?.[1] ?? 0 : first;
  const save = (next:Edge[]) => { start(undefined); if (next !== edges) onChange(linkInk(next)); };
  const select = (i:number) => {
    if (disabled || gesture.current || i < 0) return;
    if (at === undefined) start(i);
    else if (i === at) start(undefined);
    else {
      const next = joinDots(g,edges,at,i);
      if (next === edges && !path) start(i);
      else save(next);
    }
  };
  function index(e:Pick<Pointer,'currentTarget'|'clientX'|'clientY'>) {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return -1;
    const pos = new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    let nearest = -1, distance = Infinity;
    for (const [i,p] of g.dots.entries()) {
      const dx = Math.abs(p.x-pos.x), dy = Math.abs(p.y-pos.y);
      const d = Math.hypot(dx,dy);
      if (dx <= (pictures?101:Math.max(39,linkWidth(g,i)/2+5)) && dy <= (pictures?81:39) && d < distance) {
        distance = d; nearest = i;
      }
    }
    return nearest;
  }
  const cancel = (e:Pointer) => {
    const p = gesture.current;
    if (p?.pointer !== e.pointerId) return;
    if (match) return reset();
    if (e.pointerType === 'touch' && !p.moved) interrupted.current = p.from;
    gesture.current = undefined; aim(undefined);
  };
  return <div className="bk-net-paper" data-match={match && edges.length}
    onKeyDown={e => { if (e.key === 'Escape') { reset(); e.stopPropagation(); } }}>
    <svg viewBox={pictures?"0 -24 800 388":"0 0 800 340"} data-paper-cell={id} role="group" aria-label={g.label}
      style={disabled ? { touchAction:'pan-y',cursor:'default' } : undefined}
      onPointerDown={e=>{
        const from = index(e);
        interrupted.current = undefined;
        if (disabled || e.button !== 0 || from < 0 || gesture.current) return;
        capturePencil(e); e.stopPropagation();
        gesture.current = {pointer:e.pointerId,surface:e.currentTarget,from,moved:false};
      }}
      onPointerMove={e=>{
        const p = gesture.current;
        if (p?.pointer !== e.pointerId) return;
        const end = index(e);
        if (end !== p.from) p.moved = true;
        if (!p.moved) return;
        const m = e.currentTarget.getScreenCTM();
        if (!m) return reset();
        const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
        aim([point.x,point.y]);
      }}
      onPointerUp={e=>{
        const p = gesture.current;
        if (p?.pointer !== e.pointerId) return;
        const end = index(e);
        gesture.current = undefined; aim(undefined);
        if (disabled || end < 0) return;
        if (end !== p.from) save(joinDots(g,edges,p.from,end));
        else if (!p.moved) select(p.from);
      }}
      onPointerCancel={cancel} onLostPointerCapture={cancel}
      onClick={e=>{
        const k = interrupted.current;
        interrupted.current = undefined;
        if (k !== undefined && k === index(e)) select(k);
      }}>
      <Net g={g} edges={edges} at={at} previous={previous} pictures={pictures}/>
      {to && gesture.current && <path data-paper-nav="" d={'M'+g.dots[gesture.current.from].x+' '+g.dots[gesture.current.from].y+'L'+to.join(' ')}
        fill="none" stroke={blue} strokeWidth="4" strokeDasharray="8 4"/>}
      {g.dots.map(({x,y,name},i)=><circle key={i} cx={x} cy={y} r={pictures?80:30} role="button" aria-label={name}
        aria-pressed={i===at} aria-disabled={disabled} data-link-index={i} fill="transparent" tabIndex={disabled?-1:0}
        onKeyDown={e=>{ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) select(i); } }}/>)}
    </svg>
    {g.rule==='boxes'&&<div data-paper-nav>
      <div className="bk-math-options">
        {g.dots.slice(0,4).map(({name},i)=><button type="button" key={i} aria-pressed={at===i}
          disabled={disabled} onClick={()=>select(i)}>{i+1}号盒 · {name}</button>)}
      </div>
      <div className="bk-math-options">
        {g.dots.slice(4).map(({name},j)=>{
          const boxes=edges.filter(e=>e.includes(4+j)).map(e=>Math.min(...e)+1).sort();
          return <button type="button" key={j} aria-pressed={at===4+j} disabled={disabled} onClick={()=>select(4+j)}>
            {name}{boxes.length?' · '+boxes.join('、')+'号':''}
          </button>;
        })}
      </div>
    </div>}
    {!match?.edit && (compact || longPairs(g))&&<div className="bk-net-pairs" data-compact={compact||undefined} data-six={g.dots.length===12||undefined} data-paper-nav="">
      {[0,g.split!].map((from,col)=><div key={from} className="bk-math-options">
        {g.dots.slice(from,col?undefined:g.split).map(({name},j)=>{
          const i=from+j,edge=edges.find(e=>e.includes(i));
          // 点名本身可能带圈号。配对格直接显示与它相连的点，避免把组号看成图号。
          const text = !edge ? name : match ? <><span>{name}</span> ↔ <span>{g.dots[edge[0] === i ? edge[1] : edge[0]].name}</span></>
            : '①②③④⑤⑥⑦⑧⑨'[Math.min(...edge)] + ' · ' + name;
          return <button type="button" key={i} disabled={disabled} aria-pressed={i===at}
            onClick={()=>select(i)}>{text}</button>;
        })}
      </div>)}
    </div>}
    {match ? <div className="bk-math-options" data-paper-nav="">
      {match.edit ? <button type="button" disabled={busy} onClick={match.edit}>改连</button> : <>
        <span>点两端或拖动连线，再连一次可取消</span>
        <button type="button" disabled={disabled || (first == null && !match.undo)}
          onClick={() => {
            if (gesture.current) return;
            if (first != null) start(undefined);
            else match.undo?.();
          }}>撤销</button>
        <button type="button" disabled={disabled || !edges.length}
          onClick={() => { if (!gesture.current) save([]); }}>清空</button>
      </>}
    </div> : <div className="bk-math-options" data-paper-nav="">
      <span>{g.map?'依次点路口。走到终点后重来，虚线留下上次的长度':path?'从起点沿路依次点选地点':'点两个位置连线，再连一次可取消'}</span>
      <button type="button" disabled={disabled || !(edges.length || first != null)} onClick={()=>
        first != null ? start(undefined) : save(edges.slice(0,-1))}>退一步</button>
      <button type="button" disabled={disabled} onClick={()=>{if(g.map&&at===g.dots.length-1)remember(lengthOf(g,edges));save([]);}}>重来</button>
    </div>}
  </div>;
}
