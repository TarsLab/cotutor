/** 分数图的总量、实际取量和分数写法必须一致。换涂色位置可以，重复一块、篡改给定块或混色不行。 */
import assert from 'node:assert/strict';
import { demoInk } from '../src/schema/book-formula-ink.ts';
import { mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { fractionProblem, fractionTool, shadeProblem } from '../src/schema/legacy-math/fraction-source.ts';
import {
  fractionDemo, fractionValue, shadeCount, shadeMarks, shadeStroke, type FractionTool, type Shade,
} from '../src/schema/legacy-math/fraction.ts';

const demoMark = demoInk('1/10')!;
assert.ok(demoMark.height > demoInk('10')!.height * 1.8);
assert.ok(demoMark.ink[0].every(([,y]) => Math.abs(y - demoMark.height/2) <= 2), '先写中间的分数线');
assert.ok(demoMark.ink[1].every(([,y]) => y > demoMark.height/2), '再写分母');
assert.ok(demoMark.ink.at(-1)!.every(([,y]) => y < demoMark.height/2), '最后写分子');
for (const value of ['1/2+1/2=1','1−3/4=1/4','10/12','1/100']) {
  const {ink, width, height} = demoInk(value)!;
  assert.ok(ink.flat().every(([x,y]) => x >= 0 && x <= width && y >= 0 && y <= height));
}
assert.equal(demoInk('1/0'), undefined);
assert.equal(demoInk('1/2/3'), undefined);

const circle: FractionTool = { kind: 'fraction', mode: 'read', top: 1, bottom: 4, view: 'circle' };
const grid: Shade = { kind: 'shade', label: '补成一整张', shape: 'grid', count: 78, rows: 6, fixed: [30] };
const brush = (positions: number[], color = 1) => shadeStroke(new Map(positions.map(i => [i, color])));
for (const positions of [[31,43,44],[29,31,32],[4,17,43]]) {
  const ink = brush(positions);
  assert.deepEqual([...shadeMarks(grid, ink)!.keys()], positions);
  assert.equal(mathMark(grid, ink), '3');
}
assert.equal(shadeCount(grid, []), undefined);
assert.equal(shadeCount(grid, brush([31,32])), '2');
assert.equal(shadeCount(grid, brush([30,31,32])), undefined, '不能重复算上已给的绿色方格');
assert.equal(shadeCount(grid, brush([31,32], 2)), undefined);
assert.equal(shadeCount(grid, [[[1,1]],[[1,1]]]), undefined);
assert.equal(shadeCount(grid, [[[1,0]]]), undefined);
assert.equal(shadeCount(grid, [[[1,1],[2,1]]]), undefined);
for (const k of [-1,.2,78]) assert.equal(shadeCount(grid, brush([k])), undefined);
assert.match(shadeProblem(grid, ['78'])!, /份数/);
assert.match(shadeProblem({ ...grid, fixed:[30,30] }, ['3'])!, /已给/);
assert.match(shadeProblem({ ...grid, count:79 }, ['3'])!, /行数/);

const redBlue: Shade = { kind: 'shade', label: '涂两种色', shape: 'triangles', count: 9, rows: 3, colors: 2 };
const two = [...brush([0,3,6]),...brush([1,2,4,5,7,8],2)];
assert.equal(shadeCount(redBlue, two), '3,6');
assert.equal(shadeCount(redBlue, [...two, ...brush([6],2)]), undefined);
assert.equal(shadeCount(redBlue, brush([0,1,2],2)), '0,3');
assert.equal(shadeProblem(redBlue, ['3,6']), undefined);
assert.match(shadeProblem(redBlue, ['3,7'])!, /份数/);
const set: FractionTool = { ...circle, mode:'of', bottom:3, total:9, unit:'个', asks:['pair'] };
const diagram = mathDrawing({tool:set,lines:2,blanks:[redBlue],prompt:'给三角形涂色'});
assert.equal(diagram.picture.kind === 'mathLesson' && diagram.picture.piece, 'triangles');
assert.ok(diagram.frames[2].action!.from[0] < 200, '小手落在选中的第一份');
const demo = [fractionDemo(set)];
assert.deepEqual(demo, ['9个的1/3是3个']);
assert.equal(fractionProblem(set,[redBlue],demo,[['3,6']]), undefined);
assert.match(fractionProblem(set,[redBlue],demo,[['6,3']])!, /计算结果/);
assert.match(fractionProblem({...set,total:10},[redBlue],demo,[['3,6']])!, /每份数/);
assert.match(fractionProblem({...circle, offset:4},[],['1/4'],[])!, /等份/);
assert.match(fractionProblem({...circle, view:'clock'},[],['1/4'],[])!, /等份/);

const field: MathBlank = { kind:'fraction', label:'和或差' };
const sum: FractionTool = { ...circle, mode:'add', other:1, asks:['result'] };
assert.equal(fractionProblem(sum,[field],['1/4+1/4=2/4'],[['2/4','1/2']]), undefined);
assert.match(fractionProblem(sum,[field],['1/4+1/4=2/4'],[['2/4','1/4']])!, /数值不同/);
assert.equal(fractionValue({...circle,mode:'subtract',top:3,other:2},'resultTop'), '1');
let tested = 0;
for (let n = 2; n <= 20; n++) for (let a = 1; a <= n; a++) {
  for (let b = 1; b <= n; b++) for (const mode of ['add','subtract'] as const) {
    const t: FractionTool = { ...circle, mode, bottom:n, top:a, other:b, asks:['result'] };
    const v = mode === 'add' ? a + b : a - b;
    const answer = v === n ? '1' : v === 0 ? '0' : v + '/' + n;
    const issue = fractionProblem(t, [field], [fractionDemo(t)], [[answer]]);
    if (v < 0 || v > n) assert.ok(issue);
    else {
      assert.equal(issue, undefined);
      assert.ok(fractionProblem(t, [field], [fractionDemo(t)], [['99']]));
      assert.equal(fractionValue(t,'left'), mode === 'subtract' && a === n ? '1' : a + '/' + n);
      tested++;
    }
  }
  const t: FractionTool = { ...circle, mode:'compare', bottom:n, top:a, other:1, divisor:3 };
  assert.equal(fractionDemo(t), a + '/' + n + (a * 3 > n ? '＞' : a * 3 === n ? '＝' : '＜') + '1/3');
}
for (const t of [circle, set, {...circle, mode:'subtract', top:4, other:3}, {...circle, mode:'compare', divisor:3, other:1}] as const) {
  const tool = fractionTool.parse(t);
  const frames = mathDrawing({tool, lines:1, blanks:[], prompt:'试一试'}).frames;
  assert.equal(frames.length, t.mode === 'read' ? 3 : 4);
  assert.ok(frames.slice(0,-1).every(f=>f.action));
  assert.equal(frames.at(-1)?.demo, 1);
}
console.log(tested + ' 组同分母加减、两色涂画、分数比较和分组验算通过');
