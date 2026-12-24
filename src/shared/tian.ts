/**
 * 田字格的样子，全应用只有这一种。线和课本印的一样，字按笔画轮廓画，放在正中，占格子的七成一
 * （量自统编语文二上第 41 页的范字和描红，2026-12-24）。
 * 谁用：舞台的范字、白板和字卡（ui/stage/tian.tsx、homework-card.tsx），孩子页点字弹的格和老师写的字（ui/kid/kid-page.ts），
 * 听写和家长看听写（ui/dictation/、ui/parent/parent-page.ts）。改颜色和大小只改这里。
 */
export const TIAN = {
  /** 外框实线、十字虚线 */
  line: '#49b4dc',
  /** 正在写的那一格的框 */
  on: '#16827f',
  /** 范字、描红、孩子写的字、还没写到的笔画 */
  ink: '#2b2b2b', trace: '#f6c2c5', kid: '#1b5ca7', ghost: '#d9d5cc',
  pinyin: '#8c3c50',
  /** 字身占格子的几成 */
  body: .71,
  /** 孩子的笔画粗细占格子的几分之几 */
  pen: .038,
} as const;

/** 笔画数据是 1024 见方、y 向上。格子也按 1024 见方画时，把字放进正中 */
export const TIAN_EDGE = 1024 * (1 - TIAN.body) / 2;
export const TIAN_GLYPH = `translate(${TIAN_EDGE.toFixed(1)} ${TIAN_EDGE.toFixed(1)}) scale(${TIAN.body}) scale(1,-1) translate(0,-900)`;
