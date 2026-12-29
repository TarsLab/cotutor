/** 核对折前折后面积、折痕两端距离和方格六边形的两种分法，试画的辅助线不影响独立答案。 */
import assert from 'node:assert/strict';
import {areaNotes,areaTasks,cutOutline,flapAt,oldFlap,paperAreaWork,partsOfSix,sixCorners} from '../src/schema/legacy-math/paper-area.ts';
import {paperAreaProblem} from '../src/schema/legacy-math/paper-area-source.ts';
import {outlineArea} from '../src/schema/legacy-math/area-parts.ts';

for(const task of areaTasks){
  const {keys,demo}=paperAreaWork(task),tool={kind:'paperArea' as const,task};
  const blanks=keys.map(()=>({kind:'decimalKeys' as const,mode:'等值' as const,suffix:'平方厘米',label:'面积'}));
  assert.equal(paperAreaProblem(tool,blanks,demo,keys.map(k=>[k])),undefined);
  assert.ok(paperAreaProblem(tool,blanks,demo,keys.map(()=>['0'])));
}
const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-8);
near(outlineArea(cutOutline),14);
near(outlineArea(flapAt(0)),3.75);
near(outlineArea(flapAt(.5)),0);
near(outlineArea(flapAt(1)),3.75);
near(7.5*5-outlineArea(oldFlap)-outlineArea(flapAt(1)),30);
const [x,y]=flapAt(1)[1];
near(Math.hypot(x-7.5,y),5);
near(Math.hypot(x-6,y-5),1.5);
assert.ok(x<6&&x>4&&y<5&&y>3);
assert.deepEqual(partsOfSix.map(outlineArea),[25,7,5,2.5]);
assert.equal(outlineArea(sixCorners),39.5);
assert.equal(outlineArea(sixCorners),7*8-(2+5+2+5+2+.5));
assert.ok(areaNotes([[[1,3],[8,3]]]).includes('（1,3）到（8,3）'));
assert.equal(areaNotes([[[1,3],[11,3]]]),'');
