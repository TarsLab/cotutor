/**
 * 数字编码按区段数位置。未给数的段只表示位数，用来研究号码结构。
 * 编号时保留每一位，包括开头的零。每格存一笔，横坐标是位次，纵坐标是数字加十。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap } from './book-lesson-story.ts';

export type CodeTool = Extract<MathTool, {kind:'code'}>;
type Ink = [number,number][][];
export function codeBands(t:CodeTool) {
  const n = t.bands.reduce((sum,b) => sum + b.places,0);
  const pitch = Math.min(82,740/n);
  let offset = 0;
  return t.bands.map(b => {
    const start = offset;
    offset += b.places;
    const cells = Array.from({length:b.places},(_,i)=>start+i);
    const text = b.value === undefined ? undefined : String(b.value).padStart(b.places,'0');
    const x = (i:number) => 400 + (start+i+.5-n/2)*pitch;
    return { ...b, start, end:offset, pitch, cells, text, x };
  });
}

export function codeDrawing(t:CodeTool, plan: ReturnType<typeof layout>) {
  for (const b of codeBands(t)) {
    const y = 149;
    const cue = b.places === 1 ? tap(b.x(0),y) : swipe([b.x(0)-10,y],[b.x(b.places-1)+10,y]);
    plan.add('group',cue,undefined,'从第'+(b.start+1)+'位看这一段的'+b.places+'位');
  }
}

export function serialDigits(places:number, ink:Ink) {
  const digits = Array<string>(places).fill('');
  for (const stroke of ink) {
    if (stroke.length !== 1) return;
    const [p, y] = stroke[0];
    if (!Number.isInteger(p) || p<1 || p>places || !Number.isInteger(y) || y<10 || y>19 || digits[p-1]) return;
    digits[p-1] = String(y-10);
  }
  return digits;
}
export function serialInk(digits:string[]):Ink {
  return digits.flatMap((v,i):Ink => v === '' ? [] : [[[i+1,10+Number(v)]]]);
}
export function serialRead(places:number, ink:Ink) {
  const digits = serialDigits(places,ink);
  if (digits?.every(v=>v!=='')) return digits.join('');
}
