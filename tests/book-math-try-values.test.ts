/** 试值板测隐式乘号、变化关系、带两侧的等式及分母为零。试算原笔不能当做答案。 */
import assert from 'node:assert/strict';
import {substitution,substitute,valueDemo,type TryValues} from '../src/schema/legacy-math/try-values.ts';
import {tryValuesTool,tryValuesProblem} from '../src/schema/legacy-math/try-values-source.ts';
const t:TryValues={kind:'tryValues',name:'两人年龄',columns:[
  {letter:'a',name:'小红',samples:[1,2,3]},{letter:'b',name:'爸爸',samples:[26,27,28]}]};
const b={kind:'letterKeys' as const,letters:'ab',mode:'等值' as const,label:'关系'};
assert.ok(tryValuesTool.safeParse(t).success);
for(let i=0;i<3;i++){
  assert.deepEqual(substitution(t,i,'b=a+25').results,[26+i,26+i]);
  assert.deepEqual(substitution(t,i,'b=a+20').results,[26+i,21+i]);
}
assert.equal(tryValuesProblem(t,[b],valueDemo(t,'b=a+25'),[['b=a+25']]),undefined);
assert.ok(tryValuesProblem(t,[b],valueDemo(t,'b=a+26'),[['b=a+26']]));
const u={...t,given:'320(a+b)',unit:'千米'};
assert.equal(substitution(u,0).shown,'320×(1+26)');
assert.equal(substitution(u,0).value,'8640');
assert.equal(tryValuesProblem(u,[{kind:'digits',label:'路程',suffix:'千米'}],valueDemo(u,''),[['8640']]),undefined);
assert.equal(substitute('2x²+ab+xy',{a:2,b:3,x:4,y:5}),'2×4²+2×3+4×5');
assert.ok(!tryValuesTool.safeParse({...u,given:'b÷(a−1)'}).success);
assert.ok(!tryValuesTool.safeParse({...u,given:'a+b+c'}).success);
assert.ok(!tryValuesTool.safeParse({...u,columns:[t.columns[0],t.columns[0]]}).success);
