/** 分支触点与示例一一对应，草稿笔迹和词卡在四边都能完整收笔。 */
import assert from 'node:assert/strict';
import { branchCenter,mapPoint,wordWidth,type StudyMap } from '../src/schema/legacy-math/study-map.ts';
import { studyMapTool,studyMapProblem } from '../src/schema/legacy-math/study-map-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

for(let n=2;n<=5;n++){
  const rows=Array.from({length:n},(_,i)=>({name:'分支'+i,example:'例子'+i}));
  const tool:StudyMap={kind:'studyMap',topic:'整理复习',rows};
  assert.ok(studyMapTool.safeParse(tool).success);
  assert.ok(!studyMapTool.safeParse({...tool,topic:rows[0].name}).success);
  assert.equal(studyMapProblem(tool,[],[]),undefined);
  assert.ok(studyMapProblem(tool,[{kind:'digits',label:'个数'}],[['1']]));
  const layout=mathDrawing({tool,blanks:[],lines:1,prompt:'画一画'});
  assert.equal(layout.frames.length,n+1);
  for(let i=0;i<n;i++){
    const y=branchCenter(i,n),a=layout.frames[i].action!;
    assert.ok(y>28&&y<312);
    assert.equal(a.gesture,'swipe');
    assert.deepEqual(a.from,[330,y]);
    assert.deepEqual(a.to,[617,y]);
  }
}
for(const word of ['数','图形与测量','除数是一位数']){
  const [x,y]=mapPoint(-3,600,word);
  assert.ok(x>wordWidth(word)/2&&y<510);
  const [a,b]=mapPoint(920,-52,word);
  assert.ok(a+wordWidth(word)/2<800&&b>31);
}
assert.deepEqual(mapPoint(-30,620),[0,540]);
console.log('知识图分支、自由作图边界与词卡尺寸通过');
