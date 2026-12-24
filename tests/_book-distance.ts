// 长度课合成讲稿使用的老师端判断依据，独立于应用里的旧包兼容数据。
import type { DistanceTask } from '../src/schema/book-distance-tasks.ts';

export const distanceKeys: Partial<Record<DistanceTask, string[]>> = {
  tools: ['软尺', '卷尺', '皮尺', '测量轮'],
  units: ['厘米', '米', '厘米'],
  objects: ['厘米', '厘米', '米', '米'],
  chooseUnit: ['厘米', '厘米', '米', '厘米', '米', '米'],
  fit: ['步', '庹', '拃'],
  spans: ['都用同一根纸条量'],
  board: ['刚量到的地方', 'm'],
  clothing: ['头顶', '从一边肩头到另一边肩头', '绕腰一圈'],
  stride: ['上一拃的终点', '每一步尽量一样长'],
  bodyUnits: ['一根手指的宽', '从中指尖到手腕', '同一只脚的脚跟到脚尖', '从中指尖到肘', '张开手量拇指尖到中指尖', '两臂平伸，两手中指尖之间', '迈一步，前后两脚尖之间'],
  pole: ['小学生', '米'],
  ancient: ['一拃', '一跬', '两跬'],
};
