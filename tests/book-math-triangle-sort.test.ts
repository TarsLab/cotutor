/** 连出必然满足的类别，检查等边图的三条线、斜放的直角和按任意次序选取后单独撤回。 */
import assert from 'node:assert/strict';
import {mathChoice,toggleChoice,mathDrawing} from '../src/schema/legacy-math/model.ts';
import {triangleSortTool,triangleSortProblem} from '../src/schema/legacy-math/triangle-sort-source.ts';
import {triangleTags,traits} from '../src/schema/legacy-math/triangle-sort.ts';
import type {Point} from '../src/schema/book-lesson-story.ts';
for(const [mode,shape,expected] of [
  ['按角',[[0,0],[0,3],[4,3]],'直角三角形'],['按边','正三角','等腰三角形、等边三角形'],
  ['角和边','正三角','锐角三角形、等腰三角形、等边三角形'],['角和边',[[0,0],[2,2],[4,0]],'直角三角形、等腰三角形'],
  ['按边',[[0,0],[0,3],[4,3]],'三边不等'],
  ...traits.map((s,i)=>['读条件',s,['直角三角形、等腰三角形','钝角三角形','锐角三角形、等腰三角形、等边三角形','锐角三角形'][i]])] as const){
  const t=triangleSortTool.parse({kind:'triangleSort',mode,shape}),{choices,many,line,answers}=triangleTags(t);
  assert.equal(line,expected);
  const b={kind:'choice' as const,choices,many:many?true as const:undefined,label:'连一连'};
  assert.equal(triangleSortProblem(t,[b],[line],[[line]]),undefined);
  assert.ok(triangleSortProblem(t,[b],[line],[['少连一项']]));
  let ink:Point[][]=[];
  for(const label of answers.slice().reverse())ink=toggleChoice(b,ink,choices.indexOf(label));
  assert.equal(mathChoice(ink,choices,many),line);
  assert.notEqual(mathChoice(toggleChoice(b,ink,choices.indexOf(answers[0])),choices,many),line);
  assert.equal(mathDrawing({tool:t,blanks:[b],prompt:'连一连',lines:1}).frames.length,answers.length+3);
}
console.log('角、边和文字条件多重连线通过');
