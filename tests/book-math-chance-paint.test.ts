/** 穷举三色与红蓝涂法，区分只涂一种色与所有颜色都有机会。试转指针应与选中的格吻合。 */
import assert from 'node:assert/strict';
import {chanceFillMark,designs,pointAngle,readScheme,schemeExample,schemeInk,schemeWorks,spinnerIndex} from '../src/schema/legacy-math/chance-paint.ts';
import {chancePaintTool,paintConclusion} from '../src/schema/legacy-math/chance-paint-source.ts';
for(const mode of designs){
  const colors=schemeExample(mode),ink=schemeInk(mode,colors);
  assert.equal(readScheme(mode,ink),colors);
  assert.equal(chanceFillMark({mode},ink),'符合条件');
  assert.equal(chanceFillMark({mode},schemeInk(mode,'空'+colors.slice(1))),undefined);
  assert.equal(readScheme(mode,[[[1,2],[1,3]]]),undefined);
}
const arrangements=(n:number,s:string):string[]=>n?[...s].flatMap(c=>arrangements(n-1,s).map(row=>c+row)):[''];
const boxes=arrangements(5,'红黄蓝');
assert.equal(boxes.filter(s=>schemeWorks('方块',s)).length,1);
assert.equal(boxes.filter(s=>schemeWorks('球',s)).length,32);
assert.equal(boxes.filter(s=>schemeWorks('棱锥',s)).length,210);
assert.equal(arrangements(6,'红蓝').filter(s=>schemeWorks('方体面',s)).length,21);
const rings=arrangements(8,'红黄蓝');
assert.equal(rings.filter(s=>schemeWorks('三色盘',s)).length,5796);
assert.equal(rings.filter(s=>schemeWorks('蓝多红少',s)).length,448);
for(const s of ['红蓝','红蓝黄','重重红绿重','红红蓝蓝黄黄绿绿','蓝绿红蓝绿红蓝绿红蓝绿红'])
  assert.ok(schemeWorks('公平盘',s),s);
for(const s of ['红','空空','红红红','红蓝红','重重重','红重','红蓝黄绿红蓝黄绿红蓝黄绿重'])
  assert.equal(schemeWorks('公平盘',s),false,s);
for(let n=2;n<=12;n++)for(let i=0;i<n;i++)for(const angle of [-720,0,1080])
  assert.equal(spinnerIndex(angle+pointAngle(i,n),n),i);
for(const [sectors,ask,result] of [['黄红黄黄黄黄','大','黄色'],['黄蓝蓝黄蓝蓝','小','黄色'],
  ['青青青青青黄红红','最大最小','青色,黄色'],['红红青红黄红红黄','最大最小','红色,青色'],['黄红蓝','大',undefined]]){
  const t=chancePaintTool.parse({kind:'chancePaint',mode:'读盘',sectors,ask});
  assert.equal(paintConclusion(t)?.keys.join(','),result);
}
