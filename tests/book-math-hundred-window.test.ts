/** 百数表允许九乘九个田字位置。遍历所有位置验读笔、端点配对和字母式。 */
import assert from 'node:assert/strict';
import {windowInk,windowNumbersMark,windowAnchor,windowCells,windowTasks,windowWork,readWindow,describeWindow} from '../src/schema/legacy-math/hundred-window.ts';
import {letterValue} from '../src/schema/legacy-math/letters.ts';
import {hundredWindowProblem} from '../src/schema/legacy-math/hundred-window-source.ts';
const list=Array.from({length:100},(_,i)=>i+1).filter(i=>windowAnchor(i));
assert.equal(list.length,81);
assert.equal(list.filter(i=>windowAnchor(i,true)).length,64);
for(const n of list){
  const [a,b,c,d]=windowCells(n),s=String(a+d);
  assert.equal(a+d,b+c);
  assert.equal(windowNumbersMark({},windowInk(n,s,s)),'已核对两条对角');
  assert.notEqual(windowNumbersMark({},windowInk(n,s,'1')),'已核对两条对角');
  assert.equal(windowNumbersMark({},windowInk(n,'',s)),undefined);
  assert.ok(describeWindow({},windowInk(n,s,s)).includes(b+'+'+c+'='+s));
  for(const task of windowTasks){
    const tool={kind:'hundredWindow' as const,task},{keys,demo}=windowWork(tool);
    const blanks=keys.map(()=>task==='圈田字'?{kind:'windowNumbers' as const,label:'所圈的数'}:{kind:'letterKeys' as const,letters:'a',mode:'等值' as const,label:'式子'});
    assert.equal(hundredWindowProblem(tool,blanks,demo,keys.map(k=>[k])),undefined);
    if(task!=='圈田字'){
      const expected=task==='十字'?[2*n,2*n]:task==='左上角'?[c,d,a+d,b+c]:[a,b,c,b+c];
      assert.deepEqual(keys.map(k=>letterValue(k,{a:task==='右下角'?d:a})),expected);
    }
  }
}
for(const ink of [windowInk(90),windowInk(10),windowInk(89,'012'),windowInk(6,'2','5555'),windowInk(2.7)])
  assert.equal(readWindow(ink),undefined);
