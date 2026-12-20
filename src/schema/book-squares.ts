/** 第 76 页交题只对这份原书、这一题的三个填空开放。同页同题号的其他版本沿用自己的讲解。 */
export const SQUARES_SOURCE = 'b7c84671803bec668a9f581185780f2295e7fca32f0ed5147854477d1aca0f98';
export const SQUARES_PAGE = 81;
export const SQUARES_ZONE = '76-1.3';
export const SQUARES_CELLS = ['76-格0', '76-格1', '76-格2'];

// 孩子开口时冻结画面进度。只传动作和位置，数值结论由老师从对应的备课里取。
export const SQUARE_PHASES = ['swipe', 'slide', 'turn', 'move', 'ready', 'count', 'multiply', 'result', 'fill', 'write', 'submitted'] as const;
export type SquareProgress = { phase: typeof SQUARE_PHASES[number]; row?: number; lit?: number; spoken?: number };
export const SQUARE_HELP = ['guided', 'shown'] as const;
export type SquareHelp = typeof SQUARE_HELP[number];
