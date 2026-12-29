/** 用逐项相加减复算所有允许的项数和间隔。组数按整个算式算，连线只是其中几对的样例。 */
import assert from 'node:assert/strict';
import {seriesWork} from '../src/schema/legacy-math/pair-series.ts';
import {pairSeriesProblem,pairSeriesTool} from '../src/schema/legacy-math/pair-series-source.ts';
import {edgeKey} from '../src/schema/legacy-math/network.ts';
import type {MathBlank} from '../src/schema/legacy-math/model.ts';

for(const form of ['连加','交替','原木'])for(let count=10;count<=100;count+=2)for(let step=1;step<=9;step++){
  if(form==='原木'&&(count!==10||step!==1))continue;
  const t=pairSeriesTool.parse({kind:'pairSeries',form,count,step});
  const {group,pairs,total,starts,ends,demo}=seriesWork(t);
  let sum=0;
  for(let k=1;k<=count;k++)sum+=(form==='交替'&&k%2?-1:1)*k*step;
  assert.equal(sum,total);
  const n=starts.length;
  const graph:MathBlank={kind:'links',label:'配成组',split:n,unique:true,rule:'match',
    dots:starts.concat(ends).map((v,i)=>({name:String(v),x:85+130*(i%n),y:i<n?68:276}))};
  const blanks:MathBlank[]=[graph,...['每组','组数','得数'].map(label=>({kind:'digits' as const,label}))];
  const keys=[[edgeKey(starts.map((_,i)=>[i,2*n-i-1]))],...[group,pairs,total].map(v=>[String(v)])];
  assert.equal(pairSeriesProblem(t,blanks,demo,keys),undefined);
  for(let i=0;i<4;i++)assert.ok(pairSeriesProblem(t,blanks,demo,keys.map((v,k)=>i===k?['0']:v)));
}
assert.ok(!pairSeriesTool.safeParse({kind:'pairSeries',count:11,step:1,form:'连加'}).success);
console.log('原木与等和、等差配对逐项验算通过');
