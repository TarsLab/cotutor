/** 末尾去零保留整数的零。位数不足要补齐，位数太多不能在改写题里悄悄舍去。 */
import assert from 'node:assert/strict';
import {rewriteWork,rewritten} from '../src/schema/legacy-math/decimal-rewrite.ts';
import {decimalRewriteTool,decimalRewriteProblem} from '../src/schema/legacy-math/decimal-rewrite-source.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const [mode,value,v] of [['化简','105.0900','105.09'],['化简','12.000','12'],['化简','500','500'],
  ['化简','0.080','0.08'],['化简','20.20','20.2'],['两位','8','8.00'],['三位','3','3.000'],
  ['三位','4.08','4.080'],['三位','5.0500','5.050'],['三位','0.4050','0.405'],
  ['添零','3.0','不变'],['添零','700','变大'],['添零','10.01','不变']] as const){
  const t=decimalRewriteTool.parse({kind:'decimalRewrite',mode,value});
  const {line,answer}=rewriteWork(t);
  assert.equal(answer,v);
  const b:MathBlank=mode==='添零'?{kind:'choice',choices:['变大','不变'],label:'大小'}:{kind:'decimalKeys',mode:'原样',label:'改写'};
  assert.equal(decimalRewriteProblem(t,[b],[line],[[v]]),undefined);
  assert.ok(decimalRewriteProblem(t,[b],[line],[[v+'0']]));
  assert.equal(mathDrawing({tool:t,blanks:[b],lines:1,prompt:'比一比'}).frames.length,4);
}
assert.equal(rewritten('40.4041','三位'),undefined);
assert.equal(rewritten('0.1001','两位'),undefined);
for(let n=0;n<=1000;n++){
  const v=(n/1000).toFixed(3);
  assert.equal(rewritten(rewritten(v,'化简')!,'三位'),v);
}
console.log('等值改写、添零和指定小数位数过关');
