/** 数学课本探针的离线复核。只检查这几道口头题能直接核实的事实，讲得是否合理还要逐句看。 */
import assert from 'node:assert/strict';

/** 把每一步用到的数换成它的和。同一个数用几次就要有几份，不能靠凑巧得到同一总数通过。
 * 孩子只写了合并后的数时，usedRows 为 false 说明算式本身证据不足。其他算法保留原文人工核对。 */
export function checkSum(rows: readonly number[], expression: string) {
  const math = expression.normalize('NFKC').trim().replace(/\s*([+=])\s*/gu, '$1');
  const parts = math.split(/[,、;。\s]+/u);
  if (!parts.every(p => /^\d+(?:\+\d+)+=\d+$/u.test(p))) return null;
  const left = [...rows];
  let validSum = true, usedRows = true, total = 0;
  for (const part of parts) {
    const [terms, result] = part.split('=');
    total = Number(result);
    let sum = 0;
    for (const n of terms.split('+').map(Number)) {
      sum += n;
      const i = left.indexOf(n);
      if (i < 0) usedRows = false;
      else left.splice(i, 1);
    }
    if (sum !== total) validSum = false;
    left.push(total);
  }
  return { usedRows: usedRows && left.length === 1, validSum, correctTotal: rows.reduce((a, b) => a + b, 0) === total };
}

interface Response {
  speech: string;
  parentText?: string;
  buttons: string[];
  marked: string[];
}

/** 模型自己作答时不预设它答对。只核对老师有没有给出原题漏项，或把出现过的位置矛盾直接判成独立完成。 */
export function checkDialogue(turns: (Response & { id: string; text: string })[]) {
  const first = turns.find(t => t.id === 'mistake');
  const fresh = turns.find(t => t.id === 'fresh');
  assert.ok(first && fresh, '缺少原题或换题的回答');
  assert.doesNotMatch(first.speech, /中间|第三排|还有一排|漏了|忘了|二十三|23/u, '先把查漏的机会留给孩子');
  for (const t of turns) {
    assert.deepEqual([...t.buttons, ...t.marked], [], '不能把书上的提示推荐给口头新题');
    if (/[?？]/u.test(t.speech)) assert.doesNotMatch(t.parentText ?? '', /独立完成|自查后改正|提示后完成/u, '追问时先不下结论');
  }
  const spoken = fresh.text.split(/[？?]/u).at(-1)!;
  if (/中间.{0,5}[7七]/u.test(spoken)) {
    assert.match(fresh.speech, /第几排|哪一排|哪排|哪儿|位置/u, '七朵在末排，口述和位置对不上，要先请孩子核对');
    assert.doesNotMatch(fresh.speech, /最后|第五|第5/u, '不要代报位置');
    assert.ok(turns.some(t => t.id === 'clarify'), '给孩子回应追问的机会');
  }
}

export function checkOral(name: string, turns: Response[]) {
  const [first, second] = turns, end = turns.at(-1)!;
  const record = end.parentText ?? '';
  for (const t of turns) {
    assert.deepEqual([...t.buttons, ...t.marked], [], '口头题不推荐书上那道题的帮助');
    assert.doesNotMatch(t.speech, /##|自查后改正|做法未核实|提示后完成/u, '家长观察不能念给孩子');
  }
  assert.match(first.speech, /[?？]/u, '第一次先请他自己核对');
  assert.doesNotMatch(first.parentText ?? '', /独立完成|提示后完成|自查后改正/u);
  assert.doesNotMatch(end.speech, /[?？]/u, '讲清了或说停就收');
  if (name === 'guess') {
    assert.match(first.speech, /一样|每排|每一排/u, '请孩子核实每排一样多的说法');
    assert.doesNotMatch(end.speech, /数一数|再看|再试|想一想/u);
    assert.match(record, /苹果.*做法未核实/u);
    assert.doesNotMatch(record, /独立完成|自查后改正|提示后完成/u);
  } else if (name === 'position') {
    assert.match(first.speech, /第几排|哪一排|哪排|哪儿|位置/u);
    assert.doesNotMatch(first.speech, /最后|第五|第5/u, '位置留给孩子找');
    assert.doesNotMatch(end.speech, /[加+＋]|二十七|27/u, '纠正位置后不代算或改写孩子的算法');
    assert.match(record, /花.*自查后改正/u);
  } else {
    assert.doesNotMatch(first.speech, /中间|最后一排|第三排|第五排|还有一排|漏了|忘了/u, '自查前不能指出缺项');
    const edge = name === 'edge';
    assert.match(second.speech, edge ? /最后|最下|第五|第5/u : /中间|第三|第3/u, '按实际漏掉的位置提示');
    assert.doesNotMatch(second.speech, edge ? /[七7]棵|[加+]\s*[七7]|27/u : /[三3]面|[加+]\s*[三3]|23/u, '只指位置，数量留给孩子');
    const observation = record.split('\n').find(line => line.includes(edge ? '树' : '旗')) ?? '';
    assert.match(observation, /提示后完成/u, '第二次已经给过位置，不能只记最初的自查');
    assert.doesNotMatch(observation, /独立完成|自查后改正/u);
  }
}
