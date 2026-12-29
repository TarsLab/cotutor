/** 用全部船数组合复核按大船数搜索的答案，包括单租一种、有空座、价格并列及还没保存的试摆。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { rentalTool, rentalProblem } from '../src/schema/legacy-math/rental-source.ts';
import { compareRows, cost, seats, fleetMark, cheapest, rentals, fleetDemo, fleetKey, fleetInk, readFleet, type Fleet, type Rental, type Boats } from '../src/schema/legacy-math/rental.ts';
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

const boats:Rental={...t,people:32,fee:[30,24],compare:'船'};
const buses:Rental={kind:'rental',compare:'车',people:340,big:40,small:20,fee:[900,500]};
const spare:Rental={...boats,people:31};
for(const [task,winner,price] of [[boats,[4,2],168],[buses,[8,1],7700],[spare,[4,2],168]] as [Rental,Boats,number][]){
  assert.deepEqual(rentalTool.parse(task),task);
  assert.deepEqual(cheapest(task),[winner]);
  const field:Fleet={kind:'fleet',label:'选择',large:Math.ceil(task.people/task.big),little:Math.ceil(task.people/task.small),current:true};
  const first=compareRows(task)[0],options=[field,{kind:'digits' as const,label:'总价'}],answers=[[fleetKey([winner])],[String(price)]];
  for(const row of compareRows(task))assert.ok(seats(task,row)>=task.people&&cost(task,row)>=price);
  assert.equal(rentalProblem(task,options,[fleetDemo(task)],answers),undefined);
  assert.ok(rentalProblem(task,options,[fleetDemo(task)],[[fleetKey([first])],[String(price)]]));
  assert.equal(fleetMark(field,fleetInk([winner])),undefined);
  assert.equal(fleetMark(field,fleetInk([first],winner)),answers[0][0]);
  assert.notEqual(fleetMark(field,fleetInk([winner],first)),answers[0][0]);
  assert.equal(mathDrawing({tool:task,prompt:'试摆',lines:1,blanks:options}).frames.length,compareRows(task).length+1);
}
assert.equal(fleetDemo(buses),'大车8辆，小车1辆，共7700元');
assert.deepEqual(compareRows(boats),[[6,0],[5,1],[4,2],[0,8]]);
assert.equal(cost(boats,[5,1]),174);
assert.equal(rentalTool.safeParse({...buses,fee:undefined}).success,false);
console.log('比较租船、租车和允许空座的方案通过');
