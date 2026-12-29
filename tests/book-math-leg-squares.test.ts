/** 检查三组图的边长、垂直和面积。逐帧用分离轴检查滑动时四片均未出界、拉伸或互相穿过。 */
import assert from 'node:assert/strict';
import type {Point} from '../src/schema/book-lesson-story.ts';
import {legSets,threeSquares,fourPieces,type LegSquares} from '../src/schema/legacy-math/leg-squares.ts';
import {legSquaresProblem} from '../src/schema/legacy-math/leg-squares-source.ts';
import {outlineArea} from '../src/schema/legacy-math/area-parts.ts';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8);
const lengths=(ps:Point[])=>ps.map(([x,y],i)=>{
  const [u,v]=ps[(i+1)%ps.length];return Math.hypot(x-u,y-v);
});
const square=(ps:Point[],n:number)=>{
  for(const u of lengths(ps))near(u,n);
  near(outlineArea(ps),n*n);
};
const separated=(ps:Point[],qs:Point[])=>[ps,qs].some(r=>r.some(([x,y],i)=>{
  const [u,v]=r[(i+1)%3];
  const dot=([a,b]:Point)=>a*(v-y)-b*(u-x);
  return Math.min(...ps.map(dot))>=Math.max(...qs.map(dot))-1e-7||
    Math.min(...qs.map(dot))>=Math.max(...ps.map(dot))-1e-7;
}));
for(const sides of legSets){
  const t:LegSquares={kind:'legSquares',sides};
  const {shapes,triangle,a,b,c,keys,demo}=threeSquares(t);
  near(outlineArea(triangle),a*b/2);
  shapes.forEach((s,i)=>square(s,[a,b,c][i]));
  const blanks=keys.map(()=>({kind:'decimalKeys' as const,label:'面积',mode:'等值' as const,suffix:'平方厘米'}));
  assert.equal(legSquaresProblem(t,blanks,demo,keys.map(k=>[k])),undefined);
  assert.ok(legSquaresProblem(t,blanks,demo,keys.map(k=>[k]).reverse()));
  const comp={...t,compare:true as const},b1={kind:'choice' as const,label:'比较',choices:[...'＜＝＞']};
  assert.equal(legSquaresProblem(comp,[b1],threeSquares(comp).demo,[['＝']]),undefined);
  assert.ok(legSquaresProblem(comp,[b1],demo,[['＞']]));
  for(let k=0;k<=200;k++){
    const {n,triangles,green,blue,yellow}=fourPieces(t,k/200);
    if(!k){square(green,a);square(blue,b);square(yellow,c);near(n*n-2*a*b,c*c);}
    for(const [i,p]of triangles.entries()){
      near(outlineArea(p),a*b/2);
      lengths(p).forEach((x,j)=>near(x,[a,c,b][j]));
      assert.ok(p.flat().every(x=>x>=-1e-8&&x<=n+1e-8));
      for(const q of triangles.slice(i+1))assert.ok(separated(p,q),[sides,k,i].join());
    }
  }
}
