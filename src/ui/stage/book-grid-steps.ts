/**
 * 二上第 76 页原图引导的手势和配音节奏。坐标以一格为单位，手指滑过多少和老师念到哪里分别记录，
 * 快划时不会跳数，停手可以从已亮的格子接着划。只把完成的数学动作交给课状态。
 */
import type { BookCutAction, BookGridTool } from '../../schema/index.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import { GRID_ENDINGS, GRID_EQUATIONS, GRID_FACTS, GRID_TOTALS } from '../../schema/book-grid-voice.ts';

export type GridGuideProps = {
  tool: BookGridTool;
  onAction: (action: BookCutAction) => void;
  speak: (key: string) => Promise<void>;
  onReady: () => void;
};
export type GridFrame = {
  step: 'swipe' | 'slide' | 'turn' | 'move' | 'finish' | 'ready';
  row: number;
  lit: number;
  spoken: number;
  dx: number;
  dy: number;
};

export function firstGridFrame(mode: BookGridTool['mode']): GridFrame {
  const step = mode === 'rows' ? 'swipe' : mode === 'slide' ? 'slide' : 'turn';
  return { step, row: 1, lit: 0, spoken: 0, dx: 0, dy: 0 };
}

type GridReviewStep = {
  progress: SquareProgress;
  speech: string;
  ms: number;
  expression: string;
  result?: number;
};

/** 括号只点一次。演示值从刚拼过的格子数出，和批改、书写无关。即使设备无声，画面也至少停留一拍。 */
export function gridReview({ mode, rows }: BookGridTool): GridReviewStep[] {
  const addends = rows.map(([, width]) => width);
  const total = addends.reduce((sum, width) => sum + width, 0);
  const perRow = total / rows.length;
  const steps: GridReviewStep[] = [];
  if (mode === 'rows') {
    for (let i = 0; i < rows.length; i++) {
      steps.push({
        progress: { phase: 'count', row: i + 1 }, speech: GRID_TOTALS[i], ms: 850,
        expression: addends.slice(0, i + 1).join(' + '),
      });
    }
  }
  const groups = mode === 'rows' ? addends.join(' + ') + ' = ' : rows.length + ' 个 ' + perRow + '　';
  const expression = groups + perRow + ' × ' + rows.length + ' =';
  return [
    ...steps,
    { progress: { phase: 'multiply' }, speech: GRID_EQUATIONS[mode], ms: 2400, expression },
    { progress: { phase: 'result' }, speech: GRID_FACTS[mode], ms: 1450, expression, result: total },
    { progress: { phase: 'fill' }, speech: GRID_ENDINGS[mode], ms: 1750, expression, result: total },
  ];
}

/** 这三幅图的手势只在原题启用。平移一格，切拼从 (0,1) 逆时针转再移到 (5,0)。 */
export function gridSteps(mode: BookGridTool['mode'], { onAction, speak, onReady }: Omit<GridGuideProps, 'tool'>,
  update: (next: GridFrame) => void) {
  let frame = firstGridFrame(mode);
  let finger: { x: number; y: number; from: number } | undefined;
  let stopped = false, reading = false;
  function paint(change: Partial<GridFrame>) {
    frame = { ...frame, ...change };
    update(frame);
  }
  async function finish(text: string) {
    paint({ step: 'finish' });
    await speak(text);
    if (stopped) return;
    paint({ step: 'ready' });
    onReady();
  }
  function nextRow() {
    const { row } = frame;
    finger = undefined;
    paint({ lit: 0, spoken: 0, row: Math.min(row + 1, 4) });
    if (row === 4) void finish('四个八');
    else if (row > 1) void speak(row === 2 ? '两个八' : '三个八');
  }
  async function count() {
    if (reading) return;
    reading = true;
    while (!stopped && frame.spoken < frame.lit) {
      paint({ spoken: frame.spoken + 1 });
      await speak('一二三四五六七八'[frame.spoken - 1]);
    }
    reading = false;
    if (!stopped && frame.spoken === 8) nextRow();
  }
  function light(n: number) {
    if (n <= frame.lit) return;
    paint({ lit: n });
    if (n === 8) {
      finger = undefined;
      onAction({ op: 'row', row: frame.row - 1 });
    }
    if (frame.row === 1) void count();
    else if (n === 8) nextRow();
  }
  function advance() {
    if (stopped) return;
    finger = undefined;
    switch (frame.step) {
      case 'swipe': light(8); break;
      case 'slide':
        paint({ dx: 1 });
        onAction({ op: 'slide', shift: 1 });
        void finish('排齐了，还是四个八。');
        break;
      case 'turn':
        paint({ step: 'move' });
        onAction({ op: 'turn' });
        void speak('转了四分之一圈。');
        break;
      case 'move':
        paint({ dx: 5, dy: -1 });
        onAction({ op: 'move', x: 5, y: 0 });
        void finish('拼成了正方形，五个五。');
        break;
    }
  }
  function down(x: number, y: number) {
    if (finger || stopped) return false;
    switch (frame.step) {
      case 'swipe': if (frame.lit === 8 || Math.abs(y - (frame.row - .5)) > .9) return false; break;
      case 'slide': if (y < .65 || y > 3.35) return false; break;
      // 孩子常直接按在箭头的字上，从“拖过去”起手也能把整块带走。
      case 'turn': if (x > 4.3) return false; break;
      case 'move': if (y < .5 || x > 6.2 || (x > 4.5 && y > 2.35)) return false; break;
      default: return false;
    }
    finger = { x, y, from: frame.lit };
    return true;
  }
  function follow(x: number, y: number, up: boolean) {
    if (!finger) return;
    const { from, x: start } = finger, dx = x - start, dy = y - finger.y;
    if (up) finger = undefined;
    switch (frame.step) {
      case 'swipe':
        // 每行只往前数。滑过剩余长度七成即可吸附到末尾，不需要把手指拖出图。
        if (dx > .13) light(up && dx >= (8 - from) * .7 ? 8 : Math.min(8, from + 1 + Math.floor(dx)));
        break;
      case 'slide':
        if (up && dx >= .4) advance();
        else paint({ dx: up ? 0 : Math.min(1, Math.max(0, dx)) });
        break;
      case 'turn':
        if (up) advance();
        break;
      case 'move':
        // 右上只此一处缺口，朝它拖过一半即可。没有落到缺口时仍留在转好的位置。
        if (up && dx >= Math.min(2.5, Math.max(1.4, 7 - start)) && dy <= 1) advance();
        else paint({ dx: up ? 0 : Math.min(5, Math.max(0, dx)), dy: up ? 0 : Math.min(0, Math.max(-1, dy)) });
        break;
    }
  }
  function cancel() {
    if (!finger) return;
    finger = undefined;
    if (frame.dx || frame.dy) paint({ dx: 0, dy: 0 });
  }
  return { down, follow, advance, cancel, stop() { stopped = true; finger = undefined; } };
}
