/**
 * 旧题面的工具名只在这里换算成所需答卷能力。试做绑定取代独立实验，但不能取代
 * 用来交卷的格、原笔联动、演算区和表格。一个观察问不应让整卷载入任何能力。
 */
import type { MathPart, MathTool, MathBlank } from '../../../schema/book-math-part.ts';
import { divisionDraft } from '../../../schema/book-math-division.ts';
import { productDraft, byDigit } from '../../../schema/book-math-long-product.ts';
import { longPairs } from '../../../schema/book-math-network.ts';
import { controlSideRoom } from '../book-paper-features.ts';

const native = {
  trials: [
    'rateStrip', 'tierCost', 'decimalDivide', 'wholePortions', 'comparePoints', 'cardMover', 'equalPan',
    'areaLetters', 'growthRows', 'pairGraph', 'areaTransform', 'areaNumbers', 'areaUnits', 'baseHeights',
    'areaParts', 'stackRows', 'tileProbe', 'chanceDraw', 'productLine', 'legSquares', 'quadChange', 'paperBand',
    'quad', 'decimalShift', 'stickTriangle', 'braceFrame', 'joinCorners', 'countTriangles', 'fallIntervals',
    'axisDistance', 'foldStrip', 'movePiece', 'stackedBars', 'triangleCases', 'rectangleCount', 'mirror',
    'paperCut', 'paperCraft', 'rectangle', 'stepShape', 'joinShapes', 'areaGrid', 'unitGrid', 'tally',
    'statTable', 'frequency', 'dateSpan', 'dayClock', 'solarTerms', 'decimalUnits', 'integerLine', 'decimalLine',
    'decimalOrder', 'overlap', 'decimalCards', 'garden', 'venn', 'awards', 'tangram', 'compass', 'observe',
  ],
  preview: [
    'exchangeSheet', 'tryValues', 'measureTrap', 'surveyProduct', 'decimalProduct', 'boundProduct', 'crease',
    'decimalColumn', 'decimalPuzzle', 'integerRings', 'fold', 'operationLaw',
  ],
  select: [
    'spinDial', 'edgeSort', 'headingDial', 'campusMap', 'metricRank', 'triangleSort', 'overlay', 'turnSeries',
  ],
  table: [
    'chanceTable', 'numberWorkshop', 'zooMap', 'cashBook', 'sampleLog', 'diceTrial', 'planting', 'barChart',
  ],
  notes: [
    'paperArea', 'pace', 'tunnel', 'areaStrip', 'localWeek', 'lunchTray', 'lunchPoll', 'twoKinds', 'batchScale',
  ],
  place: ['placeValue'],
  drawing: [
    'linePair', 'setSquare', 'shapeHunt', 'paperSlice', 'tileAssembly', 'treasurePlan', 'paperAngle', 'cubeViews',
    'triangleHeight', 'polygonFan', 'symmetryAxes', 'gridMotion', 'shiftBoard', 'latticeArea', 'tileStudio',
    'bladeTurn',
  ],
  actions: [
    'cage', 'sumGrid', 'makeFormula', 'splitProduct', 'rideRoutes', 'meanPile', 'patternBench', 'hundredWindow',
    'quantity', 'basket', 'productCards', 'digitGame', 'courier',
  ],
  color: ['decimalTrack', 'decimalPaint', 'areaRuler', 'areaPaint', 'chancePaint'],
  measure: ['protractor', 'perimeter', 'ruler'],
} satisfies Record<string, MathTool['kind'][]>;
type Native = keyof typeof native;
const inputs = new Map<MathTool['kind'], Native>();
for (const name of Object.keys(native) as Native[]) {
  for (const kind of native[name]) inputs.set(kind, name);
}

export type PaperCapability = Native | 'columns' | 'layout' | 'calculator' | 'links' | 'mark' | 'shapes' | 'numbers' | 'pairs';

export function fractionPair(part: MathPart, i: number) {
  const asks = part.tool.kind === 'fraction' ? part.tool.asks : undefined;
  return (asks?.[i] === 'top' || asks?.[i] === 'resultTop') && asks[i+1] === 'bottom' ||
    asks?.[i] === 'other' && asks[i+1] === 'divisor';
}

// 相同教具可能只有普通手写、选择或键盘。按本问实际显示的控件分流。
function nativeInput({ tool, blanks, instrument }: MathPart) {
  // 只有不读写原笔的独立试做能被程序替换。作图、听数、联动预览仍须保留宿主入口。
  const capability = inputs.get(tool.kind);
  if (instrument?.modes.some(m => m === 'paper') &&
      (capability === 'trials' || tool.kind === 'protractor' && blanks[0].kind !== 'ray')) return;
  switch (tool.kind) {
    case 'decimalColumn': if (!tool.arrange && !tool.verify) return; break;
    case 'decimalProduct': if (!tool.work && tool.mode !== '变倍' && tool.mode !== '验算') return; break;
    case 'operationLaw': if (!tool.decimal || tool.numbers) return; break;
    case 'rectangle': if (!tool.lab) return; break;
    case 'decimalOrder': if (tool.mode === 'compare') return; break;
    case 'statTable': if (tool.from !== undefined) return; break;
    case 'meanPile': if (tool.mode !== '分一分') return; break;
    case 'integerRings': if (!tool.other) return; break;
    case 'venn': if (tool.data.mode !== '个数') return; break;
    case 'campusMap': case 'headingDial': if (blanks[0].kind !== 'choice') return; break;
  }
  return capability;
}

function layout(part: MathPart): PaperCapability | undefined {
  const t = part.tool;
  switch (t.kind) {
    case 'longDivision': if (t.paper === 'digits' || divisionDraft(t)) return 'columns'; break;
    case 'longProduct': if (byDigit(t) || productDraft(t)) return 'columns'; break;
    case 'product': case 'placeSum': if (t.paper) return 'columns'; break;
    case 'divisionPuzzle': case 'productPuzzle': case 'lattice': return 'columns';
    case 'statTable': if (t.from !== undefined) return 'layout'; break;
    case 'frequency': if (t.ask === '分组' || t.ask === '合计') return 'layout'; break;
    case 'operationLaw': if (!t.numbers && !t.decimal) return 'layout'; break;
    case 'topicTree': case 'cageTable': return 'layout';
    case 'fraction': if (part.blanks.some((_, i) => fractionPair(part, i))) return 'pairs'; break;
  }
}

function control(blank: MathBlank, tool: MathTool): PaperCapability | undefined {
  switch (blank.kind) {
    case 'longDigits': return 'calculator';
    case 'links': return 'links';
    case 'shade': case 'paint': case 'outline': case 'angles': case 'trace': case 'mosaicTiles':
    case 'dividers': case 'tags': case 'bricks': case 'cut': return 'shapes';
    case 'members': case 'integers': case 'serial': case 'strides': case 'trip': case 'fleet': return 'numbers';
    case 'rankCards': if (tool.kind === 'runningScores') return 'mark'; break;
    case 'choice': if (tool.kind === 'regroup' || tool.kind === 'decimalProduct' && tool.mode === '点位') return 'mark'; break;
  }
}

export function paperCapabilities(part: MathPart): PaperCapability[] {
  if (!part.blanks.length || part.answer) return [];
  const modes = new Set<PaperCapability>();
  const add = (mode?: PaperCapability) => { if (mode) modes.add(mode); };
  add(nativeInput(part));
  add(layout(part));
  if (part.calculator) add('calculator');
  for (const blank of part.blanks) add(control(blank, part.tool));
  return [...modes];
}

export function instrumentRow(part: MathPart) {
  return paperCapabilities(part).length === 0;
}

export function instrumentPaper(parts: readonly MathPart[]) {
  return parts.every(p => !p.blanks.length || (p.tool.kind === 'instrument' || !!p.instrument) && instrumentRow(p));
}

// 这些旧版题面在图上完成整行，不能再添普通答格。
export function embedded({ tool, blanks }: MathPart) {
  switch (tool.kind) {
    case 'placeValue': return blanks[0]?.kind === 'placeKeys' || tool.mode === '数位' || tool.mode === '单位';
    case 'cubeViews': return tool.mode === '出题';
    case 'spinDial': return tool.task.item === '花瓣' && tool.task.number === 1;
    case 'cashBook': case 'decimalPuzzle': case 'chanceTable': case 'numberWorkshop':
    case 'zooMap': case 'triangleSort': case 'overlay': case 'turnSeries': return true;
    default: return false;
  }
}

// 窄屏要给浮动的交卷按钮让位，避免挡住图的一角或一整列输入。
const compact = new Set<MathTool['kind']>([
  'mirror', 'paperCut', 'paperCraft', 'rectangle', 'stepShape', 'joinShapes', 'areaGrid', 'unitGrid',
  'garden', 'tangram', 'compass', 'observe', 'surveyProduct', 'fold', 'overlay', 'turnSeries', 'perimeter', 'ruler',
]);
const sideRoom = new Set<MathTool['kind']>([
  ...[...inputs.keys()].filter(kind => !compact.has(kind)),
  'topicTree', 'cageTable', 'regroup', 'pairSeries', 'runningScores', 'productPuzzle', 'lattice', 'longProduct', 'rental',
]);
export function needsSideRoom(part: MathPart) {
  const { tool, blanks, calculator } = part;
  return controlSideRoom(part) || calculator || sideRoom.has(tool.kind) || tool.kind === 'overlay' && tool.turn ||
    blanks.some(b => b.kind === 'outline' || b.kind === 'longDigits' || b.kind === 'links' && (longPairs(b) || b.rule === 'match' && b.unique));
}

// 这些原笔由上方的整件教具写入，通用答格不再为它们添空白输入框。
export const writtenByTool = new Set<MathBlank['kind']>([
  'legPairs', 'paperArc', 'zooTrip', 'ownNumber', 'landmarks', 'assembly', 'sliceLines', 'shapeLoops',
  'edgeGroups', 'setLine', 'pairPlot', 'sumGroups', 'formulaKeys', 'cubeMarks', 'factorCut', 'scalePoints',
  'decimalFill', 'rankCards', 'altitude', 'diagonals', 'columnSeat', 'axisMarks', 'latticeTrace', 'shiftPath',
  'pourMoves', 'lunchCodes', 'patternTiles', 'windowNumbers', 'rulerFoot', 'latticePath', 'paintedArea',
  'tileDraft', 'trialMarks', 'chanceFill', 'rollPaper', 'treeRow', 'bladeInk', 'terms', 'baskets', 'cardMaximum',
  'deal', 'commands',
  'barHeights', 'ray', 'segment', 'faces',
]);
