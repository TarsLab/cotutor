/** 旧数学题面的答格契约。制包和安装按原有作答编码核对，新随书程序不能借用这些专用格。 */
import { z } from 'zod';
import { mathField as field, mathChoiceField } from '../book-math-instrument-source.ts';
import type { MathPart, MathBlank, MathTool } from '../book-math-part.ts';
import { shadeProblem, shadeShape } from '../book-math-fraction-source.ts';
import { linksShape, linkProblem } from '../book-math-network-source.ts';
import { fleetShape } from '../book-math-rental-source.ts';
import { tripShape } from '../book-math-meeting-source.ts';
import { bricksShape } from '../book-math-wall-source.ts';
import { tagsShape } from '../book-math-corners-source.ts';
import { angleShape } from '../book-math-angle-source.ts';
import { strideShape } from '../book-math-compass-source.ts';
import { traceShape } from '../book-math-straight-source.ts';
import { serialShape } from '../book-math-code-source.ts';
import { rulerLimit } from '../book-math-ruler-source.ts';
import { outlineShape } from '../book-math-polygon-source.ts';
import { mosaicShape } from '../book-math-mosaic-source.ts';
import { paintShape } from '../book-math-border-source.ts';
import { dividersShape } from '../book-math-partition-source.ts';
import { membersShape } from '../book-math-venn-source.ts';
import { integersShape } from '../book-math-integer-rings-source.ts';
import { rayShape } from '../book-math-protractor-source.ts';
import { placeKeysShape } from '../book-math-place-value-source.ts';
import { barHeightsShape } from '../book-math-bar-chart-source.ts';
import { commandsShape } from '../book-math-courier-source.ts';
import { dealShape } from '../book-math-digit-game-source.ts';
import { cardMaximumShape } from '../book-math-product-cards-source.ts';
import { basketsShape } from '../book-math-basket-source.ts';
import { termsShape } from '../book-math-quantity-source.ts';
import { pairPlotShape } from '../book-math-line-pair-source.ts';
import { setLineShape } from '../book-math-set-square-source.ts';
import { edgeGroupsShape } from '../book-math-edge-sort-source.ts';
import { shapeLoopsShape } from '../book-math-shape-hunt-source.ts';
import { sliceLinesShape } from '../book-math-paper-slice-source.ts';
import { assemblyShape } from '../book-math-tile-assembly-source.ts';
import { landmarksShape } from '../book-math-treasure-plan-source.ts';
import { ownNumberShape } from '../book-math-number-workshop-source.ts';
import { zooTripShape } from '../book-math-zoo-map-source.ts';
import { paperArcShape } from '../book-math-paper-angle-source.ts';
import { legPairsShape } from '../book-math-cage-source.ts';
import { sumGroupsShape } from '../book-math-sum-grid-source.ts';
import { formulaKeysShape } from '../book-math-make-formula-source.ts';
import { cubeMarksShape } from '../book-math-cube-views-source.ts';
import { factorCutShape } from '../book-math-split-product-source.ts';
import { scalePointsShape } from '../book-math-decimal-track-source.ts';
import { decimalFillShape } from '../book-math-decimal-paint-source.ts';
import { rankCardsShape } from '../book-math-metric-rank-source.ts';
import { altitudeShape } from '../book-math-triangle-height-source.ts';
import { diagonalsShape } from '../book-math-polygon-fan-source.ts';
import { columnSeatShape } from '../book-math-decimal-column-source.ts';
import { axisMarksShape } from '../book-math-symmetry-axes-source.ts';
import { latticeTraceShape } from '../book-math-grid-motion-source.ts';
import { shiftPathShape } from '../book-math-shift-board-source.ts';
import { pourMovesShape } from '../book-math-mean-pile-source.ts';
import { lunchCodesShape } from '../book-math-lunch-tray-source.ts';
import { patternTilesShape } from '../book-math-pattern-bench-source.ts';
import { windowNumbersShape } from '../book-math-hundred-window-source.ts';
import { rulerFootShape } from '../book-math-area-ruler-source.ts';
import { latticePathShape } from '../book-math-lattice-area-source.ts';
import { paintedAreaShape } from '../book-math-area-paint-source.ts';
import { tileDraftShape } from '../book-math-tile-studio-source.ts';
import { trialMarksShape } from '../book-math-sample-log-source.ts';
import { chanceFillShape } from '../book-math-chance-paint-source.ts';
import { rollPaperShape } from '../book-math-dice-trial-source.ts';
import { treeRowShape } from '../book-math-planting-source.ts';
import { bladeInkShape } from '../book-math-blade-turn-source.ts';

export const legacyBlank = z.discriminatedUnion('kind', [
  z.strictObject({ ...field, ...outlineShape }),
  z.strictObject({ ...field, ...mosaicShape }),
  z.strictObject({ ...field, ...paintShape }),
  z.strictObject({ ...field, ...dividersShape }),
  z.strictObject({ ...field, ...membersShape }),
  z.strictObject({ ...field, ...integersShape }),
  z.strictObject({ ...field, ...shadeShape }),
  z.strictObject({ ...field, ...traceShape }),
  z.strictObject({ ...field, ...rayShape }),
  z.strictObject({ ...field, ...barHeightsShape }),
  z.strictObject({ ...field, ...commandsShape }),
  z.strictObject({ ...field, ...dealShape }),
  z.strictObject({ ...field, ...bladeInkShape }),
  z.strictObject({ ...field, ...treeRowShape }),
  z.strictObject({ ...field, ...rollPaperShape }),
  z.strictObject({ ...field, ...chanceFillShape }),
  z.strictObject({ ...field, ...trialMarksShape }),
  z.strictObject({ ...field, ...tileDraftShape }),
  z.strictObject({ ...field, ...paintedAreaShape }),
  z.strictObject({ ...field, ...latticePathShape }),
  z.strictObject({ ...field, ...rulerFootShape }),
  z.strictObject({ ...field, ...windowNumbersShape }),
  z.strictObject({ ...field, ...patternTilesShape }),
  z.strictObject({ ...field, ...lunchCodesShape }),
  z.strictObject({ ...field, ...pourMovesShape }),
  z.strictObject({ ...field, ...shiftPathShape }),
  z.strictObject({ ...field, ...latticeTraceShape }),
  z.strictObject({ ...field, ...axisMarksShape }),
  z.strictObject({ ...field, ...columnSeatShape }),
  z.strictObject({ ...field, ...diagonalsShape }),
  z.strictObject({ ...field, ...altitudeShape }),
  z.strictObject({ ...field, ...rankCardsShape }),
  z.strictObject({ ...field, ...decimalFillShape }),
  z.strictObject({ ...field, ...scalePointsShape }),
  z.strictObject({ ...field, kind:z.literal('letterKeys'), letters:z.string().regex(/^[a-zA-Z]{0,8}$/).refine(s=>new Set(s).size===s.length),
    mode:z.enum(['等值','简写','原样']) }),
  z.strictObject({ ...field, kind:z.literal('decimalKeys'), mode:z.enum(['等值','原样','读法','循环']) }),
  z.strictObject({ ...field, ...factorCutShape }),
  z.strictObject({ ...field, ...cubeMarksShape }),
  z.strictObject({ ...field, ...formulaKeysShape }),
  z.strictObject({ ...field, ...sumGroupsShape }),
  z.strictObject({ ...field, ...legPairsShape }),
  z.strictObject({ ...field, ...paperArcShape }),
  z.strictObject({ ...field, ...zooTripShape }),
  z.strictObject({ ...field, ...ownNumberShape }),
  z.strictObject({ ...field, ...landmarksShape }),
  z.strictObject({ ...field, ...assemblyShape }),
  z.strictObject({ ...field, ...sliceLinesShape }),
  z.strictObject({ ...field, ...shapeLoopsShape }),
  z.strictObject({ ...field, ...edgeGroupsShape }),
  z.strictObject({ ...field, ...setLineShape }),
  z.strictObject({ ...field, ...pairPlotShape }),
  z.strictObject({ ...field, ...termsShape }),
  z.strictObject({ ...field, ...basketsShape }),
  z.strictObject({ ...field, ...cardMaximumShape }),
  z.strictObject({ ...field, ...placeKeysShape }),
  z.strictObject({ ...field, ...angleShape }),
  z.strictObject({ ...field, kind: z.literal('cut') }),
  z.strictObject({ ...field, ...fleetShape }),
  z.strictObject({ ...field, ...tripShape }),
  z.strictObject({ ...field, ...bricksShape }),
  z.strictObject({ ...field, ...tagsShape }),
  z.strictObject({ ...field, ...strideShape }),
  z.strictObject({ ...field, ...linksShape }),
  z.strictObject({ ...field, kind: z.literal('longDigits') }),
  z.strictObject({ ...field, ...serialShape }),
  z.strictObject({ kind:z.literal('faces'), label:field.label }),
  z.strictObject({ ...field, kind: z.literal('segment'), limit: rulerLimit }),
  z.strictObject({ ...field, kind: z.enum(['digits', 'expression', 'text', 'fraction']) }),
  mathChoiceField,
]);

// 这些操作只在附卷上收笔，对应的图形参数来自同一小问。书上也能写的格在下方另核。
const drawing = '请在对应的作图题中独立操作';
const separate = '请在这题的教具上独立操作';
const offPage: Partial<Record<MathBlank['kind'], [MathTool['kind'], string]>> = {
  outline: ['polygon', '画多边形请用独立点阵或方格'],
  mosaicTiles: ['mosaic', '拼板请用独立方格'],
  paint: ['border', '描边涂面须保留单独的画纸'],
  dividers: ['partition', '分块的线请画在独立刻度图上'],
  members: ['venn', '姓名须在独立的两圈图上摆放'],
  strides: ['transfer', '移取长度请用独立的作图格'],
  fleet: ['rental', '租船方案请用独立的记录格'],
  trip: ['meeting', '两人的位置请用独立的路程图'],
  bricks: ['wall', '选分数砖请用独立的分数墙'],
  cut: ['snip', '剪纸请用独立的纸片'],
  tags: ['corners', '标角请用图形作答'],
  cardMaximum: ['productCards', '组数比积请用独立的五张数字卡'],
  baskets: ['basket', '不同买法要在清单中记录和选择'],
  pairPlot: ['linePair', drawing],
  setLine: ['setSquare', drawing],
  edgeGroups: ['edgeSort', drawing],
  shapeLoops: ['shapeHunt', drawing],
  sliceLines: ['paperSlice', drawing],
  assembly: ['tileAssembly', drawing],
  landmarks: ['treasurePlan', drawing],
  ownNumber: ['numberWorkshop', drawing],
  zooTrip: ['zooMap', drawing],
  paperArc: ['paperAngle', drawing],
  legPairs: ['cage', drawing],
  sumGroups: ['sumGrid', separate],
  cubeMarks: ['cubeViews', separate],
  factorCut: ['splitProduct', separate],
  scalePoints: ['decimalTrack', separate],
  decimalFill: ['decimalPaint', separate],
  altitude: ['triangleHeight', separate],
  diagonals: ['polygonFan', separate],
  columnSeat: ['decimalColumn', separate],
  axisMarks: ['symmetryAxes', separate],
  latticeTrace: ['gridMotion', separate],
  shiftPath: ['shiftBoard', separate],
  pourMoves: ['meanPile', separate],
  lunchCodes: ['lunchTray', separate],
  patternTiles: ['patternBench', separate],
  windowNumbers: ['hundredWindow', separate],
  rulerFoot: ['areaRuler', separate],
  latticePath: ['latticeArea', separate],
  paintedArea: ['areaPaint', separate],
  tileDraft: ['tileStudio', separate],
  chanceFill: ['chancePaint', separate],
  rollPaper: ['diceTrial', separate],
  treeRow: ['planting', separate],
  bladeInk: ['bladeTurn', separate],
  deal: ['digitGame', '摸卡组数按轮次记录，在两组数之间选符号'],
  commands: ['courier', '编排指令要用独立的路线图'],
  barHeights: ['barChart', '画直条请用独立的条形统计图'],
  ray: ['protractor', '画指定度数的角请用独立量角器'],
  angles: ['angle', '作角请使用独立点子图'],
  trace: ['straight', '点图画线请用独立答格'],
  faces: ['fold', '标面请使用独立展开图'],
  serial: ['code', '按位编号需要独立的编码格'],
};

/** 特殊格除了值域还有书上位置、联判和专用图形约束。普通格由整题统一核对。 */
export function legacyBlankProblem({ tool, coupled }: MathPart, b: MathBlank, values: string[], printed: boolean) {
  const required = offPage[b.kind];
  if (required) return tool.kind !== required[0] || printed ? required[1] : undefined;
  if (b.kind === 'links') {
    const issue = linkProblem(b, values);
    if (issue || printed || coupled) return issue ?? '连线请单独放在作答区';
  }
  if (b.kind === 'integers' && (tool.kind !== 'integerRings' || !printed)) return '选整数要绑定对应的原圈';
  if (b.kind === 'placeKeys' && b.entry === '自选' && printed) return '自选大数请单独留格';
  if (b.kind === 'placeKeys' && tool.kind !== 'placeValue') return '组读数或按位拨珠请用数位表';
  if (b.kind === 'terms' && (tool.kind !== 'quantity' || coupled)) return '拼数量关系请用相应的数量图';
  if (b.kind === 'formulaKeys' && (tool.kind !== 'makeFormula' || coupled || printed && !!tool.target)) return separate;
  if (b.kind === 'rankCards' && (tool.kind !== 'metricRank' && tool.kind !== 'runningScores' || printed)) return separate;
  if (b.kind === 'trialMarks' && (tool.kind !== 'sampleLog' || printed !== (b.column === '记号'))) return separate;
  if (b.kind === 'longDigits' && values.some(v => !/^(?:0|[1-9]\d{0,17})$/.test(v))) return '长数格只接收十八位以内的非负整数';
  if (b.kind === 'segment' && ((tool.kind !== 'ruler' && tool.kind !== 'perimeter') || printed)) return '画线需要独立的图尺';
  if (b.kind === 'shade') {
    const issue = shadeProblem(b, values);
    if (issue || printed) return issue ?? '涂色请放在独立作答区';
  }
}
