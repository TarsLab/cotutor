/** 各次展开都应满足一层半个、相邻两层拼成一只。 */
import assert from 'node:assert/strict';
import {stripWork} from '../src/schema/legacy-math/fold-strip.ts';
import {foldStripProblem} from '../src/schema/legacy-math/fold-strip-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const folds of [1,2,3,4]){
  const tool={kind:'foldStrip' as const,folds};
  const {layers,count,demo,keys}=stripWork(tool);
  assert.equal(layers,[1,2,4,8,16][folds]);
  assert.equal(layers,count*2);
  const d={kind:'digits' as const,label:'纸层'};
  const blanks=[d,{kind:'choice' as const,label:'图案',choices:['蝴蝶','树']},{...d,label:'只数'}];
  assert.equal(foldStripProblem(tool,blanks,demo,keys.map(k=>[k])),undefined);
  assert.ok(foldStripProblem(tool,blanks,demo,[[keys[2]],['蝴蝶'],[keys[0]]]));
  assert.equal(mathDrawing({tool,blanks,prompt:'剪一剪',lines:2}).frames.length,folds+4);
}
