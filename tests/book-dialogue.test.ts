/** 课本真实脑验收的判据。口头题保留书上的旧图，题目、孩子原话、实际给过的线索要分开核对。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { checkDialogue, checkOral, checkSum } from '../scripts/_book-check.ts';

const rows = [4, 2, 8, 6, 7];
const complete = { usedRows: true, validSum: true, correctTotal: true };
assert.deepEqual(checkSum(rows, '4＋6＝10，2 + 8 = 10  10+10+7=27'), complete);
assert.deepEqual(checkSum(rows, '4+2+8+6+7=27'), complete);
assert.deepEqual(checkSum([3, 3, 7, 7], '7+3=10，3+7=10，10+10=20'), complete);
assert.deepEqual(checkSum(rows, '10+10+7=27'), { ...complete, usedRows: false });
assert.deepEqual(checkSum(rows, '4+4+6+6+7=27'), { ...complete, usedRows: false });
assert.deepEqual(checkSum(rows, '4+6=11 2+8=9 11+9+7=27'), { ...complete, validSum: false });
assert.deepEqual(checkSum(rows, '4+2+8+6=20'), { ...complete, usedRows: false, correctTotal: false });
assert.equal(checkSum(rows, '2×10+7=27'), null);
assert.equal(checkSum(rows, ''), null);

const turn = (speech: string, parentText?: string) => ({ speech, parentText, buttons: [], marked: [] });
const self = turn('你算进去了哪几排？');
const hint = turn('看看最后一排，有几棵树？');
const ended = turn('你把它算进去了。', '## 家长\n小旗，自查后改正。\n小树，提示后完成。');
checkOral('edge', [self, hint, ended]);
assert.throws(() => checkOral('edge', [hint, hint, ended]), /自查前/);
assert.throws(() => checkOral('edge', [self, turn('中间那排呢？'), ended]), /按实际/);
assert.throws(() => checkOral('edge', [self, turn('最后七棵算过了吗？'), ended]), /数量/);
assert.throws(() => checkOral('edge', [self, { ...hint, marked: ['给点提示'] }, ended]), /口头题/);
assert.throws(() => checkOral('edge', [self, hint, turn('好。', '小旗，提示后完成。\n小树，自查后改正。')]), /第二次/);
assert.throws(() => checkOral('guess', [turn('每排一样多吗？'), turn('好，先歇歇。', '苹果，独立完成。')]));
assert.throws(() => checkOral('position', [turn('七朵是在哪一排？'), turn('二十一加六，二十七。', '花，自查后改正。')]), /不代算/);
const error = { ...self, id: 'mistake', text: '我算了两对。' };
const fresh = { ...turn('你都算上了。', '花，独立完成。'), id: 'fresh', text: '一共几朵？再加中间的7，一共二十七朵。' };
assert.throws(() => checkDialogue([error, fresh]), /位置对不上/);
checkDialogue([error, { ...fresh, text: '一共几朵？再加最后的7，一共二十七朵。' }]);
