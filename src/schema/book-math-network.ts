/**
 * 课本中的路线、两两连线和搭配。每条线以两端的点号存入原笔，换屏不改点号。
 * 比路线时先按连通顺序走一遍，核对一般连线时只看无向边的集合。
 */
import type { LinksSlot } from './book-answer.ts';
import type { MathBlank } from './book-math-lesson.ts';
import { swipe, tap } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';

export type Links = Extract<MathBlank, { kind:'links' }>;
export type Edge = [number,number];
// 大数的中文读法常超过九个字。左右两列时给长读法多留空间，命中范围随字框一起变宽。
export const longPairs=(g:Links)=>g.rule==='match'&&(g.dots.length===12||g.dots.some(p=>p.name.length>9));
export function linkWidth(g:Links,i:number){
  const {x,name}=g.dots[i];
  if(g.rule==='boxes')return i<4?148:202;
  return Math.min(g.dots.length===12?116:longPairs(g)?336:142,Math.max(50,name.length*25+22),2*(Math.min(x,800-x)-4));
}
type Ink = [number, number][][];
const letter = (n: number) => String.fromCharCode(n+65);
const pair = (a: number,b: number) => a < b ? letter(a)+letter(b) : letter(b)+letter(a);
export const edgeKey = (edges: Edge[]) => edges.map(([a,b])=>pair(a,b)).sort().join(',');

export function roadLength(graph: Links, a: number, b: number) {
  if(graph.map){
    const p=graph.dots[a],q=graph.dots[b];
    if(p&&q&&graph.segments?.some(([i,j])=>a===i&&b===j||a===j&&b===i))return Math.hypot(q.x-p.x,q.y-p.y);
    return;
  }
  return graph.roads?.find(([i,j]) => a === i && b === j || a === j && b === i)?.[2];
}

/** 每端只属于一个分组。搭配数字时可以排除“自己和自己配”。 */
export function canJoin(g: Links, a: number, b: number) {
  if (a === b || !Number.isInteger(a) || !Number.isInteger(b) || !g.dots[a] || !g.dots[b]) return false;
  if (g.rule === 'path') return !!roadLength(g,a,b);
  if (g.rule === 'pairs') return true;
  return (a < g.split!) !== (b < g.split!) && (!g.distinct || g.dots[a].name !== g.dots[b].name);
}

export function joinDots(g: Links, edges: Edge[], a: number, b: number): Edge[] {
  if (!canJoin(g,a,b)) return edges;
  if (g.rule === 'path') {
    if (a !== (edges.at(-1)?.[1] ?? 0)) return edges;
    if (edges.at(-1)?.[0] === b) return edges.slice(0,-1);
    if (a === g.dots.length-1 || edges.some(([i]) => b === i)) return edges;
    return [...edges,[a,b]];
  }
  if (edges.some(([x,y]) => pair(x,y) === pair(a,b))) return edges.filter(([x,y]) => pair(x,y) !== pair(a,b));
  if (g.rule === 'match') {
    const l = Math.min(a,b), r = Math.max(a,b);
    const keep = edges.filter(([x,y]) => Math.min(x,y) !== l && (!g.unique || Math.max(x,y) !== r));
    return [...keep,[l,r]];
  }
  return [...edges,[a,b]];
}

export const linkInk = (edges: Edge[]): Ink => edges.map(([a,b])=>[[a+1,4],[b+1,4]]);
export function readLinks(g: Links, ink: Ink) {
  let edges: Edge[] = [];
  for (const stroke of ink) {
    if (stroke.length !== 2 || stroke.some(([,y]) => y !== 4)) return;
    const next = joinDots(g,edges,stroke[0][0]-1,stroke[1][0]-1);
    if (next.length !== edges.length + 1) return;
    edges = next;
  }
  return edges;
}

// 公开槽的点序就是旧原笔的点号。只开放分组一一配对，路线、自由连线和有余项的题继续用原规则。
export function matchGraph({ label, dots, split }: LinksSlot): Links {
  return { kind: 'links', rule: 'match', unique: true, label, dots, split };
}
export function readMatch(slot: LinksSlot, ink: Ink) {
  if (ink.length > slot.split) return;
  return readLinks(matchGraph(slot), ink);
}

export function markedLinks(g: Links, ink: Ink) {
  const edges = readLinks(g,ink);
  if (edges?.length) return edgeKey(edges);
}

type Route = { edges: Edge[]; metres: number };
/** 题图至多十个点、十五条路。按已走距离剪枝，保留同长的所有最短路线。 */
export function shortestRoutes(g: Links) {
  let routes: Route[] = [], best = Infinity;
  function walk(at: number, edges: Edge[], metres: number) {
    if (metres > best) return;
    if (at === g.dots.length-1) {
      if (metres < best) routes = [];
      best = metres;
      routes.push({edges,metres});
      return;
    }
    for (let j=0; j<g.dots.length; j++) {
      const step = roadLength(g,at,j);
      if (step && !edges.some(([x])=>x === j)) walk(j,[...edges,[at,j]],metres+step);
    }
  }
  walk(0,[],0);
  return routes;
}

/** 未标米数的示意图按图上同一比例比较。每个路口只过一次，保留等长的不同走法。 */
export function diagramRoutes(g: Links, which=g.map) {
  const all:{edges:Edge[];length:number}[]=[];
  function walk(at:number,edges:Edge[],length:number){
    if(at===g.dots.length-1){all.push({edges,length});return;}
    for(let i=0;i<g.dots.length;i++){
      const d=roadLength(g,at,i);
      if(d&&!edges.some(([a])=>a===i))walk(i,[...edges,[at,i]],length+d);
    }
  }
  walk(0,[],0);
  if(!which||which==='任意')return all;
  const distance=which==='最近'?Math.min:Math.max;
  const best=distance(...all.map(r=>r.length));
  return all.filter(r=>Math.abs(r.length-best)<1e-7);
}

/** 一定、可能、不可能是这张分类图中互斥的三类。图上允许自由改连，只在示范和核对时判断。 */
export function boxFits(balls:string,sentence:string){
  const color=sentence.at(-2);
  if(!color)return false;
  const all=[...balls].every(c=>c===color);
  return sentence.startsWith('一定')?all:sentence.startsWith('不可能')?!balls.includes(color):
    !all&&balls.includes(color);
}

export function networkSteps(g: Links): Edge[][] {
  if(g.map)return diagramRoutes(g)[0]?.edges.map(edge=>[edge])??[];
  if (g.rule === 'path') return shortestRoutes(g)[0]?.edges.map(edge=>[edge]) ?? [];
  const groups: Edge[][] = [];
  for (let i=0; i<g.dots.length; i++) {
    const row: Edge[] = [];
    for (let j=i+1; j<g.dots.length; j++) if (canJoin(g,i,j) &&
      (g.rule!=='boxes'||boxFits(g.dots[i].name,g.dots[j].name))) row.push([i,j]);
    if (row.length) groups.push(row);
  }
  return groups;
}

export function networkDrawing(g: Links, plan: ReturnType<typeof layout>) {
  for (const row of networkSteps(g)) {
    const [a,b] = row[0], p = g.dots[a], q = g.dots[b];
    if (g.rule === 'path') plan.add('group', swipe([p.x,p.y],[q.x,q.y]),undefined,'沿着道路走到下一站');
    else plan.add('ready', tap(p.x,p.y),undefined,g.rule==='boxes'?'从这个盒子出发，找出两边符合的说法':'从这个点出发，连尚未配过的点');
  }
}
