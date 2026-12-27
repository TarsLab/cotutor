/** 用全部船数组合复核按大船数搜索的答案，包括单租一种、有空座、价格并列及还没保存的试摆。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/book-math-lesson.ts';
import { rentalTool, rentalProblem } from '../src/schema/book-math-rental-source.ts';
import { cheapest, rentals, fleetDemo, fleetKey, fleetInk, readFleet, type Fleet, type Rental, type Boats } from '../src/schema/book-math-rental.ts';
const t:Rental={kind:'rental',people:28,big:6,small:4};
const withFee:Rental={...t,fee:[40,30]};
const field:Fleet={kind:'fleet',label:'记录',large:5,little:7};
const rows=rentals(t);
assert.deepEqual(rows,[[0,7],[2,4],[4,1]]);
assert.deepEqual(cheapest(withFee),[[4,1]]);
let total=0;
for(let small=2;small<=7;small++)for(let big=small+1;big<=8;big++)for(let people=Math.max(4,big);people<=8*small;people++){
  const board={...withFee,people,big,small};
  assert.deepEqual(rentalTool.parse(board),board);
  const full:Boats[]=[],best:Boats[]=[];
  let low=Infinity;
  for(let x=0;x<=8;x++)for(let y=0;y<=8;y++){
    const seats=x*big+y*small,bill=40*x+30*y;
    if(seats===people) full.push([x,y]);
    if(seats<people) continue;
    if(bill<low){best.length=0;low=bill;}
    if(bill===low) best.push([x,y]);
  }
  assert.deepEqual(cheapest(board),best);
  assert.deepEqual(rentals(board),full);
  total++;
}
const key=fleetKey(rows);
assert.equal(mathMark(field,fleetInk(rows)),key);
assert.equal(mathMark(field,fleetInk([...rows].reverse(),[1,1])),key);
assert.deepEqual(readFleet(field,fleetInk(rows,[1,4])),{rows,draft:[1,4]});
assert.notEqual(mathMark(field,fleetInk(rows.slice(1))),key);
assert.equal(mathMark(field,fleetInk([],[3,2])),undefined);
for(const bad of [[...rows,rows[0]],[[6,2]],[[1,8]],[[0,0]],[[1.3,4]],[[-1,4]]] as Boats[][])
  assert.equal(mathMark(field,fleetInk(bad)),undefined);
assert.equal(mathMark(field,[[[2,90],[6,92]]]),undefined);
assert.equal(rentalProblem(t,[field],[fleetDemo(t)],[[key]]),undefined);
assert.ok(rentalProblem(t,[field],[fleetDemo(t)],[[fleetKey(rows.slice(1))]]));
const digits=['大','小','总价'].map(label=>({kind:'digits' as const,label}));
const feeKeys=[['4'],['1'],['190']];
assert.equal(rentalProblem(withFee,digits,[fleetDemo(withFee)],feeKeys),undefined);
assert.ok(rentalProblem(withFee,digits,[fleetDemo(withFee)],[['0'],['7'],['210']]));
for(const tool of [t,withFee])
  assert.equal(mathDrawing({tool,prompt:'租船',lines:1,blanks:tool.fee?digits:[field]}).frames.length,tool.fee?4:6);
console.log(total+' 种载客条件，满座组合、空位租金和重新试摆通过');
