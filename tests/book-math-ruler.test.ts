/** 检查毫米图尺的姿态、起点和非唯一画法。答卷按两个真实端点核对，不能按图的像素或终点数字核对。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { rulerProblem } from '../src/schema/legacy-math/ruler-source.ts';
import { rulerAnswer, rulerDemo, rulerMM, rulerPoint, segmentEnds, segmentInk, type RulerTool } from '../src/schema/legacy-math/ruler.ts';

const line: RulerTool = { kind:'ruler', article:'线段', start:0, limit:9, size:'1分米−3厘米5毫米', asks:['segment'] };
const b: MathBlank = { kind:'segment', label:'画线', limit:9 };
assert.equal(rulerMM('5厘米8毫米'),58);
assert.equal(rulerMM(line.size),65);
assert.equal(rulerDemo(line),'6厘米5毫米＝65毫米');
assert.equal(rulerProblem(line,[b],[rulerDemo(line)],[['65']]),undefined);
for (const size of ['1分米−','−5厘米','9厘米1毫米','5厘米−6厘米','5厘米−1厘米−2厘米','5厘米−5厘米','任意','2米']) {
  assert.ok(rulerProblem({...line,size},[b],[rulerDemo(line)],[['65']]), size);
}
assert.match(rulerProblem(line,[{...b,limit:8}],[rulerDemo(line)],[['65']])!,/尺长/);
assert.match(rulerProblem(line,[b],[rulerDemo(line)],[['64']])!,/读数/);
assert.match(rulerProblem({...line,size:65},[b],[rulerDemo(line)],[['65']])!,/画线/);
assert.equal(mathMark(b,segmentInk([72,7])), '65');
assert.equal(mathMark(b,segmentInk([1,65])), '64');
for (const points of [[],[[[0,3]]],[[[0,3],[65,0]]],[[[0,3],[65,3],[66,3]]],[[[0,3]],[[65,3]]]]) {
  assert.equal(mathMark(b, points as [number,number][][]),undefined);
}
for (const point of [0,-5,1.3,91]) assert.equal(mathMark(b,segmentInk([0,point])),undefined);
for (let n = 1; n <= 12; n++) {
  for (let a = 0; a <= n*10; a++) {
    assert.ok(Math.abs((rulerPoint(n,a)-70)*n/66-a)<1e-8);
    for (let m = 0; m <= n*10; m++) {
      if (m === a) continue;
      assert.deepEqual(segmentEnds(n, segmentInk([m,a])),[m,a]);
      assert.equal(mathMark({...b,limit:n},segmentInk([m,a])),String(Math.abs(m-a)));
    }
  }
}
const erase: RulerTool = { kind:'ruler', article:'橡皮', start:10, limit:7, size:50, asks:['cm','mm'] };
assert.equal(rulerProblem(erase, [{kind:'digits',label:'厘米'},{kind:'digits',label:'毫米'}], [rulerDemo(erase)],[['5'],['50']]),undefined);
assert.equal(rulerAnswer({...erase,size:110},'cmRest'),'1');
assert.equal(rulerAnswer({...erase,size:110},'cm'),'11');
const { frames } = mathDrawing({tool:erase,prompt:'量一量',lines:1,blanks:[]});
assert.deepEqual(frames[1].action?.from,[rulerPoint(7,10),135]);
const sweep = frames[1].action;
assert.ok(sweep && sweep.gesture === 'swipe');
assert.deepEqual(sweep.to,[rulerPoint(7,60),135]);
assert.equal(frames[0].action?.gesture,'drag');
assert.deepEqual(mathDrawing({tool:line,prompt:'画一画',lines:1,blanks:[b]}).frames.map(f=>f.action?.gesture), ['tap','swipe','tap',undefined]);
console.log('毫米尺对齐、换算、从两端画线和全部刻度位置通过');
