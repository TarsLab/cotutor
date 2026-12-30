/** 二上第 76 页实书探针与批改单测的题区、印刷格和演算位置，正式代码从课本的题面取这些位置。 */
export const SQUARES_PAGE = 81;
export const SQUARES_ZONE = '76-1.3';
export const SQUARES_CELLS = ['76-格0', '76-格1', '76-格2'];
// 演算笔迹不属于作答格，不参加批改。
export const SQUARES_WORK = '81.题-76--1-点-3-方格演算';
// 三图各有一层记号，提问时只取正在看的那一幅。
export const SQUARES_MARKS = SQUARES_CELLS.map((_, i) => '81.题-76--1-点-3-方格圈画' + i);
// 琴键答卷另存两块手写区。只有答句的两个数落回原书空格，圈画不参加批改。
export const PIANO_ZONE = '76-1.2';
export const PIANO_WORK = '81.题-76--1-点-2-琴键算式';
export const PIANO_MARKS = '81.题-76--1-点-2-琴键圈画';
