/**
 * 数学课本的独立任务。示范和孩子做的题可能不同，凭据绑定本次独立任务的条件和作答。
 * 认字只负责照抄。家庭服务先核对题意与算式，再核对计算、单位和答数，不凭一个相同的得数通过整组。
 */
import type { ReasoningPlan } from '../../schema/book-activity.ts';
import { printedCells, type ReasoningTask } from '../../schema/book-reasoning.ts';
import type { PaperVerdict } from '../../schema/book-squares.ts';

/** 仅供服务端校验示范和生成凭据。多解题列出一种成立的写法。 */
function examples(task: ReasoningTask): string[][] {
  switch (task) {
    case 'relay': return [5, 7].map(n => [String(n * 9)]);
    case 'pairs': return [[2, 3, 4, 5].flatMap(n => [String(n * 9), String((11 - n) * 9)])];
    case 'fingers': return [['6', '54']];
    case 'intervals': return [['5', '9', '45', '米']];
    case 'pose': return [['共贴多少张', '36'], ['平均每行贴几张', '6']];
    case 'compare': return [['9×7=63', '63+7=70', '63', '70']];
    case 'price': return [['9×9+9=90', '90']];
    case 'patterns': return Array.from({ length: 7 }, (_, i) => {
      const n = i + 2, square = n * n;
      return [n + '×' + n + '=' + square, (n - 1) ** 2 + '+' + (2 * n - 1) + '=' + square];
    });
    case 'transfer': return [['4×3=12', '12÷2=6', '12', '6']];
  }
}

export function reasoningAnswers(plan: ReasoningPlan, writes: { at: string; text: string }[]) {
  const samples = examples(plan.task).flat(), ids = plan.groups.flat(), printed = printedCells(plan);
  if (samples.length !== ids.length || printed.length !== writes.length ||
      printed.some(id => writes.find(w => w.at === id)?.text !== samples[ids.indexOf(id)])) return;
  return new Map(ids.map((id, i) => [plan.page + '.' + id, samples[i]]));
}

const compact = (s: string) => s.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replaceAll('/', '÷');

// 保留十个杯子中的每一份。可以先按五个一份、九个一份来算，也可以直接连加。
// 只认由若干整份构成的和，不能用两个恰巧相加也得九十的数蒙混过关。
function amounts(expr: string, each: number) {
  if (!/[+×]/.test(expr)) return false;
  return expr.split('+').every(term => {
    if (!/^[1-9]\d?(?:×[1-9]\d?){0,2}$/.test(term)) return false;
    const factors = term.split('×').map(Number);
    return factors.some(n => n % each === 0) && !(factors.length > 1 && factors.includes(1) && !expr.includes('+'));
  });
}

// 只处理低年级的非负整数和整除。括号必须成对，连等式每一步都要成立。
function evaluate(expr: string): number | undefined {
  if (!expr || expr.length > 80 || !/^[\d+×÷()]+$/.test(expr)) return;
  let pos = 0;
  function factor(): number {
    if (expr[pos] === '(') {
      pos++;
      const n = sum();
      return expr[pos++] === ')' ? n : NaN;
    }
    const token = /^[1-9]\d?/.exec(expr.slice(pos))?.[0];
    if (!token) return NaN;
    pos += token.length;
    return Number(token);
  }
  function term() {
    let n = factor();
    while (expr[pos] === '×' || expr[pos] === '÷') {
      const op = expr[pos++], k = factor();
      if (op === '÷' && n % k !== 0) return NaN;
      n = op === '×' ? n * k : n / k;
    }
    return n;
  }
  function sum() {
    let n = term();
    while (expr[pos] === '+') { pos++; n += term(); }
    return n;
  }
  const n = sum();
  if (pos === expr.length && Number.isSafeInteger(n)) return n;
}

function equation(value: string, result: number, unit: string, models: (s: string) => boolean): PaperVerdict {
  const parts = value.split('=');
  if (parts.length < 2 || parts.length > 6) return 'equation';
  const end = /^(\d+)(?:\(([\p{L}]+)\)|([\p{L}]+))?$/u.exec(parts.pop()!);
  if (!end) return 'equation';
  const values = parts.map(evaluate);
  if (values.includes(undefined)) return 'equation';
  if (values.some(n => String(n) !== end[1])) return 'calculation';
  if (values[0] !== result || !models(parts[0])) return 'equation';
  const supplied = end[2] ?? end[3];
  return supplied && !unit.split('|').includes(supplied) ? 'unit' : 'correct';
}

// 开放题先从孩子的问题找所求的量，绝不用答数倒推。没有说清楚要问什么时不要判为计算错。
// 第一组可以只问其中几行。第二组问「每行」可理解为平均分，单问某几行则要先约定同样多。
function posted(group: number, text: string): number | 'unclear' | 'retry' {
  if (!/张|幅|件|作品|书法|总|共|贴|行|排/.test(text)) return 'retry';
  const s = text.replace(/[?,。!、]/g, '').replace(/书法作品|作品|字画|书法|贴画/g, '')
    .replaceAll('三十六', '36').replaceAll('张贴', '贴')
    .replace(/[一二两三四五六七八九]/g, n => String('零一二三四五六七八九'.indexOf(n === '两' ? '二' : n)));
  if (!s || !/(多少|几)/.test(s)) return 'retry';
  const question = s.replace(/请问|可以|能够|总共|合起来|合计|总计|1起|1共|共|能|要|需|用|有|得|贴上?|应当|应该|应|张数|数量|总数|张|幅|件|了|的|是|呢/g, '');
  if (!group) {
    const m = /^(?:每[行排]9)?(?:前?([1-4])[行排])?(?:多少|几)$/.exec(question);
    if (m) return Number(m[1] ?? 4) * 9;
  } else {
    const equal = /平均|均分|[1同]样多|相同|相等/.test(question);
    const per = question.replace(/如果|把|都|平均|均分/g, '')
      .replace(/^(?:36)?(?:分成|分为|分)?6[行排]/, '')
      .replace(/^(?:每1?[行排]|[行排][行排])(?:[1同]样多|相同|相等)/, '');
    if (/^每1?[行排](?:多少|几)$/.test(per)) return 6;
    if (/^1[行排](?:多少|几)$/.test(per)) return equal ? 6 : 'retry';
    const m = /^(?:前|每)?([2-5])[行排](?:多少|几)$/.exec(per);
    if (m) return equal ? Number(m[1]) * 6 : 'retry';
  }
  return 'unclear';
}

export type RowResult = { verdict: PaperVerdict; corrections?: string[] };

/** 同组只有一个凭据，订正位置却要精确到具体一格。第一步错时仍保留第二步的原笔。 */
export function checkReasoning(task: ReasoningTask, index: number, cells: string[], raw: string[]): RowResult {
  const values = raw.map(compact);
  const verdicts: PaperVerdict[] = values.map(v => !v || v === '?' ? 'unclear' : 'correct');
  const expect = (i: number, expected: number, wrong: PaperVerdict = 'answer') => {
    if (verdicts[i] === 'correct' && values[i] !== String(expected)) verdicts[i] = wrong;
  };
  const formula = (i: number, total: number, unit: string, accepts: (expr: string) => boolean) => {
    if (verdicts[i] === 'correct') verdicts[i] = equation(values[i], total, unit, accepts);
  };
  switch (task) {
    case 'fingers':
      expect(0, 6, 'retry');
      expect(1, 54, 'retry');
      break;
    case 'intervals': {
      const reversed = values[0] === '9' || values[1] === '5';
      expect(0, reversed ? 9 : 5, 'retry');
      expect(1, reversed ? 5 : 9, 'retry');
      expect(2, 45, 'retry');
      if (verdicts[3] === 'correct' && !/^(米|m)$/.test(values[3])) verdicts[3] = 'unit';
      break;
    }
    case 'pose': {
      if (verdicts[0] !== 'correct') break;
      const total = posted(index, values[0]);
      if (typeof total === 'number') expect(1, total, 'retry');
      else verdicts[0] = total;
      break;
    }
    case 'compare':
      formula(0, 63, '棵', s => amounts(s, 9));
      formula(1, 70, '棵', s => ['63+7', '7+63', '7×10', '10×7', '7×(9+1)', '(9+1)×7'].includes(s)
        || /^(9×7|7×9)\+7$|^7\+(9×7|7×9)$/.test(s));
      expect(2, 63); expect(3, 70);
      break;
    case 'price':
      formula(0, 90, '元', s => amounts(s, 9) || /^9×\(\d\+\d\)$|^\(\d\+\d\)×9$/.test(s));
      expect(1, 90);
      break;
    case 'patterns': {
      const n = index + 2;
      formula(0, n * n, '颗|个', s => s === n + '×' + n);
      // 可以一圈圈添，也可以按一行一行、黑白两色分开加。
      formula(1, n * n, '颗|个', s => s.includes('+') && !/[×÷]/.test(s));
      break;
    }
    case 'transfer':
      formula(0, 12, '人', s => amounts(s, 4));
      // 按总人数分，或先按每舱两辆分。不能把第二步变成与这批乘客无关的另一道除法。
      formula(1, 6, '辆', s => ['12÷2', '2×3', '3×2', '2+2+2', '4÷2×3', '(4÷2)×3', '3×(4÷2)',
        '4×3÷2', '3×4÷2', '(4×3)÷2', '(3×4)÷2'].includes(s));
      expect(2, 12); expect(3, 6);
      break;
    default: return { verdict: 'unclear' };
  }
  const corrections = cells.filter((_, i) => verdicts[i] !== 'correct');
  return corrections.length ? { verdict: verdicts.find(v => v !== 'correct')!, corrections } : { verdict: 'correct' };
}
