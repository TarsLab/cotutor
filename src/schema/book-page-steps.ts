/**
 * 二上第 76 页的跟做节拍。舞台按孩子的动作翻步，家里的服务用同一份台词离线备音。
 * step 只数孩子做过的动作。老师补念口诀或对照两种凑法时，步数不变。
 */
import { PAGE_FACTS, PAGE_STARTS, type SquareProgress } from './book-squares.ts';

export type PianoLine = 'white' | 'black' | 'answer';

export type PageFrame = {
  phase: SquareProgress['phase']; step: number;
} & ({ direction: 'left' | 'right'; cue: string } | { speech: string; ms: number; demo?: PianoLine });

function number(n: number): string {
  const digits = '零一二三四五六七八九';
  if (n < 10) return digits[n];
  return (n < 20 ? '' : digits[Math.floor(n / 10)]) + '十' + (n % 10 ? digits[n % 10] : '');
}
const count = (n: number) => n === 2 ? '两' : number(n);

function fact(each: number, groups: number) {
  const rhyme = number(Math.min(each, groups)) + number(Math.max(each, groups)) + number(each * groups);
  const across = each > groups ? '横着看，也是' + count(each) + '个' + number(groups) + '。' : '';
  const frames: PageFrame[] = [
    { phase: 'fact', step: 0, direction: 'right', cue: '一列一列地数' },
    { phase: 'multiply', step: 1, speech: count(groups) + '个' + number(each) + '，写成' + number(each) + '乘' + number(groups) + '。' + across, ms: across ? 2100 : 1300 },
    { phase: 'result', step: 1, speech: rhyme + '。', ms: 1200 },
    { phase: 'fill', step: 1, speech: number(each) + '乘' + number(groups) + '，得' + number(each * groups) + '。', ms: 1450 },
  ];
  return { kind: 'fact', each, groups, rhyme, frames } as const;
}

function keys() {
  const frames: PageFrame[] = [
    { phase: 'keys', step: 0, direction: 'right', cue: '数一组里的白键' },
    { phase: 'keys', step: 1, speech: '一组有七个白键。', ms: 900 },
    { phase: 'keys', step: 1, direction: 'right', cue: '再数黑键' },
    { phase: 'keys', step: 2, speech: '两个，三个，合起来五个黑键。', ms: 1250 },
    { phase: 'keys', step: 2, direction: 'right', cue: '沿着红线，一组一组数' },
    { phase: 'multiply', step: 3, speech: '一共七组。白键有七个七，黑键有七个五。', ms: 1800 },
    { phase: 'result', step: 3, speech: '七七四十九，有四十九个白键。', ms: 1500 },
    { phase: 'fill', step: 3, speech: '五七三十五，有三十五个黑键。', ms: 1800 },
    // 读完两行结果，再在答卷上依次写算式和答句。示范不算孩子作答或新做了一步。
    { phase: 'fill', step: 3, demo: 'white', speech: '先写白键，七乘七等于四十九个。', ms: 3200 },
    { phase: 'fill', step: 3, demo: 'black', speech: '再写黑键，五乘七等于三十五个。', ms: 3000 },
    { phase: 'fill', step: 3, demo: 'answer', speech: '答，有四十九个白键，三十五个黑键。', ms: 2800 },
  ];
  return { kind: 'keys', frames } as const;
}

function group(column: number) {
  const each = column + 6, groups = column * 2 + 3;
  // 先看两个乘数都印好了的那一行。右栏从 8 × 8 − 8 入手，反推加法那一行。
  const first = column === 2 ? -1 : 1;
  const frames: PageFrame[] = [];
  for (const [step, delta] of [first, -first].entries()) {
    const add = delta > 0, action = add ? '添' : '减';
    frames.push({ phase: 'group', step, direction: add ? 'right' : 'left', cue: action + '一组' });
    const speech = step === 0
      ? count(groups - delta) + '个' + number(each) + '，' + action + '一组，' + (add ? '就有' : '剩下') + count(groups) + '个' + number(each) + '。'
      : '要得到' + count(groups) + '组，' + action + '一组之前，就有' + count(groups - delta) + '组。';
    frames.push({ phase: step === 0 ? 'group' : 'result', step: step + 1, speech, ms: 1800 });
  }
  frames.push({
    phase: 'fill', step: 2, ms: 2400,
    speech: '每组' + number(each) + '个不变，最后都是' + number(groups) + '组，一共' + number(each * groups) + '个。',
  });
  return { kind: 'group', each, groups, first, frames } as const;
}

function jump(index: number) {
  const forward = index < 4;
  const anchor = forward ? 21 : 64, delta = forward ? 7 : -8;
  const hops = forward ? index + 1 : index - 3;
  const frames: PageFrame[] = [];
  for (let step = 0; step < hops; step++) {
    frames.push({ phase: 'jump', step, direction: forward ? 'right' : 'left', cue: forward ? '加 7，往前跳' : '减 8，往回跳' });
    const last = step + 1 === hops, n = anchor + delta * step;
    frames.push({
      phase: last ? 'result' : 'jump', step: step + 1,
      speech: last ? number(n) + (forward ? '加七' : '减八') + '，得' + number(n + delta) + '。' : number(n + delta),
      ms: last ? 1400 : 480,
    });
  }
  frames.push({
    phase: 'fill', step: hops, ms: 1250,
    speech: (forward ? '每次多七' : '每次少八') + '，这里填' + number(anchor + delta * hops) + '。',
  });
  return { kind: 'jump', anchor, delta, hops, frames } as const;
}

export function pageGuide(zone: string, start: number) {
  const index = Object.hasOwn(PAGE_STARTS, zone) ? PAGE_STARTS[zone].indexOf(start) : -1;
  if (index < 0) return;
  switch (zone) {
    case '76-1.1': return fact(...PAGE_FACTS[index]);
    case '76-1.2': return keys();
    case '76-1.4': return group(index);
    case '76-1.5': return jump(index);
  }
}

export type PageGuidePlan = NonNullable<ReturnType<typeof pageGuide>>;
