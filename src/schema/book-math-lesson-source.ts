/**
 * 随书数学课的编稿和验算。题图坐标是原页千分比。参考答案及可接受的写法只放在教师侧，
 * 书上已经印着的格按原名绑定，独立思考用的格由附卷补齐。
 */
import { fractionProblem, fractionTool, shadeProblem, shadeShape } from './book-math-fraction-source.ts';
import { diagramRoutes, shortestRoutes, networkSteps } from './book-math-network.ts';
import { linksShape, linkProblem, networkDemo } from './book-math-network-source.ts';
import { rentalTool, rentalProblem, fleetShape } from './book-math-rental-source.ts';
import { meetingTool, meetingProblem, tripShape } from './book-math-meeting-source.ts';
import { wallTool, wallProblem, bricksShape } from './book-math-wall-source.ts';
import { tangramTool, tangramProblem } from './book-math-tangram-source.ts';
import { snipTool, snipProblem } from './book-math-snip-source.ts';
import { cornersTool, cornersProblem, tagsShape } from './book-math-corners-source.ts';
import { angleTool, angleProblem, angleShape } from './book-math-angle-source.ts';
import { compassTool, transferTool, compassProblem, strideShape } from './book-math-compass-source.ts';
import { straightTool, straightProblem, traceShape } from './book-math-straight-source.ts';
import { observeTool, observeProblem } from './book-math-observe-source.ts';
import { foldTool, foldProblem } from './book-math-fold-source.ts';
import { codeTool, codeProblem, serialShape } from './book-math-code-source.ts';
import { boatTool, dialTool, weighProblem } from './book-math-weigh-source.ts';
import { rulerLimit, rulerProblem, rulerTool } from './book-math-ruler-source.ts';
import { mirrorTool, mirrorProblem } from './book-math-mirror-source.ts';
import { motionTool, overlayTool, overlayProblem } from './book-math-motion-source.ts';
import { paperCutTool, cutoutProblem } from './book-math-paper-cut-source.ts';
import { turnTool, turnProblem } from './book-math-turn-series-source.ts';
import { polygonTool, polygonProblem, outlineShape } from './book-math-polygon-source.ts';
import { mosaicTool, mosaicProblem, mosaicShape } from './book-math-mosaic-source.ts';
import { craftTool, craftProblem } from './book-math-paper-craft-source.ts';
import { borderTool, borderProblem, paintShape } from './book-math-border-source.ts';
import { perimeterTool, perimeterProblem } from './book-math-perimeter-source.ts';
import { rectangleTool, rectangleProblem } from './book-math-rectangle-source.ts';
import { stepShapeTool, stepShapeProblem } from './book-math-step-shape-source.ts';
import { joinShapesTool, joinShapesProblem } from './book-math-join-source.ts';
import { areaGridTool, areaGridProblem } from './book-math-area-grid-source.ts';
import { unitGridTool, unitGridProblem } from './book-math-unit-grid-source.ts';
import { tallyTool, tallyProblem } from './book-math-tally-source.ts';
import { statTableTool, statTableProblem } from './book-math-stat-table-source.ts';
import { frequencyTool, frequencyProblem } from './book-math-frequency-source.ts';
import { dateSpanTool, dateSpanProblem } from './book-math-date-span-source.ts';
import { almanacTool, almanacProblem } from './book-math-almanac-source.ts';
import { dayClockTool, dayClockProblem } from './book-math-day-clock-source.ts';
import { solarTermsTool, solarTermsProblem } from './book-math-solar-terms-source.ts';
import { decimalNameTool, decimalNameProblem } from './book-math-decimal-name-source.ts';
import { decimalUnitsTool, decimalUnitsProblem } from './book-math-decimal-units-source.ts';
import { decimalLineTool, decimalLineProblem } from './book-math-decimal-line-source.ts';
import { decimalOrderTool, decimalOrderProblem } from './book-math-decimal-order-source.ts';
import { overlapTool, overlapProblem } from './book-math-overlap-source.ts';
import { decimalCardsTool, decimalCardsProblem } from './book-math-decimal-cards-source.ts';
import { studyMapTool, studyMapProblem } from './book-math-study-map-source.ts';
import { partitionTool, partitionProblem, dividersShape } from './book-math-partition-source.ts';
import { gardenTool, gardenProblem } from './book-math-garden-source.ts';
import { awardsTool, awardsProblem } from './book-math-awards-source.ts';
import { vennTool, vennProblem, membersShape } from './book-math-venn-source.ts';
import { integerRingsTool, integersShape, integerRingsProblem } from './book-math-integer-rings-source.ts';
import { placeSumTool, sumProblem } from './book-math-place-sum-source.ts';
import { puzzleProblem, puzzleTool } from './book-math-division-puzzle-source.ts';
import { estimateTool, quotientProblem, shareUnitsTool } from './book-math-quotient-source.ts';
import { divisionProblem, divisionTool } from './book-math-division-source.ts';
import { longProductTool, longProductProblem } from './book-math-long-product-source.ts';
import { protractorTool, protractorProblem, rayShape } from './book-math-protractor-source.ts';
import { placeValueTool, placeValueProblem, placeKeysShape } from './book-math-place-value-source.ts';
import { drawnSource, sameChart } from './book-math-bar-chart.ts';
import { barChartTool, barChartProblem, barHeightsShape } from './book-math-bar-chart-source.ts';
import { courierTool, courierProblem, commandsShape } from './book-math-courier-source.ts';
import { digitGameTool, digitGameProblem, dealShape } from './book-math-digit-game-source.ts';
import { integerLineTool, integerLineProblem } from './book-math-integer-line-source.ts';
import { batchScaleTool, batchScaleProblem } from './book-math-batch-scale-source.ts';
import { productPuzzleTool, productPuzzleProblem } from './book-math-product-puzzle-source.ts';
import { latticeTool, latticeProblem } from './book-math-lattice-source.ts';
import { productPatternTool, productPatternProblem } from './book-math-product-pattern-source.ts';
import { productCardsTool, productCardsProblem, cardMaximumShape } from './book-math-product-cards-source.ts';
import { boundProductTool, boundProductProblem } from './book-math-bound-product-source.ts';
import { basketTool, basketProblem, basketsShape } from './book-math-basket-source.ts';
import { quantityTool, quantityProblem, termsShape } from './book-math-quantity-source.ts';
import { paceTool, paceProblem } from './book-math-pace-source.ts';
import { linePairTool, linePairProblem, pairPlotShape } from './book-math-line-pair-source.ts';
import { setSquareTool, setSquareProblem, setLineShape } from './book-math-set-square-source.ts';
import { edgeSortTool, edgeSortProblem, edgeGroupsShape } from './book-math-edge-sort-source.ts';
import { creaseTool, creaseProblem } from './book-math-crease-source.ts';
import { quadTool, quadProblem } from './book-math-quad-source.ts';
import { shapeHuntTool, shapeHuntProblem, shapeLoopsShape } from './book-math-shape-hunt-source.ts';
import { paperSliceTool, paperSliceProblem, sliceLinesShape } from './book-math-paper-slice-source.ts';
import { quadChangeTool, quadChangeProblem } from './book-math-quad-change-source.ts';
import { tileAssemblyTool, tileAssemblyProblem, assemblyShape } from './book-math-tile-assembly-source.ts';
import { paperBandTool, paperBandProblem } from './book-math-paper-band-source.ts';
import { headingDialTool, headingDialProblem } from './book-math-heading-dial-source.ts';
import { campusMapTool, campusMapProblem } from './book-math-campus-map-source.ts';
import { treasurePlanTool, treasurePlanProblem, landmarksShape } from './book-math-treasure-plan-source.ts';
import { topicTreeTool, topicTreeProblem } from './book-math-topic-tree-source.ts';
import { numberWorkshopTool, numberWorkshopProblem, ownNumberShape } from './book-math-number-workshop-source.ts';
import { zooMapTool, zooMapProblem, zooTripShape } from './book-math-zoo-map-source.ts';
import { paperAngleTool, paperAngleProblem, paperArcShape } from './book-math-paper-angle-source.ts';
import { tunnelTool, tunnelProblem } from './book-math-tunnel-source.ts';
import { cageTool, cageProblem, legPairsShape } from './book-math-cage-source.ts';
import { cageTableTool, cageTableProblem } from './book-math-cage-source.ts';
import { areaStripTool, areaStripProblem } from './book-math-area-strip-source.ts';
import { sumGridTool, sumGridProblem, sumGroupsShape } from './book-math-sum-grid-source.ts';
import { makeFormulaTool, makeFormulaProblem, formulaKeysShape } from './book-math-make-formula-source.ts';
import { cubeViewsTool, cubeViewsProblem, cubeMarksShape } from './book-math-cube-views-source.ts';
import { operationLawTool, operationLawProblem } from './book-math-operation-law-source.ts';
import { regroupTool, regroupProblem } from './book-math-regroup-source.ts';
import { pairSeriesTool, pairSeriesProblem } from './book-math-pair-series-source.ts';
import { splitProductTool, splitProductProblem, factorCutShape } from './book-math-split-product-source.ts';
import { letterAllowed } from './book-math-letters.ts';
import { decimalKeyValue } from './book-math-decimal-keys.ts';
import { unitPartsTool, unitPartsProblem } from './book-math-unit-parts-source.ts';
import { decimalPlaceTool, decimalPlaceProblem } from './book-math-decimal-place-source.ts';
import { decimalTrackTool, decimalTrackProblem, scalePointsShape } from './book-math-decimal-track-source.ts';
import { decimalPaintTool, decimalPaintProblem, decimalFillShape } from './book-math-decimal-paint-source.ts';
import { decimalProofTool, decimalProofProblem } from './book-math-decimal-proof-source.ts';
import { decimalRewriteTool, decimalRewriteProblem } from './book-math-decimal-rewrite-source.ts';
import { decimalCompareTool, decimalCompareProblem } from './book-math-decimal-compare-source.ts';
import { metricRankTool, metricRankProblem, rankCardsShape } from './book-math-metric-rank-source.ts';
import { decimalShiftTool, decimalShiftProblem } from './book-math-decimal-shift-source.ts';
import { metricChangeTool, metricChangeProblem } from './book-math-metric-change-source.ts';
import { bookPriceTool, bookPriceProblem } from './book-math-book-price-source.ts';
import { decimalApproxTool, decimalApproxProblem } from './book-math-decimal-approx-source.ts';
import { triangleHeightTool, triangleHeightProblem, altitudeShape } from './book-math-triangle-height-source.ts';
import { triangleSortTool, triangleSortProblem } from './book-math-triangle-sort-source.ts';
import { stickTriangleTool, stickTriangleProblem } from './book-math-stick-triangle-source.ts';
import { braceFrameTool, braceFrameProblem } from './book-math-brace-frame-source.ts';
import { polygonFanTool, polygonFanProblem, diagonalsShape } from './book-math-polygon-fan-source.ts';
import { joinCornersTool, joinCornersProblem } from './book-math-join-corners-source.ts';
import { triangleAnglesTool, triangleAnglesProblem } from './book-math-triangle-angles-source.ts';
import { countTrianglesTool, countTrianglesProblem } from './book-math-count-triangles-source.ts';
import { decimalColumnTool, decimalColumnProblem, columnSeatShape } from './book-math-decimal-column-source.ts';
import { decimalMixTool, decimalMixProblem } from './book-math-decimal-mix-source.ts';
import { runningScoresTool, runningScoresProblem } from './book-math-running-scores-source.ts';
import { shoppingSlipTool, shoppingSlipProblem } from './book-math-shopping-slip-source.ts';
import { rideRoutesTool, rideRoutesProblem } from './book-math-ride-routes-source.ts';
import { fallIntervalsTool, fallIntervalsProblem } from './book-math-fall-intervals-source.ts';
import { symmetryAxesTool, symmetryAxesProblem, axisMarksShape } from './book-math-symmetry-axes-source.ts';
import { gridMotionTool, gridMotionProblem, latticeTraceShape } from './book-math-grid-motion-source.ts';
import { axisDistanceTool, axisDistanceProblem } from './book-math-axis-distance-source.ts';
import { foldStripTool, foldStripProblem } from './book-math-fold-strip-source.ts';
import { shiftBoardTool, shiftBoardProblem, shiftPathShape } from './book-math-shift-board-source.ts';
import { movePieceTool, movePieceProblem } from './book-math-move-piece-source.ts';
import { meanPileTool, meanPileProblem, pourMovesShape } from './book-math-mean-pile-source.ts';
import { localWeekTool, localWeekProblem } from './book-math-local-week-source.ts';
import { stackedBarsTool, stackedBarsProblem } from './book-math-stacked-bars-source.ts';
import { lunchTrayTool, lunchTrayProblem, lunchCodesShape } from './book-math-lunch-tray-source.ts';
import { lunchPollTool, lunchPollProblem } from './book-math-lunch-poll-source.ts';
import { twoKindsTool, twoKindsProblem } from './book-math-two-kinds-source.ts';
import { triangleCasesTool, triangleCasesProblem } from './book-math-triangle-cases-source.ts';
import { doubleCheckTool, doubleCheckProblem } from './book-math-double-check-source.ts';
import { rectangleCountTool, rectangleCountProblem } from './book-math-rectangle-count-source.ts';
import { cashBookTool, cashBookProblem } from './book-math-cash-book-source.ts';
import { decimalPuzzleTool, decimalPuzzleProblem } from './book-math-decimal-puzzle-source.ts';
import { decimalProductTool, decimalProductProblem } from './book-math-decimal-product-source.ts';
import { surveyProductTool, surveyProductProblem } from './book-math-survey-product-source.ts';
import { rateStripTool, rateStripProblem } from './book-math-rate-strip-source.ts';
import { tierCostTool, tierCostProblem } from './book-math-tier-cost-source.ts';
import { decimalDivideTool, decimalDivideProblem } from './book-math-decimal-divide-source.ts';
import { cycleStripTool, cycleStripProblem } from './book-math-cycle-strip-source.ts';
import { wholePortionsTool, wholePortionsProblem } from './book-math-whole-portions-source.ts';
import { exchangeSheetTool, exchangeSheetProblem } from './book-math-exchange-sheet-source.ts';
import { comparePointsTool, comparePointsProblem } from './book-math-compare-points-source.ts';
import { spinDialTool, spinDialProblem } from './book-math-spin-dial-source.ts';
import { cardMoverTool, cardMoverProblem } from './book-math-card-mover-source.ts';
import { patternBenchTool, patternBenchProblem, patternTilesShape } from './book-math-pattern-bench-source.ts';
import { tryValuesTool, tryValuesProblem } from './book-math-try-values-source.ts';
import { equalPanTool, equalPanProblem } from './book-math-equal-pan-source.ts';
import { areaLettersTool, areaLettersProblem } from './book-math-area-letters-source.ts';
import { growthRowsTool, growthRowsProblem } from './book-math-growth-rows-source.ts';
import { pairGraphTool, pairGraphProblem } from './book-math-pair-graph-source.ts';
import { hundredWindowTool, hundredWindowProblem, windowNumbersShape } from './book-math-hundred-window-source.ts';
import { areaTransformTool, areaTransformProblem } from './book-math-area-transform-source.ts';
import { areaRulerTool, areaRulerProblem, rulerFootShape } from './book-math-area-ruler-source.ts';
import { areaNumbersTool, areaNumbersProblem } from './book-math-area-numbers-source.ts';
import { areaUnitsTool, areaUnitsProblem } from './book-math-area-units-source.ts';
import { baseHeightsTool, baseHeightsProblem } from './book-math-base-heights-source.ts';
import { measureTrapTool, measureTrapProblem } from './book-math-measure-trap-source.ts';
import { latticeAreaTool, latticeAreaProblem, latticePathShape } from './book-math-lattice-area-source.ts';
import { areaPartsTool, areaPartsProblem } from './book-math-area-parts-source.ts';
import { areaPaintTool, areaPaintProblem, paintedAreaShape } from './book-math-area-paint-source.ts';
import { stackRowsTool, stackRowsProblem } from './book-math-stack-rows-source.ts';
import { tileProbeTool, tileProbeProblem } from './book-math-tile-probe-source.ts';
import { tileStudioTool, tileStudioProblem, tileDraftShape } from './book-math-tile-studio-source.ts';
import { chanceDrawTool, chanceDrawProblem } from './book-math-chance-draw-source.ts';
import { sampleLogTool, sampleLogProblem, trialMarksShape } from './book-math-sample-log-source.ts';
import { chancePaintTool, chancePaintProblem, chanceFillShape } from './book-math-chance-paint-source.ts';
import { chanceTableTool, chanceTableProblem } from './book-math-chance-table-source.ts';
import { diceTrialTool, diceTrialProblem, rollPaperShape } from './book-math-dice-trial-source.ts';
import { plantingTool, plantingProblem, treeRowShape } from './book-math-planting-source.ts';
import { bladeTurnTool, bladeTurnProblem, bladeInkShape } from './book-math-blade-turn-source.ts';
import { paperAreaTool, paperAreaProblem } from './book-math-paper-area-source.ts';
import { productLineTool, productLineProblem } from './book-math-product-line-source.ts';
import { legSquaresTool, legSquaresProblem } from './book-math-leg-squares-source.ts';
import { productProblem, productTool } from './book-math-product-source.ts';
import { z } from 'zod';
import { TeachingToolRefSchema } from './book-teaching-tool.ts';
import type { BookExplanation } from './book-explanation.ts';
import { independentSteps, mathText, reduceExpression } from './book-math-order.ts';
import { mathMapping, type MathPart } from './book-math-part.ts';
import { mathPrintedText } from './book-math-options.ts';

const text = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
const pos = z.number().min(0).max(1000);
const crop = z.tuple([pos, pos, pos, pos]).refine(([l,t,r,b]) => l < r && t < b);
const block = z.strictObject({ label: text(12), width: z.int().min(50).max(1000), dashed: z.literal(true).optional() });
const tool = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('instrument'), ref: TeachingToolRefSchema }),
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
  cageTableTool, areaStripTool, sumGridTool, makeFormulaTool, cubeViewsTool, operationLawTool, regroupTool, pairSeriesTool, splitProductTool, unitPartsTool, decimalPlaceTool, decimalTrackTool, decimalPaintTool, decimalProofTool, decimalRewriteTool, decimalCompareTool, metricRankTool, decimalShiftTool, metricChangeTool, bookPriceTool, decimalApproxTool, triangleHeightTool, triangleSortTool, stickTriangleTool, braceFrameTool, polygonFanTool, joinCornersTool, triangleAnglesTool, countTrianglesTool, decimalColumnTool, decimalMixTool, runningScoresTool, shoppingSlipTool, rideRoutesTool, fallIntervalsTool, symmetryAxesTool, gridMotionTool, axisDistanceTool, foldStripTool, shiftBoardTool, movePieceTool, meanPileTool, localWeekTool, stackedBarsTool, lunchTrayTool, lunchPollTool, twoKindsTool, triangleCasesTool, doubleCheckTool, rectangleCountTool, cashBookTool, decimalPuzzleTool, decimalProductTool, surveyProductTool, rateStripTool, tierCostTool, decimalDivideTool, cycleStripTool, wholePortionsTool, exchangeSheetTool, comparePointsTool, spinDialTool, cardMoverTool, patternBenchTool, tryValuesTool, equalPanTool, areaLettersTool, growthRowsTool, pairGraphTool, hundredWindowTool, areaTransformTool, areaRulerTool, areaNumbersTool, areaUnitsTool, baseHeightsTool, measureTrapTool, latticeAreaTool, areaPartsTool, areaPaintTool, stackRowsTool, tileProbeTool, tileStudioTool, chanceDrawTool, sampleLogTool, chancePaintTool, chanceTableTool, diceTrialTool, plantingTool, bladeTurnTool, paperAreaTool, productLineTool, legSquaresTool, productTool, fractionTool, rulerTool, boatTool, dialTool, codeTool, foldTool,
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
const field = { label: text(40), suffix: text(12).optional() };
const blank = z.discriminatedUnion('kind', [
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
  z.strictObject({ ...field, kind: z.literal('choice'), choices: z.array(text(22)).min(2).max(12)
    .refine(options => new Set(options).size === options.length),
    many: z.literal(true).optional(), onPage: z.literal(true).optional(), unmarked: text(22).optional() }),
]);
// 单行手写最多九格。竖式按位补写，分行排部分积、余数及横式，仍属同一问。
// 最大一行五位部分积、第二行五位、合计六位，再加对齐选项和横式得数。
export const mathGroupLimit = 18;
export const mathPart = z.strictObject({
  // 同一序号的写法必须成组使用，例如 1+3 和 2+2 都可以，不能任选一格拼成 1+2。
  coupled: z.literal(true).optional(), calculator: z.enum(['计算', '验算', '小数乘法', '小数除法']).optional(),
  prompt: text(160), crop: crop.optional(), form: z.array(text(35)).min(1).max(5).optional(), tool, lines: z.int().min(1).max(3), blanks: z.array(blank).max(mathGroupLimit),
  // API 2 另附画面，保留原题的公开条件、作答编码和判题规则。
  instrument: TeachingToolRefSchema.extend({ api: z.literal(2) }).optional(),
}).refine(p => p.blanks.length <= 9 || p.tool.kind === 'chanceTable' || p.tool.kind === 'numberWorkshop' && p.tool.mode === '举数' || p.tool.kind === 'divisionPuzzle' || p.tool.kind === 'productPuzzle' || p.tool.kind === 'lattice' || p.tool.kind === 'longDivision' && p.tool.paper === 'digits' ||
  p.tool.kind === 'longProduct' && (p.tool.paper === 'align' || p.tool.paper === 'digits'),
  '超过九格请用逐位竖式、格子乘法、整行数位表或可能性记录表')
  .refine(p => !p.instrument || p.tool.kind !== 'instrument', '同一小问只能引用一份随书教具')
  .refine(p => p.blanks.length > 0 || !p.instrument?.modes.some(mode => mode === 'paper'), '观察问不能申请答卷试做')
  // 试做只改教具局面。单选和手写由答卷收取，观察问不挂答卷入口。
  .refine(p => p.tool.kind !== 'instrument' || (
    p.tool.ref.modes.length === (p.blanks.length ? 2 : 1) && !p.calculator && !p.form &&
    p.blanks.every(b => b.kind === 'digits' || (b.kind === 'choice' && !b.many))
  ), '随书教具只用单选和手写数字，有答格时须同时支持跟学和答卷');
export const mathMaterial = {
  parts: z.array(mathPart).min(1).max(64), printed: z.array(text(41)).max(256),
  keys: z.array(z.array(text(68)).min(1).max(32)).max(256).optional(),
};

type Material = { parts: MathPart[]; groups: string[][]; printed: string[]; keys?: string[][] };

export function mathLessonProblem(a: Material, script: BookExplanation) {
  const cells = a.groups.flat(), { keys, printed } = a;
  if (!keys || keys.length !== cells.length) return '每个独立答格都要有核对依据';
  if (new Set(printed).size !== printed.length || printed.some(id => !cells.includes(id))) return '原格重复或未分配';
  const starts = script.methods[0].steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  const { fields } = mathMapping(a.parts, printed);
  if (starts.length !== fields.length || !script.follow) return '逐问讲稿与教具不符';
  for (const [i, part] of a.parts.entries()) {
    const entry = script.follow.entries[i], demo = entry?.kind === 'lesson' && entry.frames.at(-1)?.demo;
    const steps = script.methods[0].steps.slice(starts[i], starts[i + 1]);
    if (!demo || demo.length !== part.lines || !steps[0].hintSteps || steps[0].partSteps !== steps.length)
      return '提示、示范或小问停点与题稿不符';
    const writes = steps.flatMap(step => step.write ?? []);
    const expected = fields[i].map(slot => keys[slot]?.[0]);
    if (part.coupled) {
      const lists = fields[i].map(index => keys[index]);
      const size = lists[0]?.length;
      if (lists.length < 2 || !size || size < 2 || lists.some(v => v?.length !== size)) return '配套答案的格数或组数不符';
      const solutions = lists[0].map((_, k) => JSON.stringify(lists.map((list,j) => part.blanks[j].kind==='letterKeys'?list[k]:mathText(list[k]))));
      if (new Set(solutions).size !== size) return '配套解法重复';
    }
    for (const [j, b] of part.blanks.entries()) {
      const slot = fields[i][j], values = keys[slot], id = cells[slot];
      if (!values?.length || !id) return '答格与核对依据不符';
      if (b.kind === 'links') {
        const issue = linkProblem(b, values);
        if (issue || printed.includes(id) || part.coupled) return issue ?? '连线请单独放在作答区';
      }
      if (b.kind === 'outline' && (part.tool.kind !== 'polygon' || printed.includes(id))) return '画多边形请用独立点阵或方格';
      if (b.kind === 'mosaicTiles' && (part.tool.kind !== 'mosaic' || printed.includes(id))) return '拼板请用独立方格';
      if (b.kind === 'paint' && (part.tool.kind !== 'border' || printed.includes(id))) return '描边涂面须保留单独的画纸';
      if (b.kind === 'dividers' && (part.tool.kind !== 'partition' || printed.includes(id))) return '分块的线请画在独立刻度图上';
      if (b.kind === 'members' && (part.tool.kind !== 'venn' || printed.includes(id))) return '姓名须在独立的两圈图上摆放';
      if (b.kind === 'integers' && (part.tool.kind !== 'integerRings' || !printed.includes(id))) return '选整数要绑定对应的原圈';
      if (b.kind === 'strides' && (part.tool.kind !== 'transfer' || printed.includes(id))) return '移取长度请用独立的作图格';
      if (b.kind === 'fleet' && (part.tool.kind !== 'rental' || printed.includes(id))) return '租船方案请用独立的记录格';
      if (b.kind === 'trip' && (part.tool.kind !== 'meeting' || printed.includes(id))) return '两人的位置请用独立的路程图';
      if (b.kind === 'bricks' && (part.tool.kind !== 'wall' || printed.includes(id))) return '选分数砖请用独立的分数墙';
      if (b.kind === 'cut' && (part.tool.kind !== 'snip' || printed.includes(id))) return '剪纸请用独立的纸片';
      if (b.kind === 'tags' && (part.tool.kind !== 'corners' || printed.includes(id))) return '标角请用图形作答';
      if (b.kind === 'placeKeys' && b.entry==='自选' && printed.includes(id)) return '自选大数请单独留格';
      if (b.kind === 'placeKeys' && part.tool.kind !== 'placeValue') return '组读数或按位拨珠请用数位表';
      if (b.kind === 'cardMaximum' && (part.tool.kind !== 'productCards' || printed.includes(id))) return '组数比积请用独立的五张数字卡';
      if (b.kind === 'baskets' && (part.tool.kind !== 'basket' || printed.includes(id))) return '不同买法要在清单中记录和选择';
      if (b.kind === 'terms' && (part.tool.kind !== 'quantity'||part.coupled)) return '拼数量关系请用相应的数量图';
      if (b.kind === 'pairPlot' && (part.tool.kind !== 'linePair' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'setLine' && (part.tool.kind !== 'setSquare' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'edgeGroups' && (part.tool.kind !== 'edgeSort' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'shapeLoops' && (part.tool.kind !== 'shapeHunt' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'sliceLines' && (part.tool.kind !== 'paperSlice' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'assembly' && (part.tool.kind !== 'tileAssembly' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'landmarks' && (part.tool.kind !== 'treasurePlan' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'ownNumber' && (part.tool.kind !== 'numberWorkshop' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'zooTrip' && (part.tool.kind !== 'zooMap' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'paperArc' && (part.tool.kind !== 'paperAngle' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'legPairs' && (part.tool.kind !== 'cage' || printed.includes(id))) return '请在对应的作图题中独立操作';
      if (b.kind === 'sumGroups' && (part.tool.kind !== 'sumGrid' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'formulaKeys' && (part.tool.kind !== 'makeFormula' || part.coupled || printed.includes(id) && !!part.tool.target)) return '请在这题的教具上独立操作';
      if (b.kind === 'cubeMarks' && (part.tool.kind !== 'cubeViews' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'factorCut' && (part.tool.kind !== 'splitProduct' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'scalePoints' && (part.tool.kind !== 'decimalTrack' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'decimalFill' && (part.tool.kind !== 'decimalPaint' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'rankCards' && (part.tool.kind !== 'metricRank' && part.tool.kind !== 'runningScores' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'altitude' && (part.tool.kind !== 'triangleHeight' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'diagonals' && (part.tool.kind !== 'polygonFan' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'columnSeat' && (part.tool.kind !== 'decimalColumn' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'axisMarks' && (part.tool.kind !== 'symmetryAxes' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'latticeTrace' && (part.tool.kind !== 'gridMotion' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'shiftPath' && (part.tool.kind !== 'shiftBoard' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'pourMoves' && (part.tool.kind !== 'meanPile' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'lunchCodes' && (part.tool.kind !== 'lunchTray' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'patternTiles' && (part.tool.kind !== 'patternBench' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'windowNumbers' && (part.tool.kind !== 'hundredWindow' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'rulerFoot' && (part.tool.kind !== 'areaRuler' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'latticePath' && (part.tool.kind !== 'latticeArea' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'paintedArea' && (part.tool.kind !== 'areaPaint' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'tileDraft' && (part.tool.kind !== 'tileStudio' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'trialMarks' && (part.tool.kind !== 'sampleLog' || printed.includes(id) !== (b.column==='记号'))) return '请在这题的教具上独立操作';
      if (b.kind === 'chanceFill' && (part.tool.kind !== 'chancePaint' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'rollPaper' && (part.tool.kind !== 'diceTrial' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'treeRow' && (part.tool.kind !== 'planting' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'bladeInk' && (part.tool.kind !== 'bladeTurn' || printed.includes(id))) return '请在这题的教具上独立操作';
      if (b.kind === 'deal' && (part.tool.kind !== 'digitGame' || printed.includes(id))) return '摸卡组数按轮次记录，在两组数之间选符号';
      if (b.kind === 'commands' && (part.tool.kind !== 'courier' || printed.includes(id))) return '编排指令要用独立的路线图';
      if (b.kind === 'barHeights' && (part.tool.kind !== 'barChart' || printed.includes(id))) return '画直条请用独立的条形统计图';
      if (b.kind === 'ray' && (part.tool.kind !== 'protractor' || printed.includes(id))) return '画指定度数的角请用独立量角器';
      if (b.kind === 'angles' && (part.tool.kind !== 'angle' || printed.includes(id))) return '作角请使用独立点子图';
      if (b.kind === 'trace' && (part.tool.kind !== 'straight' || printed.includes(id))) return '点图画线请用独立答格';
      if (b.kind === 'faces' && (part.tool.kind !== 'fold' || printed.includes(id))) return '标面请使用独立展开图';
      if (b.kind === 'longDigits' && values.some(v => !/^(?:0|[1-9]\d{0,17})$/.test(v))) return '长数格只接收十八位以内的非负整数';
      if (b.kind === 'serial' && (part.tool.kind !== 'code' || printed.includes(id))) return '按位编号需要独立的编码格';
      if (b.kind === 'segment' && ((part.tool.kind !== 'ruler' && part.tool.kind !== 'perimeter') || printed.includes(id))) return '画线需要独立的图尺';
      if (b.kind === 'shade') {
        const issue = shadeProblem(b, values);
        if (issue || printed.includes(id)) return issue ?? '涂色请放在独立作答区';
      }
      if (b.kind === 'fraction' && values.some(v => !/^(?:[01]|\d+\/[1-9]\d*)$/.test(v))) return '分数格的核对依据不符';
      if (b.kind === 'choice') {
        if (printed.includes(id) !== !!b.onPage) return '选项与原格不符';
        if (b.unmarked && (!b.onPage || b.many || !b.choices.includes(b.unmarked))) return '留空选项只用于原格单选';
        if (b.many && b.choices.some(v => v.includes('、'))) return '多选项内不能再用顿号';
        for (const value of values) {
          const selected = b.many ? value.split('、') : [value];
          if (b.choices.filter(v => selected.includes(v)).join('、') !== value) return '选项或作答依据不符，请按题面顺序填写';
        }
      }
      if (!part.coupled && new Set(values.map(v => b.kind==='letterKeys'?v:mathText(v))).size !== values.length) return '同一格写法重复';
      if (b.kind==='letterKeys'&&values.some(v=>!letterAllowed(b,v)))return '请核对字母键盘的符号、式子或简写要求';
      if (b.kind==='decimalKeys'&&values.some(v=>!decimalKeyValue(b.mode,v)))return '小数键盘的依据应为数值或读法';
      if (b.kind === 'digits' && values.some(v => !/^\d+$/.test(v))) return '数字格的依据不是整数';
      if (b.kind === 'choice' && b.unmarked && values[0] === b.unmarked) {
        if (writes.some(w=>w.at===id)) return '留空选项不用示范笔迹';
      } else if (printed.includes(id) && !writes.some(w => w.at === id && w.text === mathPrintedText(b, values[0]))) return '原格示范与核对依据不符';
    }
    if (writes.some(w => {
      const j = fields[i].indexOf(cells.indexOf(w.at));
      return !printed.includes(w.at) || j < 0 || mathPrintedText(part.blanks[j], expected[j]) !== w.text;
    })) return '示范须对应本问原格';
    // 通用教具只核对上面的格、主讲和示范。教具本身的数学含义由制稿端检查。
    if (part.tool.kind === 'instrument') continue;
    if (part.form && (part.tool.kind !== 'order' || part.blanks.some(b => b.kind === 'choice' || b.kind === 'faces' || b.suffix) ||
        part.form.some(row => !/^=[0-9+−×÷()（）\[\]□]*□[0-9+−×÷()（）\[\]□]*$/.test(row)) ||
        part.form.join('').split('□').length - 1 !== part.blanks.length))
      return '脱式预印部分与格数不符';
    if (part.tool.kind === 'network') {
      const graph = part.blanks[0];
      if (graph?.kind !== 'links' || graph.rule === 'match' || demo[0] !== networkDemo(graph)) return '连线示范与题图不符';
      const total = graph.map ? diagramRoutes(graph).length : graph.rule === 'path' ? shortestRoutes(graph)[0].metres : networkSteps(graph).flat().length;
      if (part.blanks.length > 2 || part.blanks[1] && (part.blanks[1].kind !== 'digits' ||
          expected[1] !== String(total) || keys[fields[i][1]].length !== 1)) return '路程或连线条数与题图不符';
    }
    if (part.tool.kind === 'compass' || part.tool.kind === 'transfer') {
      const issue = compassProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'rental') {
      const issue = rentalProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'meeting') {
      const issue = meetingProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'wall') {
      const issue = wallProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tangram') {
      const issue = tangramProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'snip') {
      const issue = snipProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'corners') {
      const issue = cornersProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'angle') {
      const issue = angleProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'straight') {
      const issue = straightProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'observe') {
      const issue = observeProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'fold') {
      const issue = foldProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'code') {
      const issue = codeProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'dial' || part.tool.kind === 'boat') {
      const issue = weighProblem(part.tool, part.blanks, demo, fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'ruler') {
      const issue = rulerProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'fraction') {
      const issue = fractionProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'shareUnits' || part.tool.kind === 'estimateDivision') {
      const issue = quotientProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'mirror') {
      const issue = mirrorProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'overlay') {
      const issue = overlayProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'paperCut') {
      const issue = cutoutProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'turnSeries') {
      const issue = turnProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'polygon') {
      const issue = polygonProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'mosaic') {
      const issue = mosaicProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'paperCraft') {
      const issue = craftProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'border') {
      const issue = borderProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'perimeter') {
      const issue = perimeterProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'rectangle') {
      const issue = rectangleProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'stepShape') {
      const issue = stepShapeProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'joinShapes') {
      const issue = joinShapesProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaGrid') {
      const issue = areaGridProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'unitGrid') {
      const issue = unitGridProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tally') {
      const issue = tallyProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]),part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'statTable') {
      if(part.tool.from!==undefined&&!part.crop)return '合表时答卷要带上题设的原始表格';
      const issue = statTableProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'frequency') {
      const issue = frequencyProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'dateSpan') {
      const issue = dateSpanProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]),part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'almanac') {
      const issue = almanacProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'dayClock') {
      const issue = dayClockProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'solarTerms') {
      const issue = solarTermsProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalName') {
      const issue = decimalNameProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]),demo);
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalUnits') {
      const issue = decimalUnitsProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalLine') {
      const issue = decimalLineProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalOrder') {
      const issue = decimalOrderProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'overlap') {
      const issue = overlapProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalCards') {
      const issue = decimalCardsProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'studyMap') {
      const issue = studyMapProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'partition') {
      const issue = partitionProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'garden') {
      const issue = gardenProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'awards') {
      const issue = awardsProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'venn') {
      const issue = vennProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'integerRings') {
      const issue = integerRingsProblem(part.tool,part.blanks,fields[i].map(index=>keys[index]),a.parts.slice(0,i));
      if (issue) return issue;
    }
    if (part.tool.kind === 'placeSum') {
      const issue = sumProblem(part.tool,part.blanks,demo,fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'divisionPuzzle') {
      const issue = puzzleProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'longDivision') {
      const issue = divisionProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'longProduct') {
      const issue = longProductProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'protractor') {
      const issue = protractorProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'placeValue') {
      const issue = placeValueProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]),
        entry.kind==='lesson'?entry.frames[0].speech:undefined);
      if (issue) return issue;
    }
    if (part.tool.kind === 'barChart') {
      const t=part.tool;
      if(t.catalog&&t.ask!=='查表'){
        const earlier=a.parts[i-1]?.tool;
        if(t.ask==='作图'?(earlier?.kind!=='barChart'||earlier.ask!=='查表'||!sameChart(earlier,t)):!drawnSource(a.parts,i))
          return '请在查表后按同一份资料作图，再读自己画的图';
      }
      const issue = barChartProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'courier') {
      const issue = courierProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'digitGame') {
      const issue = digitGameProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'integerLine') {
      const issue = integerLineProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'batchScale') {
      const issue = batchScaleProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'productPuzzle') {
      const issue = productPuzzleProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'lattice') {
      const issue = latticeProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'productPattern') {
      const issue = productPatternProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'productCards') {
      const issue = productCardsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'boundProduct') {
      const issue = boundProductProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'basket') {
      const issue = basketProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'quantity') {
      const issue = quantityProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'pace') {
      const issue = paceProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'linePair') {
      const issue = linePairProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'setSquare') {
      const issue = setSquareProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'edgeSort') {
      const issue = edgeSortProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'crease') {
      const issue = creaseProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'quad') {
      const issue = quadProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'shapeHunt') {
      const issue = shapeHuntProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'paperSlice') {
      const issue = paperSliceProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'quadChange') {
      const issue = quadChangeProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tileAssembly') {
      const issue = tileAssemblyProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'paperBand') {
      const issue = paperBandProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'headingDial') {
      const issue = headingDialProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'campusMap') {
      const issue = campusMapProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'treasurePlan') {
      const issue = treasurePlanProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'topicTree') {
      const issue = topicTreeProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'numberWorkshop') {
      const issue = numberWorkshopProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'zooMap') {
      const issue = zooMapProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'paperAngle') {
      const issue = paperAngleProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tunnel') {
      const issue = tunnelProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'cage') {
      const issue = cageProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'cageTable') {
      const issue = cageTableProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaStrip') {
      const issue = areaStripProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'sumGrid') {
      const issue = sumGridProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'makeFormula') {
      const issue = makeFormulaProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'cubeViews') {
      const issue = cubeViewsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'operationLaw') {
      const issue = operationLawProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'regroup') {
      const issue = regroupProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'pairSeries') {
      const issue = pairSeriesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'splitProduct') {
      const issue = splitProductProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'unitParts') {
      const issue = unitPartsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalPlace') {
      const issue = decimalPlaceProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalTrack') {
      const issue = decimalTrackProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalPaint') {
      const issue = decimalPaintProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalProof') {
      const issue = decimalProofProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalRewrite') {
      const issue = decimalRewriteProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalCompare') {
      const issue = decimalCompareProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'metricRank') {
      const issue = metricRankProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalShift') {
      const issue = decimalShiftProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'metricChange') {
      const issue = metricChangeProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'bookPrice') {
      const issue = bookPriceProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalApprox') {
      const issue = decimalApproxProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'triangleHeight') {
      const issue = triangleHeightProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'triangleSort') {
      const issue = triangleSortProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'stickTriangle') {
      const issue = stickTriangleProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'braceFrame') {
      const issue = braceFrameProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'polygonFan') {
      const issue = polygonFanProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'joinCorners') {
      const issue = joinCornersProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'triangleAngles') {
      const issue = triangleAnglesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'countTriangles') {
      const issue = countTrianglesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalColumn') {
      const issue = decimalColumnProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalMix') {
      const issue = decimalMixProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'runningScores') {
      const issue = runningScoresProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'shoppingSlip') {
      const issue = shoppingSlipProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'rideRoutes') {
      const issue = rideRoutesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'fallIntervals') {
      const issue = fallIntervalsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'symmetryAxes') {
      const issue = symmetryAxesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'gridMotion') {
      const issue = gridMotionProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'axisDistance') {
      const issue = axisDistanceProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'foldStrip') {
      const issue = foldStripProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'shiftBoard') {
      const issue = shiftBoardProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'movePiece') {
      const issue = movePieceProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'meanPile') {
      const issue = meanPileProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'localWeek') {
      const issue = localWeekProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'stackedBars') {
      const issue = stackedBarsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'lunchTray') {
      const issue = lunchTrayProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'lunchPoll') {
      const issue = lunchPollProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'twoKinds') {
      const issue = twoKindsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'triangleCases') {
      const issue = triangleCasesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'doubleCheck') {
      const issue = doubleCheckProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'rectangleCount') {
      const issue = rectangleCountProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'cashBook') {
      const issue = cashBookProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalPuzzle') {
      const issue = decimalPuzzleProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalProduct') {
      const issue = decimalProductProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'surveyProduct') {
      const issue = surveyProductProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'rateStrip') {
      const issue = rateStripProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tierCost') {
      const issue = tierCostProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'decimalDivide') {
      const issue = decimalDivideProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'cycleStrip') {
      const issue = cycleStripProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'wholePortions') {
      const issue = wholePortionsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'exchangeSheet') {
      const issue = exchangeSheetProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'comparePoints') {
      const issue = comparePointsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'spinDial') {
      const issue = spinDialProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'cardMover') {
      const issue = cardMoverProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'patternBench') {
      const issue = patternBenchProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tryValues') {
      const issue = tryValuesProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'equalPan') {
      const issue = equalPanProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaLetters') {
      const issue = areaLettersProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'growthRows') {
      const issue = growthRowsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'pairGraph') {
      const issue = pairGraphProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'hundredWindow') {
      const issue = hundredWindowProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaTransform') {
      const issue = areaTransformProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaRuler') {
      const issue = areaRulerProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaNumbers') {
      const issue = areaNumbersProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaUnits') {
      const issue = areaUnitsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'baseHeights') {
      const issue = baseHeightsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'measureTrap') {
      const issue = measureTrapProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'latticeArea') {
      const issue = latticeAreaProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaParts') {
      const issue = areaPartsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'areaPaint') {
      const issue = areaPaintProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'stackRows') {
      const issue = stackRowsProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tileProbe') {
      const issue = tileProbeProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'tileStudio') {
      const issue = tileStudioProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'chanceDraw') {
      const issue = chanceDrawProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'sampleLog') {
      const issue = sampleLogProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'chancePaint') {
      const issue = chancePaintProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'chanceTable') {
      const issue = chanceTableProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'diceTrial') {
      const issue = diceTrialProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'planting') {
      const issue = plantingProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), !!part.coupled);
      if (issue) return issue;
    }
    if (part.tool.kind === 'bladeTurn') {
      const issue = bladeTurnProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]), a.parts, i);
      if (issue) return issue;
    }
    if (part.tool.kind === 'paperArea') {
      const issue = paperAreaProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'productLine') {
      const issue = productLineProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'legSquares') {
      const issue = legSquaresProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'product') {
      const issue = productProblem(part.tool, part.blanks, demo, fields[i].map(index => keys[index]));
      if (issue) return issue;
    }
    if (part.tool.kind === 'order') {
      const calc = reduceExpression(part.tool.expression);
      if (!calc || mathText(demo.join('')) !== part.tool.expression + '=' + calc.result) return '脱式示范与算式不符';
      const pair = independentSteps(part.tool.expression);
      const select = part.blanks[0]?.kind === 'choice';
      if (select) {
        const first = calc.rows[0], choices = keys[fields[i][0]];
        const allowed = pair ? [pair.left, pair.right] : [first.line.slice(first.left, first.right)];
        if (allowed.some(v => !choices.includes(v)) || choices.some(v => !allowed.includes(v)))
          return '先算哪一步与题面不符';
      }
      if (part.form) {
        let k = 0;
        const lines = part.form.map(row => row.replaceAll('□', () => expected[k++]).replace(/（[\p{Script=Han}]{1,3}）$/u, ''));
        if (lines.length > calc.lines.length || lines.some((line, i) => line !== '=' + calc.lines.at(i - lines.length)) ||
            fields[i].some(index => keys[index].length !== 1)) return '补齐的脱式与运算步骤不符';
        continue;
      }
      const written = expected.slice(Number(select));
      const answers = written.length === 1 ? [String(calc.result)] : pair && written.length === 2 ? calc.lines.slice(1) : calc.lines;
      if (written.length && (written.length !== answers.length || answers.some((v, j) =>
        written[j] !== v || keys[fields[i][j + Number(select)]].length !== 1))) return '脱式各行或得数与运算顺序不符';
    }
  }
}

export function publicMathLesson<T extends Material>(a: T, script: BookExplanation) {
  if (mathLessonProblem(a, script)) return;
  const { keys: _keys, ...publicPlan } = a;
  return publicPlan;
}
