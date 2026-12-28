/** 题图编稿。所有路段和连线按图中点号验算，点号不依赖屏幕坐标，普通配对的答案只在教师侧。 */
import { z } from 'zod';
import { decimalCanonical, decimalKeyValue } from './book-math-decimal-keys.ts';
import { longPairs, linkWidth, canJoin, edgeKey, diagramRoutes, networkSteps, roadLength, shortestRoutes, type Links, type Edge } from './book-math-network.ts';

const id = z.int().min(0).max(9);
const dot = z.strictObject({
  x: z.int().min(35).max(765), y: z.int().min(34).max(306),
  name: z.string().trim().min(1).max(13).regex(/^[^\r\n]+$/),
});
export const linksShape = {
  kind:z.literal('links'), rule:z.enum(['path','pairs','cross','match','boxes']),
  dots:z.array(dot).min(2).max(12), split:z.int().min(1).max(9).optional(),
  equalDecimals:z.literal(true).optional(), unique:z.literal(true).optional(), distinct:z.literal(true).optional(),
  map:z.enum(['任意','最近','最远']).optional(),
  segments:z.array(z.tuple([id,id])).min(1).max(15).optional(),
  roads:z.array(z.tuple([id,id,z.int().min(1).max(9999)])).min(1).max(15).optional(),
};

export function networkDemo(g: Links) {
  const steps = networkSteps(g);
  if(g.map){
    const names=[g.dots[0].name,...steps.flat().map(([,b])=>g.dots[b].name)];
    return names.join('→');
  }
  if (g.rule === 'path') {
    const distances = steps.flat().map(([a,b])=>roadLength(g,a,b)!);
    return distances.join('+') + '=' + distances.reduce((s,n)=>s+n,0) + '（米）';
  }
  const counts = steps.map(row=>row.length);
  return counts.length > 1 ? counts.join('+') + '=' + steps.flat().length : '共' + steps.flat().length + '条';
}

export function linkProblem(g: Links, keys: string[]) {
  const n = g.dots.length;
  if(g.rule==='boxes'){
    if(n!==12||g.split!==4||new Set(g.dots.map(p=>p.name)).size!==n||
      g.dots.some(({name,x,y},i)=>x!==[400,108,692][Math.floor(i/4)]||y!==44+i%4*84||
        (i<4?!/^[红黄蓝绿]{6}$/.test(name):!/^(一定|可能|不可能)摸到[红黄蓝绿]球$/.test(name))))return '四盒各放六个球，两侧各列四个说法';
    const lines=networkSteps(g);
    if(lines.length!==4||new Set(lines.flat().map(e=>e[1])).size!==8)return '每个盒子和说法都要有能连的另一端';
  }
  if (n > 10 && g.rule!=='boxes' && (n !== 12 || g.rule !== 'match' || !g.unique || g.split !== 6 ||
      g.dots.some((p,i) => p.name.length > 6 || linkWidth(g,i) < p.name.length*17 ||
        g.dots.slice(0,i).some(q => Math.abs(p.y-q.y) < 60 && Math.abs(p.x-q.x) < 122))))
    return '十二点请排为六组独立配对，点框之间留空';
  if (g.dots.some(p=>p.name.length>9) && (!longPairs(g) ||
      g.dots.some(({x,y,name},i)=>linkWidth(g,i)<name.length*18 || g.dots.some((q,j)=>
        j<i && Math.abs(y-q.y)<60 && Math.abs(x-q.x)<(linkWidth(g,i)+linkWidth(g,j))/2+6))))
    return '长读法请在配对图中分列放置，给字框留出足够空间';
  if (g.dots.some(({x,y},i)=>g.dots.slice(0,i).some(p=>Math.hypot(x-p.x,y-p.y) < 60))) return '图中两个点太近';
  if ((g.rule === 'path') !== !!(g.roads||g.segments) || !!g.map!==!!g.segments || g.map&&g.roads || (g.rule === 'match' || g.rule === 'cross' || g.rule === 'boxes') !== !!g.split ||
      g.split && g.split >= n || g.unique && (g.rule !== 'match' || g.split! * 2 > n) ||
      g.distinct && g.rule !== 'cross') return '连线的分组、限制或道路与题型不符';
  if (g.map && (g.dots.some(d=>d.y>279||d.name.length>1)||
      g.dots[0].x<89||g.dots.at(-1)!.x>711))return '路线图为路程条留出下方空白，路口用单字，起终点两旁留出标记位置';
  if (g.equalDecimals) {
    if (g.rule !== 'match' || !g.unique || g.dots.some(d=>!decimalKeyValue('等值',d.name))) return '请用两组十进制数一一配对';
    // 题中可能同时有两个找不到伙伴的数，不能用“全都连完”判断。
    const values=g.dots.map(d=>decimalCanonical(d.name));
    const left=values.slice(0,g.split),right=values.slice(g.split);
    if ([left,right].some(row=>new Set(row).size!==row.length)) return '同组中有相等的数，配对不唯一';
    const edges:Edge[]=[];
    left.forEach((v,i)=>{
      const j=right.indexOf(v);
      if(j>=0)edges.push([i,left.length+j]);
    });
    if (!edges.length || keys.length!==1 || keys[0]!==edgeKey(edges)) return '只连出数值相等的各对，没伙伴的数不连';
    return;
  }
  if (g.rule === 'match') {
    if (keys.some(key => {
      if (!/^[A-L]{2}(,[A-L]{2})*$/.test(key)) return true;
      const edges: Edge[] = key.split(',').map(s=>[s.charCodeAt(0)-65,s.charCodeAt(1)-65]);
      return edgeKey(edges) !== key || edges.length !== g.split || edges.some(([a,b],i)=>a !== i || !canJoin(g,a,b)) ||
        (g.unique && new Set(edges.map(([,b])=>b)).size !== edges.length);
    })) return '配对须从每一个出发点各连一次';
    return;
  }
  if ((g.segments??g.roads)?.some(([a,b],i,r)=>a === b || a >= n || b >= n ||
      r.slice(0,i).some(([x,y])=>a === x && b === y || a === y && b === x))) return '路段重复或不存在';
  const expected = g.map ? diagramRoutes(g).map(r=>edgeKey(r.edges)) : g.rule === 'path' ? shortestRoutes(g).map(r=>edgeKey(r.edges)) : [edgeKey(networkSteps(g).flat())];
  if (!expected.length || expected.length !== keys.length || !expected.every(k=>keys.includes(k)))
    return '应允许全部符合条件的路线或连线';
}
