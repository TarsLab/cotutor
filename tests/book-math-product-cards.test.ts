/** 对照所有合法排列逐套验最大积和并列解。中途换屏、首位零、重用、越界、未选中不算已答。 */
import assert from 'node:assert/strict';
import {cardCases,cardMaximumMark,pickInk,productOf,readPicks} from '../src/schema/legacy-math/product-cards.ts';
import {productCardsTool} from '../src/schema/legacy-math/product-cards-source.ts';
import {mathMark} from '../src/schema/legacy-math/model.ts';

function permute(s:string):string[] {
  return s?[...s].flatMap(d=>permute(s.replace(d,'')).map(rest=>d+rest)):[''];
}
let count=0;
for(let a=1;a<7;a++) for(let b=a+1;b<8;b++) for(let c=b+1;c<9;c++) for(let d=c+1;d<=9;d++) {
  const cards='0'+a+b+c+d;
  const legal=permute(cards).filter(s=>s[0]!=='0'&&s[3]!=='0');
  assert.equal(legal.length,72);
  const best=Math.max(...legal.map(productOf)), {top,cases}=cardCases(cards);
  assert.equal(cases.length,10);
  assert.deepEqual(top.slice().sort(),legal.filter(s=>productOf(s)===best).sort());
  assert.ok(top.length<=3);
  for(const chosen of legal) {
    const p={draft:'_____',list:[chosen],chosen},ink=pickInk(p);
    assert.deepEqual(readPicks(cards,ink),p);
    assert.equal(mathMark({kind:'cardMaximum',cards,label:'选'},ink),top.includes(chosen)?'已选最大积':'另有更大的积');
    count++;
  }
}
const fixed='02345';
assert.deepEqual(cardCases(fixed).top,['43052','52043']);
const p={list:['32054','43052'],chosen:'43052',draft:'_2_4_'};
assert.deepEqual(readPicks(fixed,pickInk(p)),p);
assert.equal(cardMaximumMark(fixed,pickInk({...p,chosen:undefined})),undefined);
for (const list of [['05243'],['52403'],['33052'],['52043','52043'],['12345']])
  assert.equal(readPicks(fixed,pickInk({draft:'_____',list})),undefined);
assert.equal(readPicks(fixed,[[[21,4]]]),undefined);
assert.equal(readPicks(fixed,[[[11,25]],[[11,24]]]),undefined);
assert.ok(!productCardsTool.safeParse({kind:'productCards',cards:'02335'}).success);
console.log(count,'种有效摆法和并列最大积通过');
