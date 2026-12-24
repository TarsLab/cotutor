/**
 * 二上第 76 页原图引导的手势和配音节奏。坐标以一格为单位，手指滑过多少和老师念到哪里分别记录，
 * 快划时不会跳数，停手可以从已亮的格子接着划。只把完成的数学动作交给课状态。
 */
import type { BookCutAction, BookGridTool } from '../../schema/index.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { gridLines } from '../../schema/book-grid-voice.ts';
import { drag, swipe, tap, type Action } from '../../schema/book-lesson-story.ts';
import { guideMotion, type GuideArea } from './book-guide-gesture.ts';

export type GridGuideProps = {
  tool: BookGridTool;
  onAction: (action: BookCutAction) => void;
  script?: BookFollow;
  speak: (text: string) => Promise<void>;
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

/** 本轮吸附和翻回去看使用同一个终点。右图中橙色块从 (0,1) 转到 (5,0)。 */
export function finalGridFrame(mode: BookGridTool['mode']): GridFrame {
  return {
    step: 'ready', row: mode === 'rows' ? 4 : 1, lit: 0, spoken: 0,
    dx: mode === 'slide' ? 1 : mode === 'stair' ? 5 : 0, dy: mode === 'stair' ? -1 : 0,
  };
}

/** 尚未亮起的第一格到末格的中心。只剩一格时，退一点给手指留出距离。 */
export function rowSwipe(lit: number): [number, number] {
  return [Math.min(lit + .5, 6.7), 7.5];
}

/** 图标和手指进度共用 SVG 路线，每格 100 个单位。 */
export function gridGesture({ step, row, lit }: GridFrame): Action | undefined {
  if (step === 'swipe' && lit < 8) {
    const [start, end] = rowSwipe(lit), y = row * 100 - 50;
    return swipe([start * 100, y], [end * 100, y]);
  }
  if (step === 'slide') return drag([750, 150], [850, 150]);
  if (step === 'turn') return tap(250, 350);
  if (step === 'move') return drag([250, 250], [750, 150]);
}

/** 以格为单位。只接管正在数的排、橙块和到缺口的短通道，阶梯旁的留白仍可回翻。 */
export function gridAreas({ step, row, lit }: GridFrame): GuideArea[] {
  if (step === 'swipe' && lit < 8) return [{ left: 0, top: row - 1, right: 8, bottom: row }];
  if (step === 'slide') return [{ left: 0, top: 1, right: 9, bottom: 3 }];
  if (step !== 'turn' && step !== 'move') return [];
  const areas = Array.from({ length: 4 }, (_, i) => ({
    left: step === 'turn' ? 3 - i : i, top: 1 + i, right: 4, bottom: 2 + i,
  }));
  if (step === 'move') {
    // 从 (2.5,2.5) 到 (7.5,1.5)。橙块以右只留箭头经过的一带。
    for (let x = 4; x < 8; x++) {
      const y = 2.5 - (x - 2) / 5;
      areas.push({ left: x, top: y - .65, right: x + 1, bottom: y + .65 });
    }
  }
  return areas;
}

type GridReviewStep = {
  progress: SquareProgress;
  speech: string;
  ms: number;
  expression: string;
  result?: number;
};

/** 括号只点一次。演示值从刚拼过的格子数出，和批改、书写无关。即使设备无声，画面也至少停留一拍。 */
export function gridReview({ mode, rows }: BookGridTool, script?: BookFollow): GridReviewStep[] {
  const lines = gridLines(mode, script);
  const addends = rows.map(([, width]) => width);
  const total = addends.reduce((sum, width) => sum + width, 0);
  const perRow = total / rows.length;
  const steps: GridReviewStep[] = [];
  if (mode === 'rows') {
    for (let i = 0; i < rows.length; i++) {
      steps.push({
        progress: { phase: 'count', row: i + 1 }, speech: lines.totals[i], ms: 850,
        expression: addends.slice(0, i + 1).join(' + '),
      });
    }
  }
  const groups = mode === 'rows' ? addends.join(' + ') + ' = ' : rows.length + ' 个 ' + perRow + '　';
  const expression = groups + perRow + ' × ' + rows.length + ' =';
  return [
    ...steps,
    { progress: { phase: 'multiply' }, speech: lines.equation, ms: 2400, expression },
    { progress: { phase: 'result' }, speech: lines.fact, ms: 1450, expression, result: total },
    { progress: { phase: 'fill' }, speech: lines.ending, ms: 1750, expression, result: total },
  ];
}

/** 这三幅图的手势只在原题启用。平移一格，切拼从 (0,1) 逆时针转再移到 (5,0)。 */
export function gridSteps(mode: BookGridTool['mode'], { onAction, speak, onReady, script }: Omit<GridGuideProps, 'tool'>,
  update: (next: GridFrame) => void) {
  const lines = gridLines(mode, script);
  let frame = firstGridFrame(mode);
  let finger: { x: number; y: number; from: number; read: ReturnType<typeof guideMotion>; cell: number } | undefined;
  let stopped = false, reading = false;
  function paint(change: Partial<GridFrame>) {
    frame = { ...frame, ...change };
    update(frame);
  }
  async function finish(text: string) {
    paint({ ...finalGridFrame(mode), step: 'finish' });
    await speak(text);
    if (stopped) return;
    paint({ step: 'ready' });
    onReady();
  }
  function nextRow() {
    const { row } = frame;
    finger = undefined;
    paint({ lit: 0, spoken: 0, row: Math.min(row + 1, 4) });
    if (row === 4) void finish(lines.groups[2]);
    else if (row > 1) void speak(lines.groups[row - 2]);
  }
  async function count() {
    if (reading) return;
    reading = true;
    while (!stopped && frame.spoken < frame.lit) {
      paint({ spoken: frame.spoken + 1 });
      await speak(lines.numbers[frame.spoken - 1]);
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
        onAction({ op: 'slide', shift: 1 });
        void finish(lines.moves[0]);
        break;
      case 'turn':
        paint({ step: 'move' });
        onAction({ op: 'turn' });
        void speak(lines.moves[0]);
        break;
      case 'move':
        onAction({ op: 'move', x: 5, y: 0 });
        void finish(lines.moves[1]);
        break;
    }
  }
  function down(x: number, y: number, cell: number) {
    const action = gridGesture(frame);
    if (finger || stopped || !action || !gridAreas(frame).some(a => x >= a.left && x <= a.right && y >= a.top && y <= a.bottom)) return false;
    const point = (u: number, v: number) => ({ x: u * cell / 100, y: v * cell / 100 });
    const read = action.gesture === 'tap'
      ? (u: number, v: number) => ({ fraction: 0, accepted: Math.hypot(u - x * cell, v - y * cell) < .75 * cell })
      : guideMotion(point(...action.from), point(...action.to), { x: x * cell, y: y * cell });
    finger = { x, y, from: frame.lit, cell, read };
    return true;
  }
  function follow(x: number, y: number, up: boolean) {
    if (!finger) return;
    const { from, cell } = finger, dx = x - finger.x, dy = y - finger.y;
    const { fraction, accepted } = finger.read(x * cell, y * cell);
    if (up) finger = undefined;
    switch (frame.step) {
      case 'swipe': {
        // 续划只剩两三格时，起止格心间的距离比格数少一格。即使取整偏了几像素，也能在箭尖前吸附。
        const [start, end] = rowSwipe(from);
        if (dx <= .13 || dx < .35 * Math.hypot(dx, dy)) break;
        const swept = fraction * (end - start);
        const enough = Math.min((8 - from) * .7, (end - start) * .86);
        // 松手才记整行。滑出当前行仍沿用落指时的排数，取消时已念的格可以接着数。
        if (up && accepted && (swept >= enough || x >= end - .15)) light(8);
        else light(Math.min(7, from + 1 + Math.floor(swept)));
        break;
      }
      case 'slide':
        if (up && accepted && fraction >= .4) advance();
        else paint({ dx: up ? 0 : fraction });
        break;
      case 'turn':
        if (!accepted) finger = undefined;
        else if (up) advance();
        break;
      case 'move':
        // 右上只此一处缺口，朝它拖过一半即可。没有落到缺口时仍留在转好的位置。
        if (up && accepted && fraction >= .5 && dy <= 1) advance();
        else paint({ dx: up ? 0 : 5 * fraction, dy: up ? 0 : -fraction });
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
