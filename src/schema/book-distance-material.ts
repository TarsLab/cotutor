/**
 * 长度题的纸面条件和备选项。跟学、答卷共用图上单位，尺子随图缩放。
 * 画线存起止的刻度值而非像素，横竖屏切换后仍能从原来的两点接着量。
 */
import type { BookInk } from './index.ts';
import type { DistanceTask } from './book-distance-tasks.ts';
import { matchBoard } from './book-practice.ts';

export const golombTicks = [0, 1, 4, 6];
export const unitItems = {
  units: ['课桌长60', '篮球场长28', '麻雀的爪印长3'],
  objects: ['矿泉水瓶高约25', '书的厚度约1', '大象的高度约3', '从操场一头走到另一头，有50'],
  chooseUnit: ['数学书长约26', '灯管长约50', '房间高约3', '字典厚约6', '大树高约8', '教室长约10'],
};

export const fitMatch = matchBoard([
  ['一段弯曲道路的长度', '步'], ['古树树干粗', '庹'], ['贴福字时确定位置', '拃'],
], [2, 1, 0]);
export const { sources: fitObjects, targets: fitTargets } = fitMatch;

const tools = ['软尺', '卷尺', '皮尺', '测量轮'];
const placement = ['零没对齐', '沿边对齐', '尺子斜了'];
const slopes = ['水平放', '向右上斜', '向右下斜'];
type Choice = { ask: string; options: string[] };
export const distanceQuestions: Partial<Record<DistanceTask, Choice[]>> = {
  clothing: [
    { ask: '量身高，从脚下的地面竖直量到哪里？', options: ['肩头', '头顶'] },
    { ask: '量肩宽，要量哪一段？', options: ['从一边肩头到另一边肩头', '从肩头到手腕'] },
    { ask: '量腰围，怎样放软尺？', options: ['只量腰前面', '绕腰一圈'] },
  ],
  stride: [
    { ask: '用拃量衣服，下一拃从哪里接着量？', options: ['上一拃的终点', '上一拃的中间'] },
    { ask: '每两步摆一个锥桶，怎样让间隔差不多？', options: ['一会儿大步，一会儿小步', '每一步尽量一样长'] },
  ],
  bodyUnits: [
    { ask: '一指', options: ['一根手指的宽', '一根手指的长'] },
    { ask: '一手', options: ['从中指尖到肘', '从中指尖到手腕'] },
    { ask: '一脚', options: ['两只脚尖之间', '同一只脚的脚跟到脚尖'] },
    { ask: '一肘', options: ['从中指尖到肘', '从手腕到肘'] },
    { ask: '一拃', options: ['并拢五指量掌宽', '张开手量拇指尖到中指尖'] },
    { ask: '一庹', options: ['两臂平伸，两手中指尖之间', '两肩之间'] },
    { ask: '一步', options: ['同一只脚的脚跟到脚尖', '迈一步，前后两脚尖之间'] },
  ],
  ancient: [
    { ask: '图中“布手知尺”的量法像哪种身体尺？', options: ['一指', '一拃'] },
    { ask: '古文里，迈出一次的距离叫什么？', options: ['一跬', '一步'] },
    { ask: '图中古文的“一步”有几跬？', options: ['一跬', '两跬', '四跬'] },
  ],
  spans: [
    { ask: '图中木棍有几个脚长？', options: ['3个', '4个', '5个'] },
    { ask: '同样长的桌子，孩子量了5拃，老师量了3拃。谁的一拃长？', options: ['孩子', '老师'] },
    { ask: '怎样量，结果才方便比较？', options: ['都用同一根纸条量', '各用自己的一拃量'] },
  ],
  align: ['左图', '中图', '右图'].map(ask => ({ ask, options: placement })),
  board: [
    { ask: '量黑板的长，哪把尺子挪动的次数少？', options: ['短直尺', '米尺'] },
    { ask: '量完第一米，下一次把零刻度对准哪里？', options: ['刚量到的地方', '黑板的起点'] },
    { ask: '米用哪个字母表示？', options: ['cm', 'm'] },
  ],
  tools: ['沿圆桌边绕一圈，选能弯、没有盒子的带尺', '量桌面长边，选能拉出又自动收回的钢尺',
    '量操场的长边，选装在圆盒里的长带尺', '沿着弯路滚动测量'].map(ask => ({ ask, options: tools })),
  tilt: ['左边的线段', '中间的线段', '右边的线段'].map(ask => ({ ask, options: slopes })),
  straight: ['第一条', '第二条', '第三条', '第四条'].map(ask => ({ ask, options: ['是线段', '不是线段'] })),
  pole: [
    { ask: '13厘米和小学生的身高比，哪个高？', options: ['小学生', '13厘米'] },
    { ask: '学校的旗杆高约13，选哪个单位合适？', options: ['厘米', '米'] },
  ],
};

type Ink = BookInk['ink'];
const tick = (n: number) => Number.isInteger(n) && n >= 0 && n <= 12;
export function encodeSpan(a: number, b: number): Ink {
  return tick(a) && tick(b) && a !== b ? [[[a, 0], [b, 0]]] : [];
}
export function decodeSpan(ink?: Ink): [number, number] | undefined {
  if (ink?.length !== 1 || ink[0].length !== 2) return;
  const [[a, y], [b, z]] = ink[0];
  if (y === 0 && z === 0 && tick(a) && tick(b) && a !== b) return [a, b];
}
