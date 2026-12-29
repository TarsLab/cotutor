/** 二十四个位置、原图定向、两分两至和投影几何，确保示意结果不写入观察表。 */
import assert from 'node:assert/strict';
import { noonShade,solarNames,termPoint,type SolarTerms } from '../src/schema/legacy-math/solar-terms.ts';
import { solarTermsProblem } from '../src/schema/legacy-math/solar-terms-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const model=(mode:SolarTerms['mode']):SolarTerms=>({kind:'solarTerms',mode});
assert.equal(new Set(solarNames).size,24);
const quarter=[3,9,15,21].map(i=>termPoint(i).map(Math.round));
assert.deepEqual(quarter,[[175,281],[286,170],[175,59],[64,170]]);
const ends=solarNames.map((_,i)=>{
  const {rod,base,top,end,sunX,sunY}=noonShade(i);
  assert.ok(end>rod&&end<756&&sunX>365&&sunY>45);
  assert.ok(Math.abs((end-rod)*(top-sunY)-(base-top)*(rod-sunX))<1e-8);
  const [x,y]=termPoint(i),[u,v]=termPoint((i+1)%24);
  assert.ok(Math.abs(Math.hypot(x-u,y-v)-222*Math.sin(Math.PI/24))<1e-7);
  return end;
});
assert.ok(Math.abs(ends[3]-ends[15])<1e-8);
assert.equal(solarNames[ends.indexOf(Math.min(...ends))],'夏至');
assert.equal(solarNames[ends.indexOf(Math.max(...ends))],'冬至');
for(const mode of ['四季','二分二至','测影'] as const){
  const tool=model(mode);
  assert.equal(mathDrawing({tool,prompt:'节气',lines:1,blanks:[]}).frames.length,mode==='测影'?4:5);
  assert.equal(solarTermsProblem(tool,[],[]),undefined);
}
const choices=['春分','夏至','秋分','冬至'];
const field={kind:'choice' as const,choices,label:'选节气'};
assert.equal(solarTermsProblem(model('测影'),[field,field],[['冬至'],['夏至']]),undefined);
assert.ok(solarTermsProblem(model('测影'),[field,field],[['夏至'],['冬至']]));
assert.equal(solarTermsProblem(model('二分二至'),choices.map(()=>field),choices.map(c=>[c])),undefined);
console.log('24个节气的顺序、方位、日影投射与两分两至相对长短通过');
