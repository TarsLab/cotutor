/** 整理知识按卡片记录，每次改放只改一格。分支的举例不能直接取要交给学生的卡片。 */
import assert from 'node:assert/strict';
import {topicTreeTool,topicTreeProblem,treeDemo} from '../src/schema/legacy-math/topic-tree-source.ts';
import {mathMark,toggleChoice} from '../src/schema/legacy-math/model.ts';

const t=topicTreeTool.parse({kind:'topicTree',root:'图形',branches:[{name:'线',example:'射线'},{name:'角',example:'钝角'}]});
const blanks=['直角','线段','锐角'].map(label=>({kind:'choice' as const,label,choices:['线','角']}));
const keys=[['角'],['线'],['角']];
const demo=treeDemo(t,blanks,keys);
assert.deepEqual(demo,['线段归入“线”。','直角、锐角归入“角”。']);
assert.equal(topicTreeProblem(t,blanks,demo,keys),undefined);
assert.ok(topicTreeProblem(t,blanks,demo,[['线'],['线'],['线']]));
assert.ok(topicTreeProblem(t,[{...blanks[0],label:'钝角'},...blanks.slice(1)],demo,keys));
assert.ok(topicTreeProblem(t,blanks,[...demo].reverse(),keys));
assert.ok(topicTreeProblem(t,blanks,demo,[['角','线'],['线'],['角']]));
assert.ok(!topicTreeTool.safeParse({...t,branches:[t.branches[0],t.branches[0]]}).success);
for(const [i,b] of blanks.entries()){
  const saved=toggleChoice(b,[],b.choices.indexOf(keys[i][0]));
  assert.equal(mathMark(b,saved),keys[i][0]);
  assert.equal(mathMark(b,[]),undefined);
}
console.log('知识结构图按卡片记录分支、取回与核对通过');
