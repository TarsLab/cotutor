/**
 * 数学兼容题面的结构和验算。旧册和仍用原有专用答格的新册都要核对题意。
 * 先按题面分派一次，每个验算器只拿本问的答案列。与前问有关的图表和操作还要核对上下文。
 */
import { z } from 'zod';
import { COLUMN_LIMIT } from '../book-answer.ts';
import { calculatorLayout, calculatorModes, fractionStacks, networkLayout, numberLayout } from '../book-math-answer-layouts.ts';
import { noteLayout } from '../book-math-notes.ts';
import { colorLayout } from '../book-math-color.ts';
import { measureLayout } from '../book-math-measure.ts';
import { markLayout } from '../book-math-marks.ts';
import { fieldLayout, layoutTrial } from '../book-math-layout.ts';
import { pairedTurn, selectLayout } from '../book-math-select.ts';
import { actionLayout } from '../book-math-actions.ts';
import { previewLayout } from '../book-math-preview.ts';
import { tableLayout, tableTrial } from '../book-math-table.ts';
import { shapeLayout } from '../book-math-shapes.ts';
import { drawingLayout } from '../book-math-drawing.ts';
import { columnLayout } from '../book-math-columns.ts';
import type { MathPart } from '../book-math-part.ts';
import { instrumentPart, matchesLinksBlank, mathLine as text } from '../book-math-instrument-source.ts';
import { legacyBlank } from './blank-source.ts';
import { fractionProblem, fractionTool } from '../book-math-fraction-source.ts';
import { diagramRoutes, shortestRoutes, networkSteps } from '../book-math-network.ts';
import { networkDemo } from '../book-math-network-source.ts';
import { rentalTool, rentalProblem } from '../book-math-rental-source.ts';
import { meetingTool, meetingProblem } from '../book-math-meeting-source.ts';
import { wallTool, wallProblem } from '../book-math-wall-source.ts';
import { tangramTool, tangramProblem } from '../book-math-tangram-source.ts';
import { snipTool, snipProblem } from '../book-math-snip-source.ts';
import { cornersTool, cornersProblem } from '../book-math-corners-source.ts';
import { angleTool, angleProblem } from '../book-math-angle-source.ts';
import { compassTool, transferTool, compassProblem } from '../book-math-compass-source.ts';
import { straightTool, straightProblem } from '../book-math-straight-source.ts';
import { observeTool, observeProblem } from '../book-math-observe-source.ts';
import { foldTool, foldProblem } from '../book-math-fold-source.ts';
import { codeTool, codeProblem } from '../book-math-code-source.ts';
import { boatTool, dialTool, weighProblem } from '../book-math-weigh-source.ts';
import { rulerProblem, rulerTool } from '../book-math-ruler-source.ts';
import { mirrorTool, mirrorProblem } from '../book-math-mirror-source.ts';
import { motionTool, overlayTool, overlayProblem } from '../book-math-motion-source.ts';
import { paperCutTool, cutoutProblem } from '../book-math-paper-cut-source.ts';
import { turnTool, turnProblem } from '../book-math-turn-series-source.ts';
import { polygonTool, polygonProblem } from '../book-math-polygon-source.ts';
import { mosaicTool, mosaicProblem } from '../book-math-mosaic-source.ts';
import { craftTool, craftProblem } from '../book-math-paper-craft-source.ts';
import { borderTool, borderProblem } from '../book-math-border-source.ts';
import { perimeterTool, perimeterProblem } from '../book-math-perimeter-source.ts';
import { rectangleTool, rectangleProblem } from '../book-math-rectangle-source.ts';
import { stepShapeTool, stepShapeProblem } from '../book-math-step-shape-source.ts';
import { joinShapesTool, joinShapesProblem } from '../book-math-join-source.ts';
import { areaGridTool, areaGridProblem } from '../book-math-area-grid-source.ts';
import { unitGridTool, unitGridProblem } from '../book-math-unit-grid-source.ts';
import { tallyTool, tallyProblem } from '../book-math-tally-source.ts';
import { statTableTool, statTableProblem } from '../book-math-stat-table-source.ts';
import { frequencyTool, frequencyProblem } from '../book-math-frequency-source.ts';
import { dateSpanTool, dateSpanProblem } from '../book-math-date-span-source.ts';
import { almanacTool, almanacProblem } from '../book-math-almanac-source.ts';
import { dayClockTool, dayClockProblem } from '../book-math-day-clock-source.ts';
import { solarTermsTool, solarTermsProblem } from '../book-math-solar-terms-source.ts';
import { decimalNameTool, decimalNameProblem } from '../book-math-decimal-name-source.ts';
import { decimalUnitsTool, decimalUnitsProblem } from '../book-math-decimal-units-source.ts';
import { decimalLineTool, decimalLineProblem } from '../book-math-decimal-line-source.ts';
import { decimalOrderTool, decimalOrderProblem } from '../book-math-decimal-order-source.ts';
import { overlapTool, overlapProblem } from '../book-math-overlap-source.ts';
import { decimalCardsTool, decimalCardsProblem } from '../book-math-decimal-cards-source.ts';
import { studyMapTool, studyMapProblem } from '../book-math-study-map-source.ts';
import { partitionTool, partitionProblem } from '../book-math-partition-source.ts';
import { gardenTool, gardenProblem } from '../book-math-garden-source.ts';
import { awardsTool, awardsProblem } from '../book-math-awards-source.ts';
import { vennTool, vennProblem } from '../book-math-venn-source.ts';
import { integerRingsTool, integerRingsProblem } from '../book-math-integer-rings-source.ts';
import { placeSumTool, sumProblem } from '../book-math-place-sum-source.ts';
import { puzzleProblem, puzzleTool } from '../book-math-division-puzzle-source.ts';
import { estimateTool, quotientProblem, shareUnitsTool } from '../book-math-quotient-source.ts';
import { divisionProblem, divisionTool } from '../book-math-division-source.ts';
import { longProductTool, longProductProblem } from '../book-math-long-product-source.ts';
import { protractorTool, protractorProblem } from '../book-math-protractor-source.ts';
import { placeValueTool, placeValueProblem } from '../book-math-place-value-source.ts';
import { drawnSource, sameChart } from '../book-math-bar-chart.ts';
import { barChartTool, barChartProblem } from '../book-math-bar-chart-source.ts';
import { courierTool, courierProblem } from '../book-math-courier-source.ts';
import { digitGameTool, digitGameProblem } from '../book-math-digit-game-source.ts';
import { integerLineTool, integerLineProblem } from '../book-math-integer-line-source.ts';
import { batchScaleTool, batchScaleProblem } from '../book-math-batch-scale-source.ts';
import { productPuzzleTool, productPuzzleProblem } from '../book-math-product-puzzle-source.ts';
import { latticeTool, latticeProblem } from '../book-math-lattice-source.ts';
import { productPatternTool, productPatternProblem } from '../book-math-product-pattern-source.ts';
import { productCardsTool, productCardsProblem } from '../book-math-product-cards-source.ts';
import { boundProductTool, boundProductProblem } from '../book-math-bound-product-source.ts';
import { basketTool, basketProblem } from '../book-math-basket-source.ts';
import { quantityTool, quantityProblem } from '../book-math-quantity-source.ts';
import { paceTool, paceProblem } from '../book-math-pace-source.ts';
import { linePairTool, linePairProblem } from '../book-math-line-pair-source.ts';
import { setSquareTool, setSquareProblem } from '../book-math-set-square-source.ts';
import { edgeSortTool, edgeSortProblem } from '../book-math-edge-sort-source.ts';
import { creaseTool, creaseProblem } from '../book-math-crease-source.ts';
import { quadTool, quadProblem } from '../book-math-quad-source.ts';
import { shapeHuntTool, shapeHuntProblem } from '../book-math-shape-hunt-source.ts';
import { paperSliceTool, paperSliceProblem } from '../book-math-paper-slice-source.ts';
import { quadChangeTool, quadChangeProblem } from '../book-math-quad-change-source.ts';
import { tileAssemblyTool, tileAssemblyProblem } from '../book-math-tile-assembly-source.ts';
import { paperBandTool, paperBandProblem } from '../book-math-paper-band-source.ts';
import { headingDialTool, headingDialProblem } from '../book-math-heading-dial-source.ts';
import { campusMapTool, campusMapProblem } from '../book-math-campus-map-source.ts';
import { treasurePlanTool, treasurePlanProblem } from '../book-math-treasure-plan-source.ts';
import { topicTreeTool, topicTreeProblem } from '../book-math-topic-tree-source.ts';
import { numberWorkshopTool, numberWorkshopProblem } from '../book-math-number-workshop-source.ts';
import { zooMapTool, zooMapProblem } from '../book-math-zoo-map-source.ts';
import { paperAngleTool, paperAngleProblem } from '../book-math-paper-angle-source.ts';
import { tunnelTool, tunnelProblem } from '../book-math-tunnel-source.ts';
import { cageTool, cageProblem } from '../book-math-cage-source.ts';
import { cageTableTool, cageTableProblem } from '../book-math-cage-source.ts';
import { areaStripTool, areaStripProblem } from '../book-math-area-strip-source.ts';
import { sumGridTool, sumGridProblem } from '../book-math-sum-grid-source.ts';
import { makeFormulaTool, makeFormulaProblem } from '../book-math-make-formula-source.ts';
import { cubeViewsTool, cubeViewsProblem } from '../book-math-cube-views-source.ts';
import { operationLawTool, operationLawProblem } from '../book-math-operation-law-source.ts';
import { regroupTool, regroupProblem } from '../book-math-regroup-source.ts';
import { pairSeriesTool, pairSeriesProblem } from '../book-math-pair-series-source.ts';
import { splitProductTool, splitProductProblem } from '../book-math-split-product-source.ts';
import { unitPartsTool, unitPartsProblem } from '../book-math-unit-parts-source.ts';
import { decimalPlaceTool, decimalPlaceProblem } from '../book-math-decimal-place-source.ts';
import { decimalTrackTool, decimalTrackProblem } from '../book-math-decimal-track-source.ts';
import { decimalPaintTool, decimalPaintProblem } from '../book-math-decimal-paint-source.ts';
import { decimalProofTool, decimalProofProblem } from '../book-math-decimal-proof-source.ts';
import { decimalRewriteTool, decimalRewriteProblem } from '../book-math-decimal-rewrite-source.ts';
import { decimalCompareTool, decimalCompareProblem } from '../book-math-decimal-compare-source.ts';
import { metricRankTool, metricRankProblem } from '../book-math-metric-rank-source.ts';
import { decimalShiftTool, decimalShiftProblem } from '../book-math-decimal-shift-source.ts';
import { metricChangeTool, metricChangeProblem } from '../book-math-metric-change-source.ts';
import { bookPriceTool, bookPriceProblem } from '../book-math-book-price-source.ts';
import { decimalApproxTool, decimalApproxProblem } from '../book-math-decimal-approx-source.ts';
import { triangleHeightTool, triangleHeightProblem } from '../book-math-triangle-height-source.ts';
import { triangleSortTool, triangleSortProblem } from '../book-math-triangle-sort-source.ts';
import { stickTriangleTool, stickTriangleProblem } from '../book-math-stick-triangle-source.ts';
import { braceFrameTool, braceFrameProblem } from '../book-math-brace-frame-source.ts';
import { polygonFanTool, polygonFanProblem } from '../book-math-polygon-fan-source.ts';
import { joinCornersTool, joinCornersProblem } from '../book-math-join-corners-source.ts';
import { triangleAnglesTool, triangleAnglesProblem } from '../book-math-triangle-angles-source.ts';
import { countTrianglesTool, countTrianglesProblem } from '../book-math-count-triangles-source.ts';
import { decimalColumnTool, decimalColumnProblem } from '../book-math-decimal-column-source.ts';
import { decimalMixTool, decimalMixProblem } from '../book-math-decimal-mix-source.ts';
import { runningScoresTool, runningScoresProblem } from '../book-math-running-scores-source.ts';
import { shoppingSlipTool, shoppingSlipProblem } from '../book-math-shopping-slip-source.ts';
import { rideRoutesTool, rideRoutesProblem } from '../book-math-ride-routes-source.ts';
import { fallIntervalsTool, fallIntervalsProblem } from '../book-math-fall-intervals-source.ts';
import { symmetryAxesTool, symmetryAxesProblem } from '../book-math-symmetry-axes-source.ts';
import { gridMotionTool, gridMotionProblem } from '../book-math-grid-motion-source.ts';
import { axisDistanceTool, axisDistanceProblem } from '../book-math-axis-distance-source.ts';
import { foldStripTool, foldStripProblem } from '../book-math-fold-strip-source.ts';
import { shiftBoardTool, shiftBoardProblem } from '../book-math-shift-board-source.ts';
import { movePieceTool, movePieceProblem } from '../book-math-move-piece-source.ts';
import { meanPileTool, meanPileProblem } from '../book-math-mean-pile-source.ts';
import { localWeekTool, localWeekProblem } from '../book-math-local-week-source.ts';
import { stackedBarsTool, stackedBarsProblem } from '../book-math-stacked-bars-source.ts';
import { lunchTrayTool, lunchTrayProblem } from '../book-math-lunch-tray-source.ts';
import { lunchPollTool, lunchPollProblem } from '../book-math-lunch-poll-source.ts';
import { twoKindsTool, twoKindsProblem } from '../book-math-two-kinds-source.ts';
import { triangleCasesTool, triangleCasesProblem } from '../book-math-triangle-cases-source.ts';
import { doubleCheckTool, doubleCheckProblem } from '../book-math-double-check-source.ts';
import { rectangleCountTool, rectangleCountProblem } from '../book-math-rectangle-count-source.ts';
import { cashBookTool, cashBookProblem } from '../book-math-cash-book-source.ts';
import { decimalPuzzleTool, decimalPuzzleProblem } from '../book-math-decimal-puzzle-source.ts';
import { decimalProductTool, decimalProductProblem } from '../book-math-decimal-product-source.ts';
import { surveyProductTool, surveyProductProblem } from '../book-math-survey-product-source.ts';
import { rateStripTool, rateStripProblem } from '../book-math-rate-strip-source.ts';
import { tierCostTool, tierCostProblem } from '../book-math-tier-cost-source.ts';
import { decimalDivideTool, decimalDivideProblem } from '../book-math-decimal-divide-source.ts';
import { cycleStripTool, cycleStripProblem } from '../book-math-cycle-strip-source.ts';
import { wholePortionsTool, wholePortionsProblem } from '../book-math-whole-portions-source.ts';
import { exchangeSheetTool, exchangeSheetProblem } from '../book-math-exchange-sheet-source.ts';
import { comparePointsTool, comparePointsProblem } from '../book-math-compare-points-source.ts';
import { spinDialTool, spinDialProblem } from '../book-math-spin-dial-source.ts';
import { cardMoverTool, cardMoverProblem } from '../book-math-card-mover-source.ts';
import { patternBenchTool, patternBenchProblem } from '../book-math-pattern-bench-source.ts';
import { tryValuesTool, tryValuesProblem } from '../book-math-try-values-source.ts';
import { equalPanTool, equalPanProblem } from '../book-math-equal-pan-source.ts';
import { areaLettersTool, areaLettersProblem } from '../book-math-area-letters-source.ts';
import { growthRowsTool, growthRowsProblem } from '../book-math-growth-rows-source.ts';
import { pairGraphTool, pairGraphProblem } from '../book-math-pair-graph-source.ts';
import { hundredWindowTool, hundredWindowProblem } from '../book-math-hundred-window-source.ts';
import { areaTransformTool, areaTransformProblem } from '../book-math-area-transform-source.ts';
import { areaRulerTool, areaRulerProblem } from '../book-math-area-ruler-source.ts';
import { areaNumbersTool, areaNumbersProblem } from '../book-math-area-numbers-source.ts';
import { areaUnitsTool, areaUnitsProblem } from '../book-math-area-units-source.ts';
import { baseHeightsTool, baseHeightsProblem } from '../book-math-base-heights-source.ts';
import { measureTrapTool, measureTrapProblem } from '../book-math-measure-trap-source.ts';
import { latticeAreaTool, latticeAreaProblem } from '../book-math-lattice-area-source.ts';
import { areaPartsTool, areaPartsProblem } from '../book-math-area-parts-source.ts';
import { areaPaintTool, areaPaintProblem } from '../book-math-area-paint-source.ts';
import { stackRowsTool, stackRowsProblem } from '../book-math-stack-rows-source.ts';
import { tileProbeTool, tileProbeProblem } from '../book-math-tile-probe-source.ts';
import { tileStudioTool, tileStudioProblem } from '../book-math-tile-studio-source.ts';
import { chanceDrawTool, chanceDrawProblem } from '../book-math-chance-draw-source.ts';
import { sampleLogTool, sampleLogProblem } from '../book-math-sample-log-source.ts';
import { chancePaintTool, chancePaintProblem } from '../book-math-chance-paint-source.ts';
import { chanceTableTool, chanceTableProblem } from '../book-math-chance-table-source.ts';
import { diceTrialTool, diceTrialProblem } from '../book-math-dice-trial-source.ts';
import { plantingTool, plantingProblem } from '../book-math-planting-source.ts';
import { bladeTurnTool, bladeTurnProblem } from '../book-math-blade-turn-source.ts';
import { paperAreaTool, paperAreaProblem } from '../book-math-paper-area-source.ts';
import { productLineTool, productLineProblem } from '../book-math-product-line-source.ts';
import { legSquaresTool, legSquaresProblem } from '../book-math-leg-squares-source.ts';
import { productProblem, productTool } from '../book-math-product-source.ts';
import { TeachingToolRefSchema } from '../book-teaching-tool.ts';
import { independentSteps, mathText, reduceExpression } from '../book-math-order.ts';

const block = z.strictObject({ label: text(12), width: z.int().min(50).max(1000), dashed: z.literal(true).optional() });
const tool = z.discriminatedUnion('kind', [
  mirrorTool, motionTool, overlayTool, paperCutTool, turnTool, polygonTool, mosaicTool, craftTool,
  borderTool, perimeterTool, rectangleTool, stepShapeTool, joinShapesTool, areaGridTool, unitGridTool,
  tallyTool, statTableTool, frequencyTool, dateSpanTool, almanacTool, dayClockTool, solarTermsTool,
  decimalNameTool, decimalUnitsTool, decimalLineTool, decimalOrderTool, overlapTool, decimalCardsTool,
  studyMapTool, partitionTool, gardenTool, awardsTool, vennTool, integerRingsTool, placeSumTool,
  puzzleTool, shareUnitsTool, estimateTool, divisionTool, longProductTool, protractorTool,
  placeValueTool, barChartTool, courierTool, digitGameTool, integerLineTool, batchScaleTool,
  productPuzzleTool, latticeTool, productPatternTool, productCardsTool, boundProductTool, basketTool,
  quantityTool, paceTool, linePairTool, setSquareTool, edgeSortTool, creaseTool, quadTool, shapeHuntTool,
  paperSliceTool, quadChangeTool, tileAssemblyTool, paperBandTool, headingDialTool, campusMapTool,
  treasurePlanTool, topicTreeTool, numberWorkshopTool, zooMapTool, paperAngleTool, tunnelTool, cageTool,
  cageTableTool, areaStripTool, sumGridTool, makeFormulaTool, cubeViewsTool, operationLawTool,
  regroupTool, pairSeriesTool, splitProductTool, unitPartsTool, decimalPlaceTool, decimalTrackTool,
  decimalPaintTool, decimalProofTool, decimalRewriteTool, decimalCompareTool, metricRankTool,
  decimalShiftTool, metricChangeTool, bookPriceTool, decimalApproxTool, triangleHeightTool,
  triangleSortTool, stickTriangleTool, braceFrameTool, polygonFanTool, joinCornersTool,
  triangleAnglesTool, countTrianglesTool, decimalColumnTool, decimalMixTool, runningScoresTool,
  shoppingSlipTool, rideRoutesTool, fallIntervalsTool, symmetryAxesTool, gridMotionTool,
  axisDistanceTool, foldStripTool, shiftBoardTool, movePieceTool, meanPileTool, localWeekTool,
  stackedBarsTool, lunchTrayTool, lunchPollTool, twoKindsTool, triangleCasesTool, doubleCheckTool,
  rectangleCountTool, cashBookTool, decimalPuzzleTool, decimalProductTool, surveyProductTool,
  rateStripTool, tierCostTool, decimalDivideTool, cycleStripTool, wholePortionsTool, exchangeSheetTool,
  comparePointsTool, spinDialTool, cardMoverTool, patternBenchTool, tryValuesTool, equalPanTool,
  areaLettersTool, growthRowsTool, pairGraphTool, hundredWindowTool, areaTransformTool, areaRulerTool,
  areaNumbersTool, areaUnitsTool, baseHeightsTool, measureTrapTool, latticeAreaTool, areaPartsTool,
  areaPaintTool, stackRowsTool, tileProbeTool, tileStudioTool, chanceDrawTool, sampleLogTool,
  chancePaintTool, chanceTableTool, diceTrialTool, plantingTool, bladeTurnTool, paperAreaTool,
  productLineTool, legSquaresTool, productTool, fractionTool, rulerTool, boatTool, dialTool, codeTool,
  foldTool,
  observeTool, straightTool, compassTool, transferTool, angleTool, cornersTool, snipTool, tangramTool,
  wallTool, meetingTool, rentalTool,
  z.strictObject({ kind:z.literal('network') }),
  z.strictObject({ kind: z.literal('order'), expression: text(46).refine(v => mathText(v) === v && !!reduceExpression(v)) }),
  z.strictObject({ kind: z.literal('tiles'), items: z.array(text(14)).min(2).max(4) }),
  z.strictObject({ kind: z.literal('bars'), rows: z.array(z.strictObject({
    name: text(6), blocks: z.array(block).min(1).max(10).refine(bs => {
      const width = bs.reduce((sum, b) => sum + b.width, 0);
      return width >= 180 && width <= 1000;
    }),
  })).min(1).max(3) }),
]);
// 先确定题面类型，答卷校验再据此检查布局，避免让题面类型依赖小问自身的校验。
export type LegacyTool = z.infer<typeof tool>;
// 逐位书写时一问最多容纳两行各五位的部分积、六位合计、对齐选项和横式得数。
export const mathGroupLimit = COLUMN_LIMIT;
const { coupled, prompt, crop, lines, answer } = instrumentPart.shape;
export const legacyPart = z.strictObject({
  coupled, calculator: z.enum(calculatorModes).optional(),
  prompt, crop, answer, form: z.array(text(35)).min(1).max(5).optional(), tool, lines,
  blanks: z.array(legacyBlank).max(mathGroupLimit),
  // 原有题面可以更换随书画面，仍要保留原笔编码和判题规则。
  instrument: TeachingToolRefSchema.extend({ api: z.literal(2) }).optional(),
}).refine(({ tool, blanks }) => blanks.length <= 9 ||
  tool.kind === 'chanceTable' || tool.kind === 'numberWorkshop' && tool.mode === '举数' ||
  tool.kind === 'divisionPuzzle' || tool.kind === 'productPuzzle' || tool.kind === 'lattice' ||
  tool.kind === 'longDivision' && tool.paper === 'digits' ||
  tool.kind === 'longProduct' && (tool.paper === 'align' || tool.paper === 'digits'),
  '超过九格请用逐位竖式、格子乘法、整行数位表或可能性记录表')
  // 保留旧题图和独立试做，连线由宿主单独记录。旧问的判法和原格仍须通过原题校验。
  .refine(({ answer, tool, instrument, form, calculator, coupled, blanks }) => {
    if (!answer) return true;
    if (!instrument || form) return false;
    const [view, extra] = answer.views;
    // 附加排版复用主视图的原格，不允许漏掉一条分数线或把两个不同的分数拼起来。
    const pairs = view.kind === 'pairs' ? view : extra?.kind === 'pairs' ? extra : undefined;
    if (pairs) {
      if (tool.kind !== 'fraction') return false;
      const expected = fractionStacks(tool.asks, pairs.bind);
      if (expected.length !== pairs.stacks.length ||
          expected.some(([a, b], i) => a !== pairs.stacks[i][0] || b !== pairs.stacks[i][1])) return false;
    }
    if (extra?.kind === 'calculator' && extra.mode !== calculator) return false;
    if (view.kind === 'network' || view.kind === 'numbers' || view.kind === 'pairs' || view.kind === 'calculator') {
      if (coupled || instrument.modes.length !== 1 && !(view.kind === 'network' && tool.kind === 'tangram')) return false;
      if (view.kind === 'calculator') {
        if (calculator !== view.mode || calculatorLayout(tool, blanks, calculator) !== view.layout) return false;
      } else if (calculator || view.kind === 'network' && networkLayout(tool, blanks) !== view.layout ||
          view.kind === 'numbers' && numberLayout(tool, blanks) !== view.layout) return false;
      const codec = view.kind === 'network' ? 'links@2' : view.kind + '@1';
      return blanks.length === answer.slots.length && answer.slots.every((s, i) =>
        'entry' in s && s.codec === codec && s.label === blanks[i].label && s.entry === blanks[i].kind);
    }
    if (view.kind === 'drawing') {
      const paired = tool.kind === 'cubeViews' && tool.mode === '出题';
      return !calculator && !!coupled === paired && instrument.modes.length === 1 && drawingLayout(tool) === view.layout &&
        blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
          slot.codec === 'drawing@1' && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'notes' || view.kind === 'color' || view.kind === 'measure') {
      if (calculator || coupled || instrument.modes.length !== 1) return false;
      const layout = { notes: noteLayout, color: colorLayout, measure: measureLayout }[view.kind];
      return layout(tool, blanks) === view.layout && blanks.length === answer.slots.length &&
        answer.slots.every((slot, i) => 'entry' in slot && slot.codec === view.kind + '@1' &&
          slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'mark' || view.kind === 'layout') {
      if (calculator || !!coupled !== (tool.kind === 'regroup')) return false;
      const layout = view.kind === 'mark' ? markLayout(tool, blanks) : fieldLayout(tool, blanks);
      if (layout !== view.layout || instrument.modes.length !== 1 && !layoutTrial(tool, blanks)) return false;
      return blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
        (slot.codec === 'mark@1' || slot.codec === 'layout@1') && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'select') {
      if (calculator || instrument.modes.length !== 1 || selectLayout(tool, blanks) !== view.layout) return false;
      if (!!coupled !== (tool.kind === 'spinDial' && pairedTurn(tool.task))) return false;
      if (tool.kind === 'edgeSort' && blanks.length !== (tool.count ? 2 : 1)) return false;
      if (tool.kind === 'campusMap' && blanks.length !== 1 &&
          !(tool.mode === '教室' && blanks.length === 3 || tool.mode === '角落' && blanks.length === 2)) return false;
      return blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
        slot.codec === 'select@1' && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'actions') {
      if (calculator || instrument.modes.length !== 1 || actionLayout(tool, blanks) !== view.layout) return false;
      if (!!coupled !== (tool.kind === 'rideRoutes' && !tool.shortest)) return false;
      return blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
        slot.codec === 'actions@1' && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'preview') {
      if (calculator || instrument.modes.length !== 1 || previewLayout(tool, blanks) !== view.layout) return false;
      if (tool.kind !== 'boundProduct' && !!coupled !== (tool.kind === 'crease')) return false;
      return blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
        slot.codec === 'preview@1' && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'table') {
      return !calculator && (!coupled || tool.kind === 'planting') && tableLayout(tool, blanks) === view.layout &&
        (instrument.modes.length === 1 || tableTrial(tool, blanks)) &&
        blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
          slot.codec === 'table@1' && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (coupled) return false;
    if (view.kind === 'shapes') {
      return !calculator && instrument.modes.length === 1 && shapeLayout(tool, blanks) === view.layout &&
        blanks.length === answer.slots.length && answer.slots.every((slot, i) =>
          slot.codec === 'shapes@1' && slot.entry === blanks[i].kind && slot.label === blanks[i].label);
    }
    if (view.kind === 'columns') {
      // 验算器是答卷上的另一件工具，不绑定结果格，也不能把计算器的结果当原笔。
      if (calculator && (calculator !== '验算' || tool.kind !== 'longProduct')) return false;
      return instrument.modes.length === 1 && columnLayout(tool) === view.layout &&
        blanks.length === answer.slots.length && answer.slots.every((s, i) => {
          const b = blanks[i];
          return s.codec === 'columns@1' && s.label === b.label && s.entry === b.kind && !(b.kind === 'choice' && b.many);
        });
    }
    if (calculator) return false;
    if (answer.views[0].kind !== 'place') return blanks.length === 1 && matchesLinksBlank(answer, blanks[0]);
    return tool.kind === 'placeValue' && instrument.modes.length === 1 && blanks.length === answer.slots.length &&
      answer.slots.every((s, i) => {
        const b = blanks[i];
        return s.codec === 'place@1' && s.label === b.label && s.entry === (b.kind === 'placeKeys' ? b.entry : b.kind);
      });
  }, '通用作答必须与随书小问的原格一致')
  .refine(p => p.blanks.length > 0 || !p.instrument?.modes.some(mode => mode === 'paper'), '观察问不能申请答卷试做');

export function legacyProblem(parts: MathPart[], i: number, demo: string[], keys: string[][], speech: string) {
  const { tool, blanks, crop, coupled, form } = parts[i];
  if (form && (tool.kind !== 'order' || blanks.some(b => b.kind === 'choice' || b.kind === 'faces' || b.suffix) ||
      form.some(row => !/^=[0-9+−×÷()（）\[\]□]*□[0-9+−×÷()（）\[\]□]*$/.test(row)) ||
      form.join('').split('□').length - 1 !== blanks.length))
    return '脱式预印部分与格数不符';
  switch (tool.kind) {
    case 'network': {
      const graph = blanks[0];
      if (graph?.kind !== 'links' || graph.rule === 'match' || demo[0] !== networkDemo(graph)) return '连线示范与题图不符';
      const total = graph.map ? diagramRoutes(graph).length : graph.rule === 'path' ? shortestRoutes(graph)[0].metres : networkSteps(graph).flat().length;
      if (blanks.length > 2 || blanks[1] && (blanks[1].kind !== 'digits' ||
          keys[1][0] !== String(total) || keys[1].length !== 1)) return '路程或连线条数与题图不符';
      return;
    }
    case 'compass':
    case 'transfer': return compassProblem(tool, blanks, demo, keys);
    case 'rental': return rentalProblem(tool, blanks, demo, keys);
    case 'meeting': return meetingProblem(tool, blanks, demo, keys);
    case 'wall': return wallProblem(tool, blanks, demo, keys);
    case 'tangram': return tangramProblem(tool, blanks, demo, keys);
    case 'snip': return snipProblem(tool, blanks, demo, keys);
    case 'corners': return cornersProblem(tool, blanks, demo, keys);
    case 'angle': return angleProblem(tool, blanks, demo, keys);
    case 'straight': return straightProblem(tool, blanks, demo, keys);
    case 'observe': return observeProblem(tool, blanks, demo, keys);
    case 'fold': return foldProblem(tool, blanks, demo, keys);
    case 'code': return codeProblem(tool, blanks, demo, keys);
    case 'dial':
    case 'boat': return weighProblem(tool, blanks, demo, keys);
    case 'ruler': return rulerProblem(tool, blanks, demo, keys);
    case 'fraction': return fractionProblem(tool, blanks, demo, keys);
    case 'shareUnits':
    case 'estimateDivision': return quotientProblem(tool, blanks, demo, keys);
    case 'mirror': return mirrorProblem(tool, blanks, keys);
    case 'overlay': return overlayProblem(tool, blanks, keys);
    case 'paperCut': return cutoutProblem(tool, blanks, keys);
    case 'turnSeries': return turnProblem(tool, blanks, keys);
    case 'polygon': return polygonProblem(tool, blanks, keys);
    case 'mosaic': return mosaicProblem(tool, blanks, keys);
    case 'paperCraft': return craftProblem(tool, blanks, keys);
    case 'border': return borderProblem(tool, blanks, keys);
    case 'perimeter': return perimeterProblem(tool, blanks, keys);
    case 'rectangle': return rectangleProblem(tool, blanks, keys);
    case 'stepShape': return stepShapeProblem(tool, blanks, keys);
    case 'joinShapes': return joinShapesProblem(tool, blanks, keys);
    case 'areaGrid': return areaGridProblem(tool, blanks, keys);
    case 'unitGrid': return unitGridProblem(tool, blanks, keys);
    case 'tally': return tallyProblem(tool, blanks, keys, coupled);
    case 'statTable':
      if (tool.from !== undefined && !crop) return '合表时答卷要带上题设的原始表格';
      return statTableProblem(tool, blanks, keys);
    case 'frequency': return frequencyProblem(tool, blanks, keys);
    case 'dateSpan': return dateSpanProblem(tool, blanks, keys, coupled);
    case 'almanac': return almanacProblem(tool, blanks, keys);
    case 'dayClock': return dayClockProblem(tool, blanks, keys);
    case 'solarTerms': return solarTermsProblem(tool, blanks, keys);
    case 'decimalName': return decimalNameProblem(tool, blanks, keys, demo);
    case 'decimalUnits': return decimalUnitsProblem(tool, blanks, keys);
    case 'decimalLine': return decimalLineProblem(tool, blanks, keys);
    case 'decimalOrder': return decimalOrderProblem(tool, blanks, keys);
    case 'overlap': return overlapProblem(tool, blanks, keys);
    case 'decimalCards': return decimalCardsProblem(tool, blanks, keys);
    case 'studyMap': return studyMapProblem(tool, blanks, keys);
    case 'partition': return partitionProblem(tool, blanks, keys);
    case 'garden': return gardenProblem(tool, blanks, keys);
    case 'awards': return awardsProblem(tool, blanks, keys);
    case 'venn': return vennProblem(tool, blanks, keys);
    case 'integerRings': return integerRingsProblem(tool, blanks, keys, parts.slice(0, i));
    case 'placeSum': return sumProblem(tool, blanks, demo, keys);
    case 'divisionPuzzle': return puzzleProblem(tool, blanks, demo, keys);
    case 'longDivision': return divisionProblem(tool, blanks, demo, keys);
    case 'longProduct': return longProductProblem(tool, blanks, demo, keys);
    case 'protractor': return protractorProblem(tool, blanks, demo, keys);
    case 'placeValue': return placeValueProblem(tool, blanks, demo, keys, speech);
    case 'barChart':
      if (tool.catalog && tool.ask !== '查表') {
        const earlier = parts[i - 1]?.tool;
        if (tool.ask === '作图' ? earlier?.kind !== 'barChart' || earlier.ask !== '查表' || !sameChart(earlier, tool)
          : !drawnSource(parts, i)) return '请在查表后按同一份资料作图，再读自己画的图';
      }
      return barChartProblem(tool, blanks, demo, keys);
    case 'courier': return courierProblem(tool, blanks, demo, keys);
    case 'digitGame': return digitGameProblem(tool, blanks, demo, keys);
    case 'integerLine': return integerLineProblem(tool, blanks, demo, keys);
    case 'batchScale': return batchScaleProblem(tool, blanks, demo, keys);
    case 'productPuzzle': return productPuzzleProblem(tool, blanks, demo, keys);
    case 'lattice': return latticeProblem(tool, blanks, demo, keys);
    case 'productPattern': return productPatternProblem(tool, blanks, demo, keys);
    case 'productCards': return productCardsProblem(tool, blanks, demo, keys);
    case 'boundProduct': return boundProductProblem(tool, blanks, demo, keys, coupled);
    case 'basket': return basketProblem(tool, blanks, demo, keys);
    case 'quantity': return quantityProblem(tool, blanks, demo, keys);
    case 'pace': return paceProblem(tool, blanks, demo, keys);
    case 'linePair': return linePairProblem(tool, blanks, demo, keys);
    case 'setSquare': return setSquareProblem(tool, blanks, demo, keys);
    case 'edgeSort': return edgeSortProblem(tool, blanks, demo, keys);
    case 'crease': return creaseProblem(tool, blanks, demo, keys, coupled);
    case 'quad': return quadProblem(tool, blanks, demo, keys);
    case 'shapeHunt': return shapeHuntProblem(tool, blanks, demo, keys);
    case 'paperSlice': return paperSliceProblem(tool, blanks, demo, keys);
    case 'quadChange': return quadChangeProblem(tool, blanks, demo, keys);
    case 'tileAssembly': return tileAssemblyProblem(tool, blanks, demo, keys);
    case 'paperBand': return paperBandProblem(tool, blanks, demo, keys);
    case 'headingDial': return headingDialProblem(tool, blanks, demo, keys);
    case 'campusMap': return campusMapProblem(tool, blanks, demo, keys);
    case 'treasurePlan': return treasurePlanProblem(tool, blanks, demo, keys);
    case 'topicTree': return topicTreeProblem(tool, blanks, demo, keys);
    case 'numberWorkshop': return numberWorkshopProblem(tool, blanks, demo, keys);
    case 'zooMap': return zooMapProblem(tool, blanks, demo, keys);
    case 'paperAngle': return paperAngleProblem(tool, blanks, demo, keys);
    case 'tunnel': return tunnelProblem(tool, blanks, demo, keys);
    case 'cage': return cageProblem(tool, blanks, demo, keys);
    case 'cageTable': return cageTableProblem(tool, blanks, demo, keys);
    case 'areaStrip': return areaStripProblem(tool, blanks, demo, keys);
    case 'sumGrid': return sumGridProblem(tool, blanks, demo, keys);
    case 'makeFormula': return makeFormulaProblem(tool, blanks, demo, keys);
    case 'cubeViews': return cubeViewsProblem(tool, blanks, demo, keys, !!coupled);
    case 'operationLaw': return operationLawProblem(tool, blanks, demo, keys, !!coupled);
    case 'regroup': return regroupProblem(tool, blanks, demo, keys, !!coupled);
    case 'pairSeries': return pairSeriesProblem(tool, blanks, demo, keys);
    case 'splitProduct': return splitProductProblem(tool, blanks, demo, keys);
    case 'unitParts': return unitPartsProblem(tool, blanks, demo, keys);
    case 'decimalPlace': return decimalPlaceProblem(tool, blanks, demo, keys);
    case 'decimalTrack': return decimalTrackProblem(tool, blanks, demo, keys);
    case 'decimalPaint': return decimalPaintProblem(tool, blanks, demo, keys);
    case 'decimalProof': return decimalProofProblem(tool, blanks, demo, keys);
    case 'decimalRewrite': return decimalRewriteProblem(tool, blanks, demo, keys);
    case 'decimalCompare': return decimalCompareProblem(tool, blanks, demo, keys);
    case 'metricRank': return metricRankProblem(tool, blanks, demo, keys);
    case 'decimalShift': return decimalShiftProblem(tool, blanks, demo, keys);
    case 'metricChange': return metricChangeProblem(tool, blanks, demo, keys);
    case 'bookPrice': return bookPriceProblem(tool, blanks, demo, keys);
    case 'decimalApprox': return decimalApproxProblem(tool, blanks, demo, keys);
    case 'triangleHeight': return triangleHeightProblem(tool, blanks, demo, keys);
    case 'triangleSort': return triangleSortProblem(tool, blanks, demo, keys);
    case 'stickTriangle': return stickTriangleProblem(tool, blanks, demo, keys);
    case 'braceFrame': return braceFrameProblem(tool, blanks, demo, keys);
    case 'polygonFan': return polygonFanProblem(tool, blanks, demo, keys);
    case 'joinCorners': return joinCornersProblem(tool, blanks, demo, keys);
    case 'triangleAngles': return triangleAnglesProblem(tool, blanks, demo, keys);
    case 'countTriangles': return countTrianglesProblem(tool, blanks, demo, keys);
    case 'decimalColumn': return decimalColumnProblem(tool, blanks, demo, keys);
    case 'decimalMix': return decimalMixProblem(tool, blanks, demo, keys);
    case 'runningScores': return runningScoresProblem(tool, blanks, demo, keys);
    case 'shoppingSlip': return shoppingSlipProblem(tool, blanks, demo, keys, !!coupled);
    case 'rideRoutes': return rideRoutesProblem(tool, blanks, demo, keys, !!coupled);
    case 'fallIntervals': return fallIntervalsProblem(tool, blanks, demo, keys);
    case 'symmetryAxes': return symmetryAxesProblem(tool, blanks, demo, keys);
    case 'gridMotion': return gridMotionProblem(tool, blanks, demo, keys);
    case 'axisDistance': return axisDistanceProblem(tool, blanks, demo, keys);
    case 'foldStrip': return foldStripProblem(tool, blanks, demo, keys);
    case 'shiftBoard': return shiftBoardProblem(tool, blanks, demo, keys);
    case 'movePiece': return movePieceProblem(tool, blanks, demo, keys);
    case 'meanPile': return meanPileProblem(tool, blanks, demo, keys);
    case 'localWeek': return localWeekProblem(tool, blanks, demo, keys);
    case 'stackedBars': return stackedBarsProblem(tool, blanks, demo, keys);
    case 'lunchTray': return lunchTrayProblem(tool, blanks, demo, keys);
    case 'lunchPoll': return lunchPollProblem(tool, blanks, demo, keys);
    case 'twoKinds': return twoKindsProblem(tool, blanks, demo, keys);
    case 'triangleCases': return triangleCasesProblem(tool, blanks, demo, keys);
    case 'doubleCheck': return doubleCheckProblem(tool, blanks, demo, keys, !!coupled);
    case 'rectangleCount': return rectangleCountProblem(tool, blanks, demo, keys);
    case 'cashBook': return cashBookProblem(tool, blanks, demo, keys);
    case 'decimalPuzzle': return decimalPuzzleProblem(tool, blanks, demo, keys);
    case 'decimalProduct': return decimalProductProblem(tool, blanks, demo, keys);
    case 'surveyProduct': return surveyProductProblem(tool, blanks, demo, keys);
    case 'rateStrip': return rateStripProblem(tool, blanks, demo, keys);
    case 'tierCost': return tierCostProblem(tool, blanks, demo, keys);
    case 'decimalDivide': return decimalDivideProblem(tool, blanks, demo, keys);
    case 'cycleStrip': return cycleStripProblem(tool, blanks, demo, keys);
    case 'wholePortions': return wholePortionsProblem(tool, blanks, demo, keys);
    case 'exchangeSheet': return exchangeSheetProblem(tool, blanks, demo, keys);
    case 'comparePoints': return comparePointsProblem(tool, blanks, demo, keys);
    case 'spinDial': return spinDialProblem(tool, blanks, demo, keys, coupled);
    case 'cardMover': return cardMoverProblem(tool, blanks, demo, keys);
    case 'patternBench': return patternBenchProblem(tool, blanks, demo, keys);
    case 'tryValues': return tryValuesProblem(tool, blanks, demo, keys);
    case 'equalPan': return equalPanProblem(tool, blanks, demo, keys);
    case 'areaLetters': return areaLettersProblem(tool, blanks, demo, keys);
    case 'growthRows': return growthRowsProblem(tool, blanks, demo, keys);
    case 'pairGraph': return pairGraphProblem(tool, blanks, demo, keys);
    case 'hundredWindow': return hundredWindowProblem(tool, blanks, demo, keys);
    case 'areaTransform': return areaTransformProblem(tool, blanks, demo, keys);
    case 'areaRuler': return areaRulerProblem(tool, blanks, demo, keys);
    case 'areaNumbers': return areaNumbersProblem(tool, blanks, demo, keys);
    case 'areaUnits': return areaUnitsProblem(tool, blanks, demo, keys);
    case 'baseHeights': return baseHeightsProblem(tool, blanks, demo, keys);
    case 'measureTrap': return measureTrapProblem(tool, blanks, demo, keys);
    case 'latticeArea': return latticeAreaProblem(tool, blanks, demo, keys);
    case 'areaParts': return areaPartsProblem(tool, blanks, demo, keys);
    case 'areaPaint': return areaPaintProblem(tool, blanks, demo, keys);
    case 'stackRows': return stackRowsProblem(tool, blanks, demo, keys);
    case 'tileProbe': return tileProbeProblem(tool, blanks, demo, keys);
    case 'tileStudio': return tileStudioProblem(tool, blanks, demo, keys);
    case 'chanceDraw': return chanceDrawProblem(tool, blanks, demo, keys);
    case 'sampleLog': return sampleLogProblem(tool, blanks, demo, keys);
    case 'chancePaint': return chancePaintProblem(tool, blanks, demo, keys);
    case 'chanceTable': return chanceTableProblem(tool, blanks, demo, keys);
    case 'diceTrial': return diceTrialProblem(tool, blanks, demo, keys);
    case 'planting': return plantingProblem(tool, blanks, demo, keys, !!coupled);
    case 'bladeTurn': return bladeTurnProblem(tool, blanks, demo, keys, parts, i);
    case 'paperArea': return paperAreaProblem(tool, blanks, demo, keys);
    case 'productLine': return productLineProblem(tool, blanks, demo, keys);
    case 'legSquares': return legSquaresProblem(tool, blanks, demo, keys);
    case 'product': return productProblem(tool, blanks, demo, keys);
    case 'order': {
      const expected = keys.map(list => list[0]);
      const calc = reduceExpression(tool.expression);
      if (!calc || mathText(demo.join('')) !== tool.expression + '=' + calc.result) return '脱式示范与算式不符';
      const pair = independentSteps(tool.expression);
      const select = blanks[0]?.kind === 'choice';
      if (select) {
        const first = calc.rows[0], choices = keys[0];
        const allowed = pair ? [pair.left, pair.right] : [first.line.slice(first.left, first.right)];
        if (allowed.some(v => !choices.includes(v)) || choices.some(v => !allowed.includes(v)))
          return '先算哪一步与题面不符';
      }
      if (form) {
        let k = 0;
        const lines = form.map(row => row.replaceAll('□', () => expected[k++]).replace(/（[\p{Script=Han}]{1,3}）$/u, ''));
        if (lines.length > calc.lines.length || lines.some((line, i) => line !== '=' + calc.lines.at(i - lines.length)) ||
            keys.some(list => list.length !== 1)) return '补齐的脱式与运算步骤不符';
        return;
      }
      const written = expected.slice(Number(select));
      const answers = written.length === 1 ? [String(calc.result)] : pair && written.length === 2 ? calc.lines.slice(1) : calc.lines;
      if (written.length && (written.length !== answers.length || answers.some((v, j) =>
        written[j] !== v || keys[j + Number(select)].length !== 1))) return '脱式各行或得数与运算顺序不符';
      return;
    }
    case 'tiles':
    case 'bars':
    case 'motion':
    case 'instrument':
      return;
    default:
      return tool satisfies never;
  }
}
