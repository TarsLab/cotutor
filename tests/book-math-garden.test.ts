/** 用逐格数边和数草坪的办法独立复算，防止把花坛边计入栅栏或把花坛也算成草坪。 */
import assert from 'node:assert/strict';
import { gardenTool, gardenProblem } from '../src/schema/legacy-math/garden-source.ts';
import { gardenMeasures,gardenPlot,type Garden } from '../src/schema/legacy-math/garden.ts';
import { between } from '../src/schema/legacy-math/straight.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const t:Garden={kind:'garden',width:9,height:6,side:6,flower:3,ask:'草坪'};
const blank={kind:'digits',label:'数量'} as const;
assert.ok(gardenTool.safeParse(t).success);
assert.deepEqual(gardenMeasures(t),{length:12,breadth:9,bed:9,left:45,right:27,grass:72,fence:42});
assert.equal(gardenProblem(t,[blank,blank],[['9'],['72']]),undefined);
assert.ok(gardenProblem(t,[blank,blank],[['9'],['81']]));
assert.equal(gardenProblem({...t,ask:'栅栏'},[blank],[['42']]),undefined);
assert.ok(gardenProblem({...t,ask:'栅栏'},[blank],[['54']]));
assert.ok(!gardenTool.safeParse({...t,flower:6}).success);
for(const ask of ['草坪','栅栏'] as const)assert.equal(mathDrawing({prompt:'想想',tool:{...t,ask},blanks:[],lines:2}).frames.length,5);
let count=0;
for(let w=4;w<=12;w++)for(let h=4;h<=w;h++)for(let s=4;s<=10;s++)for(let f=2;f<Math.min(h,s);f++){
  const shape={...t,width:w,height:h,side:s,flower:f};
  if(!gardenTool.safeParse(shape).success)continue;
  count++;
  const {length:l,breadth:b,grass,fence}=gardenMeasures(shape);
  const {shifted,unit}=gardenPlot(shape);
  function cover(x:number,y:number){
    return Number(x>=0&&x<w&&y>=s-f&&y<s-f+h)+Number(x>=w-f&&x<w-f+s&&y>=0&&y<s);
  }
  let squares=0,edges=0;
  for(let x=0;x<l;x++)for(let y=0;y<b;y++){
    if(cover(x,y)===1)squares++;
    if(cover(x,y))edges+=[cover(x-1,y),cover(x+1,y),cover(x,y-1),cover(x,y+1)].filter(n=>!n).length;
  }
  assert.equal(squares,grass);
  assert.equal(edges,fence);
  for(const [u,v] of [[0,0],[.6,0],[1,.4],[1,1]]){
    const perimeter=shifted(u,v).reduce((sum,[a,z])=>sum+between(a,z),0);
    assert.ok(Math.abs(perimeter/unit-edges)<1e-7);
  }
}
assert.ok(count>100);
console.log('逐格核对净面积和等长平移通过',count);
