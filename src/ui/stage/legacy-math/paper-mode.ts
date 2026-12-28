/** 新旧题面混排的答卷兼容判断。只有还保留原 tool 的小问才需区分内置试做、专用布局和原笔联动。 */
import type { MathPart, MathTool } from '../../../schema/book-math-part.ts';
import { ordinaryFields } from '../book-paper-mode.ts';

// 兼容两种公开题面：只迁跟学的题须确认原卷没有试做，已迁试做的题仍可能需要专用答格。
const ordinary = new Set<MathTool['kind']>([
  'tiles', 'bars', 'order', 'shareUnits', 'unitParts', 'estimateDivision', 'productPattern', 'cycleStrip',
  'metricChange', 'shoppingSlip', 'bookPrice', 'doubleCheck', 'pairSeries', 'almanac', 'angle', 'motion',
  'polygon', 'triangleAngles', 'dial', 'boat', 'code', 'border', 'wall', 'mosaic', 'network', 'snip', 'partition',
  'decimalMix', 'decimalApprox', 'decimalRewrite', 'decimalName', 'decimalCompare', 'decimalPlace', 'decimalProof',
]);
const customFields = new Set<MathTool['kind']>([
  'longDivision', 'longProduct', 'divisionPuzzle', 'productPuzzle', 'lattice', 'product', 'placeValue', 'placeSum',
  'regroup', 'operationLaw', 'cageTable', 'chanceTable', 'cashBook', 'cubeViews', 'spinDial', 'statTable', 'frequency',
  'decimalColumn', 'decimalProduct', 'decimalPuzzle', 'fraction', 'numberWorkshop', 'zooMap', 'topicTree',
  'triangleSort', 'overlay', 'turnSeries', 'runningScores',
]);

export function instrumentRow(part: MathPart) {
  if (!ordinaryFields(part)) return false;
  if (part.tool.kind === 'instrument') return true;
  if (!part.instrument) return false;
  return part.instrument.modes.some(m => m === 'paper') ? !customFields.has(part.tool.kind) : ordinary.has(part.tool.kind);
}

export function instrumentPaper(parts: readonly MathPart[]) {
  return parts.every(part => !part.blanks.length || instrumentRow(part));
}
