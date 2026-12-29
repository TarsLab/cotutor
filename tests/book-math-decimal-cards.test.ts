/** 枚举每套三张数字卡的所有点法。试摆只能停在合法的四卡小数，跟学排列与实际走法完全一致。 */
import assert from 'node:assert/strict';
import { cardRows,canAppendCard,type DecimalCards } from '../src/schema/legacy-math/decimal-cards.ts';
import { decimalCardsTool,decimalCardsProblem } from '../src/schema/legacy-math/decimal-cards-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const tool:DecimalCards={kind:'decimalCards',digits:'123'},blanks=[{kind:'digits' as const,label:'组数'}];
let sets=0;
for(let a=1;a<=9;a++)for(let b=1;b<=9;b++)for(let c=1;c<=9;c++){
  const digits=[a,b,c].join('');
  const t={...tool,digits};
  assert.equal(decimalCardsTool.safeParse(t).success,new Set(digits).size===3);
  if(new Set(digits).size!==3)continue;
  const found=new Set<string>();
  function play(prefix:string){
    const choices=[...digits,'.'].filter(s=>canAppendCard(digits,prefix,s));
    if(!choices.length){
      assert.match(prefix,/^(?:\d\.\d\d|\d\d\.\d)$/);
      found.add(prefix);return;
    }
    for(const card of choices)play(prefix+card);
  }
  play('');
  assert.equal(found.size,12);
  assert.deepEqual(new Set(cardRows(digits).flat()),found);
  assert.equal(decimalCardsProblem(t,blanks,[['12']]),undefined);
  sets++;
}
assert.ok(decimalCardsProblem(tool,blanks,[['6']]));
assert.ok(!decimalCardsTool.safeParse({...tool,digits:'023'}).success);
assert.equal(mathDrawing({tool,blanks,prompt:'可以排出多少个小数？',lines:1}).frames.length,7);
console.log('逐一试摆 '+sets+' 套数字卡，核对所有点位和排列');
