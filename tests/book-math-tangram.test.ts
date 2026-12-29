/** 检查七巧板的七块恰好铺满原正方形。平移比角不缩放板子，两块小板沿等长直角边拼合。 */
import assert from 'node:assert/strict';
import type { Point } from '../src/schema/book-lesson-story.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { directionSize } from '../src/schema/legacy-math/angle.ts';
import { between } from '../src/schema/legacy-math/straight.ts';
import { centerOf, compareTiles, pairTiles, puzzle, tileNames, type Tangram } from '../src/schema/legacy-math/tangram.ts';
import { tangramProblem } from '../src/schema/legacy-math/tangram-source.ts';

const cross=(p:Point,q:Point,r:Point)=>(p[0]-r[0])*(q[1]-r[1])-(p[1]-r[1])*(q[0]-r[0]);
const contains=(ps:Point[],r:Point)=>{
  const all=ps.map((p,i)=>cross(p,ps[(i+1)%ps.length],r));
  return all.every(a=>a>=0)||all.every(a=>a<=0);
};
for(let x=264.31;x<536;x+=3) for(let y=34.71;y<306;y+=3)
  assert.equal(puzzle.filter(p=>contains(p,[x,y])).length,1);
const sizes=puzzle.map(ps=>Math.abs(ps.reduce((s,p,i)=>s+cross(p,ps[(i+1)%ps.length],[0,0]),0))/68**2);
assert.deepEqual(sizes,[8,8,4,2,2,4,4]);
for(const p of puzzle) assert.ok(contains(p,centerOf(p)));
for(let k=0;k<=10;k++){
  const pieces=compareTiles(k/10,k/10);
  for(const [i,[a,b,c]] of pieces.entries()){
    assert.equal(directionSize(a,b,c)?.name,'锐角');
    assert.equal(directionSize(b,a,c)?.name,'直角');
    assert.ok(Math.abs(between(a,b)/222-[1,Math.SQRT1_2,.5][i])<1e-7);
  }
  const [a,b]=pairTiles(k/10);
  assert.equal(between(a[1],a[2]),between(b[0],b[1]));
  assert.ok(a[1][0]<=b[1][0]);
  if(k===10){
    assert.deepEqual(a[1],b[1]);
    assert.deepEqual(a[2],b[0]);
    assert.equal(cross(a[0],b[0],b[2])!==0,true);
    assert.equal(cross(a[0],a[1],b[2]),0);
    assert.equal(directionSize(a[2],a[0],b[2])?.name,'直角');
  }
}
const choice=(label:string):MathBlank=>({label,kind:'choice',choices:['锐角','直角','钝角']});
function check(mode:Tangram['mode'],fields:MathBlank[],demo:string,keys:string[]){
  const tool={kind:'tangram',mode} as const;
  const answers=keys.map(value=>[value]);
  assert.equal(tangramProblem(tool,fields,[demo],answers),undefined);
  assert.ok(tangramProblem(tool,fields,[demo],[['错位'],...answers.slice(1)]));
  const {frames}=mathDrawing({tool,prompt:'试一试',blanks:fields,lines:1});
  assert.equal(frames.length,mode==='辨形'?4:5);
}
check('拼板',[choice('上面'),choice('左下')],'上面是直角，左下是锐角',['直角','锐角']);
check('比角',[{kind:'choice',label:'锐角',choices:['一样大','不一样大']}],'五块板的直角一样大，锐角也一样大',['一样大']);
check('辨形',[{kind:'links',label:'配对',rule:'match',split:7,
  dots:[...tileNames,'三角形','正方形','平行四边形'].map((name,i)=>({name,x:80+70*i,y:110}))}],
  '5块三角形、1块正方形、1块平行四边形',['AH,BH,CH,DH,EH,FI,GJ']);
console.log('七巧板拼图、大小板比角、同长边拼合和外轮廓核对通过');
