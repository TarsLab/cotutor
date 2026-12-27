/**
 * 竖式逐位算加减，跟学和编稿共用。用整数个最小计数单位计算，保留题面末尾的零。
 * 退位时逐列换十，503 减 278 先把一百换成十个十，然后才能把一个十换给个位。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';

export type PlaceSum = Extract<MathTool, { kind:'placeSum' }>;
type Turn = { kind:'align'; col:number } |
  { kind:'borrow'; col:number; before:number; receive:number } |
  { kind:'solve'; col:number; top:number; bottom:number; carry:number; amount:number; digit:number };
export const units = ['百分位', '十分位', '个位', '十位', '百位', '千位'];
export const sumX = (i:number) => 374 - i * 53;

export function sumParts(a:string, b:string) {
  const scale = Math.max(...[a,b].map(s => s.split('.')[1]?.length ?? 0));
  const align = (s:string) => {
    const [whole, fraction = ''] = s.split('.');
    return whole + fraction.padEnd(scale, '0');
  };
  return { scale, left:align(a), right:align(b) };
}

export function sumWork({ a, b, op }: PlaceSum) {
  const { scale, left, right } = sumParts(a,b);
  const add = op === '+', width = Math.max(left.length, right.length);
  const row = (s:string) => [...s.padStart(width,'0')].reverse().map(Number);
  const top = row(left), bottom = row(right);
  const turns:Turn[] = [{ kind:'align', col:scale }];
  const result:number[] = [];
  let carry = 0;
  for (let i = 0; i < width || carry; i++) {
    if (!add && top[i] < bottom[i]) {
      let j = i + 1;
      while (j < width && !top[j]) j++;
      if (j >= width) throw new Error('退位后仍不够减');
      while (j > i) {
        turns.push({ kind:'borrow', col:j, before:top[j], receive:top[j-1] });
        top[j]--;
        top[--j] += 10;
      }
    }
    const x = top[i] ?? 0, y = bottom[i] ?? 0;
    const amount = add ? x + y + carry : x - y;
    turns.push({ kind:'solve', col:i, top:x, bottom:y, carry, amount, digit:amount % 10 });
    result.push(amount % 10);
    carry = Math.floor(amount / 10);
  }
  while (result.length > scale + 1 && result.at(-1) === 0) result.pop();
  const digits = result.slice().reverse().join('');
  const total = scale ? digits.slice(0,-scale) + '.' + digits.slice(-scale) : digits;
  return { scale, left, right, width, turns, result, total, place:(i:number) => units[2 - scale + i] };
}

export function sumDrawing(tool:PlaceSum, drawing:LessonLayout) {
  const { turns, place, scale } = sumWork(tool);
  for (const turn of turns) {
    const { col } = turn, x = sumX(col);
    if (turn.kind === 'align') {
      const line = scale ? x + 26 : x;
      drawing.frames.push({ phase:'ready', action:swipe([line,96],[line,265]), note:scale ? '小数点对齐' : '个位对齐' });
    } else if (turn.kind === 'borrow') {
      drawing.frames.push({ phase:'move', action:drag([x,101],[x + 53,101]), note:'从' + place(col) + '退一给' + place(col-1) });
    } else {
      drawing.frames.push({ phase:'group', action:tap(x,259), note:'计算' + place(col) });
    }
  }
}

export function sumRevealed(tool:PlaceSum, step:number, cells:string[]) {
  const { turns } = sumWork(tool);
  const seen = turns.slice(0,step).filter(t=>t.kind === 'solve').length;
  return tool.paper === 'digits' ? cells.slice(0,seen) : step >= turns.length ? cells : [];
}
