/** 逐边量、保持开度、换起点画线和同尺比较，各用题图的几何长度核对。 */
import assert from 'node:assert/strict';
import { edgeSizes,perimeterPlot,transport,loopLength,type Perimeter } from '../src/schema/legacy-math/perimeter.ts';
import { perimeterProblem,perimeterTool } from '../src/schema/legacy-math/perimeter-source.ts';
import { segmentInk } from '../src/schema/legacy-math/ruler.ts';
import { mathDrawing,mathMark } from '../src/schema/legacy-math/model.ts';
import { between } from '../src/schema/legacy-math/straight.ts';
import type { Point } from '../src/schema/book-lesson-story.ts';
const rectangle:Point[]=[[0,0],[30,0],[30,20],[0,20]];
const tool:Perimeter={kind:'perimeter',mode:'量边',limit:8,points:rectangle};
const field={kind:'digits' as const,label:'边长'}, blanks=Array(5).fill(field);
assert.ok(perimeterTool.safeParse(tool).success);
assert.deepEqual(edgeSizes(rectangle),[30,20,30,20]);
assert.equal(loopLength(rectangle),100);
assert.ok(!perimeterTool.safeParse({...tool,mode:'比较'}).success);
assert.ok(!perimeterTool.safeParse({...tool,points:[[0,0],[15,0],[2,0]]}).success);
assert.equal(perimeterProblem(tool,blanks,[['3'],['2'],['3'],['2'],['10']]),undefined);
assert.ok(perimeterProblem(tool,blanks,[['3'],['2'],['3'],['2'],['6']]));
const b={kind:'segment' as const,label:'一周',limit:10};
const draw:Perimeter={...tool,limit:10,mode:'移取',points:[[0,0],[21,0],[21,13.4],[0,13.4]]};
assert.equal(perimeterProblem(draw,[b],[['69','68','70']]),undefined);
assert.ok(perimeterProblem(draw,[b],[['69','67']]));
assert.ok(perimeterProblem(draw,[{...b,limit:9}],[['69']]));
assert.equal(mathMark(b,segmentInk([86,17])),'69');
const compare:Perimeter={...tool,mode:'比较',limit:11,other:[[0,0],[25,0],[25,18],[0,18]]};
const choice={kind:'choice' as const,label:'比一比',choices:['左图长','右图长','一样长']};
assert.equal(perimeterProblem(compare,[choice],[['左图长']]),undefined);
assert.ok(perimeterProblem(compare,[choice],[['右图长']]));
assert.equal(perimeterProblem({...compare,other:rectangle},[choice],[['一样长']]),undefined);
const area:Perimeter={...tool,mode:'量面积'};
const written=Array(3).fill({kind:'text' as const,label:'含单位'});
assert.equal(perimeterPlot(area).legs.length,2);
assert.equal(perimeterProblem(area,blanks.slice(0,3),[['3'],['2'],['6']]),undefined);
assert.equal(perimeterProblem(area,written,[['3厘米','3cm','3'],['2厘米'],['6平方厘米','6cm2']]),undefined);
assert.ok(perimeterProblem(area,written,[['3厘米'],['2厘米'],['6厘米']]));
assert.ok(perimeterProblem(area,blanks.slice(0,3),[['3'],['2'],['10']]));
assert.ok(perimeterProblem({...area,points:[[0,0],[30,0],[35,20],[5,20]]},blanks.slice(0,3),[['3'],['2'],['6']]));
for(const t of [tool,draw,compare,area]){
  const {legs}=perimeterPlot(t);
  assert.equal(mathDrawing({tool:t,prompt:'量',lines:1,blanks:[]}).frames.length,legs.length+3);
  for(const [i,leg]of legs.entries()){
    if(t===tool||t===area||leg.side===0)assert.equal(leg.to[0][0],70);
    else assert.deepEqual(leg.to[0],legs[i-1].to[1]);
    for(let k=0;k<=100;k++){
      const segment=transport(leg,k/100);
      assert.ok(Math.abs(between(...segment)-between(...leg.from))<1e-7);
      assert.ok(segment.every(([x,y])=>x>0&&x<800&&y>0&&y<340));
    }
  }
}
console.log('毫米定位、移取时线长不变、任意端点作图与两个周长同尺比较通过');
