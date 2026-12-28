/**
 * 随书数学课按小问选教具，观察段允许没有答格。一问对应一组，格按孩子解题顺序排列。
 * 此文件只含公开题面和布局，作答依据由编稿器另行检查，舞台不需要加载参考解法。
 */
import type { z } from 'zod';
import type { mathPart } from './book-math-lesson-source.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { layout } from './book-lesson-layout.ts';
import { tap, swipe } from './book-lesson-story.ts';
import { fractionDrawing, shadeCount } from './book-math-fraction.ts';
import { networkDrawing, markedLinks, type Links } from './book-math-network.ts';
import { rulerDrawing, segmentLength } from './book-math-ruler.ts';
import { rentalDrawing, fleetMark } from './book-math-rental.ts';
import { meetingDrawing, tripMark } from './book-math-meeting.ts';
import { wallDrawing, brickMark } from './book-math-wall.ts';
import { tangramDrawing } from './book-math-tangram.ts';
import { snipDrawing, cutMark } from './book-math-snip.ts';
import { cornersDrawing, tagMark } from './book-math-corners.ts';
import { angleDrawing, angleMark } from './book-math-angle.ts';
import { compassDrawing, transferDrawing, strideMark } from './book-math-compass.ts';
import { straightDrawing, traceMark } from './book-math-straight.ts';
import { observeDrawing } from './book-math-observe.ts';
import { foldDrawing, faceRead } from './book-math-fold.ts';
import { longDigits } from './book-math-calculator.ts';
import { codeDrawing, serialRead } from './book-math-code.ts';
import { weighDrawing } from './book-math-weigh.ts';
import { mirrorDrawing } from './book-math-mirror.ts';
import { motionDrawing, overlayDrawing } from './book-math-motion.ts';
import { paperCutDrawing } from './book-math-paper-cut.ts';
import { turnDrawing } from './book-math-turn-series.ts';
import { polygonDrawing, outlineMark } from './book-math-polygon.ts';
import { mosaicDrawing, tileMark } from './book-math-mosaic.ts';
import { craftDrawing } from './book-math-paper-craft.ts';
import { borderDrawing, paintMark } from './book-math-border.ts';
import { perimeterDrawing } from './book-math-perimeter.ts';
import { rectangleDrawing } from './book-math-rectangle.ts';
import { stepShapeDrawing } from './book-math-step-shape.ts';
import { joinShapesDrawing } from './book-math-join.ts';
import { areaGridDrawing } from './book-math-area-grid.ts';
import { unitGridDrawing } from './book-math-unit-grid.ts';
import { tallyDrawing } from './book-math-tally.ts';
import { statTableDrawing } from './book-math-stat-table.ts';
import { frequencyDrawing } from './book-math-frequency.ts';
import { dateSpanDrawing } from './book-math-date-span.ts';
import { almanacDrawing } from './book-math-almanac.ts';
import { dayClockDrawing } from './book-math-day-clock.ts';
import { solarTermsDrawing } from './book-math-solar-terms.ts';
import { decimalNameDrawing } from './book-math-decimal-name.ts';
import { decimalUnitsDrawing } from './book-math-decimal-units.ts';
import { decimalLineDrawing } from './book-math-decimal-line.ts';
import { decimalOrderDrawing } from './book-math-decimal-order.ts';
import { overlapDrawing } from './book-math-overlap.ts';
import { decimalCardsDrawing } from './book-math-decimal-cards.ts';
import { studyMapDrawing } from './book-math-study-map.ts';
import { partitionDrawing, dividerMark } from './book-math-partition.ts';
import { gardenDrawing } from './book-math-garden.ts';
import { awardsDrawing } from './book-math-awards.ts';
import { vennDrawing, memberMark } from './book-math-venn.ts';
import { integerRingsDrawing, integerMark } from './book-math-integer-rings.ts';
import { sumDrawing } from './book-math-place-sum.ts';
import { puzzleDrawing } from './book-math-division-puzzle.ts';
import { estimateDrawing, shareUnitsDrawing } from './book-math-quotient.ts';
import { divisionDrawing } from './book-math-division.ts';
import { longProductDrawing } from './book-math-long-product.ts';
import { protractorDrawing, rayMark } from './book-math-protractor.ts';
import { placeValueDrawing, placeMark } from './book-math-place-value.ts';
import { barChartDrawing, barMark } from './book-math-bar-chart.ts';
import { courierDrawing, commandMark } from './book-math-courier.ts';
import { digitGameDrawing, dealMark } from './book-math-digit-game.ts';
import { integerLineDrawing } from './book-math-integer-line.ts';
import { batchScaleDrawing } from './book-math-batch-scale.ts';
import { productPuzzleDrawing } from './book-math-product-puzzle.ts';
import { latticeDrawing } from './book-math-lattice.ts';
import { productPatternDrawing } from './book-math-product-pattern.ts';
import { productCardsDrawing, cardMaximumMark } from './book-math-product-cards.ts';
import { boundProductDrawing } from './book-math-bound-product.ts';
import { basketDrawing, basketMark } from './book-math-basket.ts';
import { quantityDrawing, termMark } from './book-math-quantity.ts';
import { paceDrawing } from './book-math-pace.ts';
import { linePairDrawing, pairPlotMark } from './book-math-line-pair.ts';
import { setSquareDrawing, setLineMark } from './book-math-set-square.ts';
import { edgeSortDrawing, edgeGroupsMark } from './book-math-edge-sort.ts';
import { creaseDrawing } from './book-math-crease.ts';
import { quadDrawing } from './book-math-quad.ts';
import { shapeHuntDrawing, shapeLoopsMark } from './book-math-shape-hunt.ts';
import { paperSliceDrawing, sliceLinesMark } from './book-math-paper-slice.ts';
import { quadChangeDrawing } from './book-math-quad-change.ts';
import { tileAssemblyDrawing, assemblyMark } from './book-math-tile-assembly.ts';
import { paperBandDrawing } from './book-math-paper-band.ts';
import { headingDialDrawing } from './book-math-heading-dial.ts';
import { campusMapDrawing } from './book-math-campus-map.ts';
import { treasurePlanDrawing, landmarksMark } from './book-math-treasure-plan.ts';
import { topicTreeDrawing } from './book-math-topic-tree.ts';
import { numberWorkshopDrawing, ownNumberMark } from './book-math-number-workshop.ts';
import { zooMapDrawing, zooTripMark } from './book-math-zoo-map.ts';
import { paperAngleDrawing, paperArcMark } from './book-math-paper-angle.ts';
import { tunnelDrawing } from './book-math-tunnel.ts';
import { cageDrawing, legPairsMark } from './book-math-cage.ts';
import { cageTableDrawing } from './book-math-cage.ts';
import { areaStripDrawing } from './book-math-area-strip.ts';
import { sumGridDrawing, sumGroupsMark } from './book-math-sum-grid.ts';
import { makeFormulaDrawing, formulaKeysMark } from './book-math-make-formula.ts';
import { cubeViewsDrawing, cubeMarksMark } from './book-math-cube-views.ts';
import { operationLawDrawing } from './book-math-operation-law.ts';
import { regroupDrawing } from './book-math-regroup.ts';
import { pairSeriesDrawing } from './book-math-pair-series.ts';
import { splitProductDrawing, factorCutMark } from './book-math-split-product.ts';
import { letterMark } from './book-math-letters.ts';
import { decimalKeysMark } from './book-math-decimal-keys.ts';
import { unitPartsDrawing } from './book-math-unit-parts.ts';
import { decimalPlaceDrawing } from './book-math-decimal-place.ts';
import { decimalTrackDrawing, scalePointsMark } from './book-math-decimal-track.ts';
import { decimalPaintDrawing, decimalFillMark } from './book-math-decimal-paint.ts';
import { decimalProofDrawing } from './book-math-decimal-proof.ts';
import { decimalRewriteDrawing } from './book-math-decimal-rewrite.ts';
import { decimalCompareDrawing } from './book-math-decimal-compare.ts';
import { metricRankDrawing, rankCardsMark } from './book-math-metric-rank.ts';
import { decimalShiftDrawing } from './book-math-decimal-shift.ts';
import { metricChangeDrawing } from './book-math-metric-change.ts';
import { bookPriceDrawing } from './book-math-book-price.ts';
import { decimalApproxDrawing } from './book-math-decimal-approx.ts';
import { triangleHeightDrawing, altitudeMark } from './book-math-triangle-height.ts';
import { triangleSortDrawing } from './book-math-triangle-sort.ts';
import { stickTriangleDrawing } from './book-math-stick-triangle.ts';
import { braceFrameDrawing } from './book-math-brace-frame.ts';
import { polygonFanDrawing, diagonalsMark } from './book-math-polygon-fan.ts';
import { joinCornersDrawing } from './book-math-join-corners.ts';
import { triangleAnglesDrawing } from './book-math-triangle-angles.ts';
import { countTrianglesDrawing } from './book-math-count-triangles.ts';
import { decimalColumnDrawing, columnSeatMark } from './book-math-decimal-column.ts';
import { decimalMixDrawing } from './book-math-decimal-mix.ts';
import { runningScoresDrawing } from './book-math-running-scores.ts';
import { shoppingSlipDrawing } from './book-math-shopping-slip.ts';
import { rideRoutesDrawing } from './book-math-ride-routes.ts';
import { fallIntervalsDrawing } from './book-math-fall-intervals.ts';
import { symmetryAxesDrawing, axisMarksMark } from './book-math-symmetry-axes.ts';
import { gridMotionDrawing, latticeTraceMark } from './book-math-grid-motion.ts';
import { axisDistanceDrawing } from './book-math-axis-distance.ts';
import { foldStripDrawing } from './book-math-fold-strip.ts';
import { shiftBoardDrawing, shiftPathMark } from './book-math-shift-board.ts';
import { movePieceDrawing } from './book-math-move-piece.ts';
import { meanPileDrawing, pourMovesMark } from './book-math-mean-pile.ts';
import { localWeekDrawing } from './book-math-local-week.ts';
import { stackedBarsDrawing } from './book-math-stacked-bars.ts';
import { lunchTrayDrawing, lunchCodesMark } from './book-math-lunch-tray.ts';
import { lunchPollDrawing } from './book-math-lunch-poll.ts';
import { twoKindsDrawing } from './book-math-two-kinds.ts';
import { triangleCasesDrawing } from './book-math-triangle-cases.ts';
import { doubleCheckDrawing } from './book-math-double-check.ts';
import { rectangleCountDrawing } from './book-math-rectangle-count.ts';
import { cashBookDrawing } from './book-math-cash-book.ts';
import { decimalPuzzleDrawing } from './book-math-decimal-puzzle.ts';
import { decimalProductDrawing } from './book-math-decimal-product.ts';
import { surveyProductDrawing } from './book-math-survey-product.ts';
import { rateStripDrawing } from './book-math-rate-strip.ts';
import { tierCostDrawing } from './book-math-tier-cost.ts';
import { decimalDivideDrawing } from './book-math-decimal-divide.ts';
import { cycleStripDrawing } from './book-math-cycle-strip.ts';
import { wholePortionsDrawing } from './book-math-whole-portions.ts';
import { exchangeSheetDrawing } from './book-math-exchange-sheet.ts';
import { comparePointsDrawing } from './book-math-compare-points.ts';
import { spinDialDrawing } from './book-math-spin-dial.ts';
import { cardMoverDrawing } from './book-math-card-mover.ts';
import { patternBenchDrawing, patternTilesMark } from './book-math-pattern-bench.ts';
import { tryValuesDrawing } from './book-math-try-values.ts';
import { equalPanDrawing } from './book-math-equal-pan.ts';
import { areaLettersDrawing } from './book-math-area-letters.ts';
import { growthRowsDrawing } from './book-math-growth-rows.ts';
import { pairGraphDrawing } from './book-math-pair-graph.ts';
import { hundredWindowDrawing, windowNumbersMark } from './book-math-hundred-window.ts';
import { areaTransformDrawing } from './book-math-area-transform.ts';
import { areaRulerDrawing, rulerFootMark } from './book-math-area-ruler.ts';
import { areaNumbersDrawing } from './book-math-area-numbers.ts';
import { areaUnitsDrawing } from './book-math-area-units.ts';
import { baseHeightsDrawing } from './book-math-base-heights.ts';
import { measureTrapDrawing } from './book-math-measure-trap.ts';
import { latticeAreaDrawing, latticePathMark } from './book-math-lattice-area.ts';
import { areaPartsDrawing } from './book-math-area-parts.ts';
import { areaPaintDrawing, paintedAreaMark } from './book-math-area-paint.ts';
import { stackRowsDrawing } from './book-math-stack-rows.ts';
import { tileProbeDrawing } from './book-math-tile-probe.ts';
import { tileStudioDrawing, tileDraftMark } from './book-math-tile-studio.ts';
import { chanceDrawDrawing } from './book-math-chance-draw.ts';
import { sampleLogDrawing, trialMarksMark } from './book-math-sample-log.ts';
import { chancePaintDrawing, chanceFillMark } from './book-math-chance-paint.ts';
import { chanceTableDrawing } from './book-math-chance-table.ts';
import { diceTrialDrawing, rollPaperMark } from './book-math-dice-trial.ts';
import { plantingDrawing, treeRowMark } from './book-math-planting.ts';
import { bladeTurnDrawing, bladeInkMark } from './book-math-blade-turn.ts';
import { paperAreaDrawing } from './book-math-paper-area.ts';
import { productLineDrawing } from './book-math-product-line.ts';
import { legSquaresDrawing } from './book-math-leg-squares.ts';
import { productDrawing } from './book-math-product.ts';
import { reduceExpression } from './book-math-order.ts';

export type MathPart = z.infer<typeof mathPart>;
export type MathTool = MathPart['tool'];
export type MathBlank = MathPart['blanks'][number];
export type MathPicture = { kind: 'mathLesson'; tool: MathTool; graph?: Links; piece?: Extract<MathBlank, { kind:'shade' }>['shape'] };
export function mathRows(parts: MathPart[]) {
  return parts.filter(part => part.blanks.length);
}
export function mathMapping(parts: MathPart[], printed: string[]) {
  let slot = 0;
  const fields = parts.map(part => part.blanks.map(() => slot++));
  return { fields, groups: fields.filter(row => row.length).map(row => row.length), printed: printed.length };
}
export const calcPitch = (n: number) => Math.min(62, 650 / n);
export const calcX = (i: number, n: number) => 400 + (i - (n - 1) / 2) * calcPitch(n);
export const calcY = (i: number, rows: number) => 170 + (i - rows / 2) * Math.min(93, 252 / rows);
export const tileX = (index: number, size: number) => 400 + (index - (size - 1) / 2) * (740 / size);
export const barY = (i: number, n: number) => 170 + (i - (n - 1) / 2) * 94;

export function mathDrawing({ tool, lines, blanks }: MathPart): LessonLayout {
  const marks = blanks.find(b => b.kind === 'shade');
  const graph = tool.kind === 'network' && blanks[0]?.kind === 'links' ? blanks[0] : undefined;
  const drawing = layout({ kind: 'mathLesson', tool, ...(marks ? { piece: marks.shape } : {}), ...(graph ? { graph } : {}) });
  switch (tool.kind) {
    case 'network':
      if (graph) networkDrawing(graph, drawing);
      break;
    case 'compass':
      compassDrawing(tool, drawing);
      break;
    case 'transfer':
      transferDrawing(tool, drawing);
      break;
    case 'rental':
      rentalDrawing(tool,drawing);
      break;
    case 'meeting':
      meetingDrawing(tool,drawing);
      break;
    case 'wall':
      wallDrawing(tool,drawing);
      break;
    case 'tangram':
      tangramDrawing(tool,drawing);
      break;
    case 'snip':
      snipDrawing(tool,drawing);
      break;
    case 'corners':
      cornersDrawing(tool, drawing);
      break;
    case 'angle':
      angleDrawing(tool, drawing);
      break;
    case 'straight':
      straightDrawing(tool, drawing);
      break;
    case 'observe':
      observeDrawing(tool, drawing);
      break;
    case 'fold':
      foldDrawing(tool, drawing);
      break;
    case 'code':
      codeDrawing(tool, drawing);
      break;
    case 'dial': case 'boat':
      weighDrawing(tool, drawing);
      break;
    case 'ruler':
      rulerDrawing(tool, drawing);
      break;
    case 'fraction':
      fractionDrawing(tool, drawing);
      break;
    case 'shareUnits':
      shareUnitsDrawing(tool, drawing);
      break;
    case 'estimateDivision':
      estimateDrawing(tool, drawing);
      break;
    case 'mirror':
      mirrorDrawing(tool, drawing);
      break;
    case 'motion':
      motionDrawing(tool, drawing);
      break;
    case 'overlay':
      overlayDrawing(tool, drawing);
      break;
    case 'paperCut':
      paperCutDrawing(tool, drawing);
      break;
    case 'turnSeries':
      turnDrawing(tool, drawing);
      break;
    case 'polygon':
      polygonDrawing(tool, drawing);
      break;
    case 'mosaic':
      mosaicDrawing(tool, drawing);
      break;
    case 'paperCraft':
      craftDrawing(tool, drawing);
      break;
    case 'border':
      borderDrawing(tool, drawing);
      break;
    case 'perimeter':
      perimeterDrawing(tool, drawing);
      break;
    case 'rectangle':
      rectangleDrawing(tool, drawing);
      break;
    case 'stepShape':
      stepShapeDrawing(tool, drawing);
      break;
    case 'joinShapes':
      joinShapesDrawing(tool, drawing);
      break;
    case 'areaGrid':
      areaGridDrawing(tool, drawing);
      break;
    case 'unitGrid':
      unitGridDrawing(tool, drawing);
      break;
    case 'tally':
      tallyDrawing(tool, drawing);
      break;
    case 'statTable':
      statTableDrawing(tool, drawing);
      break;
    case 'frequency':
      frequencyDrawing(tool, drawing);
      break;
    case 'dateSpan':
      dateSpanDrawing(tool, drawing);
      break;
    case 'almanac':
      almanacDrawing(tool, drawing);
      break;
    case 'dayClock':
      dayClockDrawing(tool, drawing);
      break;
    case 'solarTerms':
      solarTermsDrawing(tool, drawing);
      break;
    case 'decimalName':
      decimalNameDrawing(tool, drawing);
      break;
    case 'decimalUnits':
      decimalUnitsDrawing(tool, drawing);
      break;
    case 'decimalLine':
      decimalLineDrawing(tool, drawing);
      break;
    case 'decimalOrder':
      decimalOrderDrawing(tool, drawing);
      break;
    case 'overlap':
      overlapDrawing(tool, drawing);
      break;
    case 'decimalCards':
      decimalCardsDrawing(tool, drawing);
      break;
    case 'studyMap':
      studyMapDrawing(tool, drawing);
      break;
    case 'partition':
      partitionDrawing(tool, drawing);
      break;
    case 'garden':
      gardenDrawing(tool, drawing);
      break;
    case 'awards':
      awardsDrawing(tool, drawing);
      break;
    case 'venn':
      vennDrawing(tool, drawing);
      break;
    case 'integerRings':
      integerRingsDrawing(tool, drawing);
      break;
    case 'placeSum':
      sumDrawing(tool, drawing);
      break;
    case 'divisionPuzzle':
      puzzleDrawing(tool, drawing);
      break;
    case 'longDivision':
      divisionDrawing(tool, drawing);
      break;
    case 'longProduct':
      longProductDrawing(tool, drawing);
      break;
    case 'protractor':
      protractorDrawing(tool, drawing);
      break;
    case 'placeValue':
      placeValueDrawing(tool, drawing);
      // 听数题的公开题面只有表宽。进入跟学后，才从这一问的首句还原示范。
      if(tool.listen) return { ...drawing, frames:[...drawing.frames,{phase:'fill',demo:lines}],
        pictureFor:rows=>({kind:'mathLesson',tool:{kind:'placeValue',mode:'写数',reading:rows[0].speech.replace(/。$/,'')}}) };
      break;
    case 'barChart':
      barChartDrawing(tool, drawing);
      break;
    case 'courier':
      courierDrawing(tool, drawing);
      break;
    case 'digitGame':
      digitGameDrawing(tool, drawing);
      break;
    case 'integerLine':
      integerLineDrawing(tool, drawing);
      break;
    case 'batchScale':
      batchScaleDrawing(tool, drawing);
      break;
    case 'productPuzzle':
      productPuzzleDrawing(tool, drawing);
      break;
    case 'lattice':
      latticeDrawing(tool, drawing);
      break;
    case 'productPattern':
      productPatternDrawing(tool, drawing);
      break;
    case 'productCards':
      productCardsDrawing(tool, drawing);
      break;
    case 'boundProduct':
      boundProductDrawing(tool, drawing);
      break;
    case 'basket':
      basketDrawing(tool, drawing);
      break;
    case 'quantity':
      quantityDrawing(tool, drawing);
      break;
    case 'pace':
      paceDrawing(tool, drawing);
      break;
    case 'linePair':
      linePairDrawing(tool, drawing);
      break;
    case 'setSquare':
      setSquareDrawing(tool, drawing);
      break;
    case 'edgeSort':
      edgeSortDrawing(tool, drawing);
      break;
    case 'crease':
      creaseDrawing(tool, drawing);
      break;
    case 'quad':
      quadDrawing(tool, drawing);
      break;
    case 'shapeHunt':
      shapeHuntDrawing(tool, drawing);
      break;
    case 'paperSlice':
      paperSliceDrawing(tool, drawing);
      break;
    case 'quadChange':
      quadChangeDrawing(tool, drawing);
      break;
    case 'tileAssembly':
      tileAssemblyDrawing(tool, drawing);
      break;
    case 'paperBand':
      paperBandDrawing(tool, drawing);
      break;
    case 'headingDial':
      headingDialDrawing(tool, drawing);
      break;
    case 'campusMap':
      campusMapDrawing(tool, drawing);
      break;
    case 'treasurePlan':
      treasurePlanDrawing(tool, drawing);
      break;
    case 'topicTree':
      topicTreeDrawing(tool, drawing);
      break;
    case 'numberWorkshop':
      numberWorkshopDrawing(tool, drawing);
      break;
    case 'zooMap':
      zooMapDrawing(tool, drawing);
      break;
    case 'paperAngle':
      paperAngleDrawing(tool, drawing);
      break;
    case 'tunnel':
      tunnelDrawing(tool, drawing);
      break;
    case 'cage':
      cageDrawing(tool, drawing);
      break;
    case 'cageTable':
      cageTableDrawing(tool, drawing);
      break;
    case 'areaStrip':
      areaStripDrawing(tool, drawing);
      break;
    case 'sumGrid':
      sumGridDrawing(tool, drawing);
      break;
    case 'makeFormula':
      makeFormulaDrawing(tool, drawing);
      break;
    case 'cubeViews':
      cubeViewsDrawing(tool, drawing);
      break;
    case 'operationLaw':
      operationLawDrawing(tool, drawing);
      break;
    case 'regroup':
      regroupDrawing(tool, drawing);
      break;
    case 'pairSeries':
      pairSeriesDrawing(tool, drawing);
      break;
    case 'splitProduct':
      splitProductDrawing(tool, drawing);
      break;
    case 'unitParts':
      unitPartsDrawing(tool, drawing);
      break;
    case 'decimalPlace':
      decimalPlaceDrawing(tool, drawing);
      break;
    case 'decimalTrack':
      decimalTrackDrawing(tool, drawing);
      break;
    case 'decimalPaint':
      decimalPaintDrawing(tool, drawing);
      break;
    case 'decimalProof':
      decimalProofDrawing(tool, drawing);
      break;
    case 'decimalRewrite':
      decimalRewriteDrawing(tool, drawing);
      break;
    case 'decimalCompare':
      decimalCompareDrawing(tool, drawing);
      break;
    case 'metricRank':
      metricRankDrawing(tool, drawing);
      break;
    case 'decimalShift':
      decimalShiftDrawing(tool, drawing);
      break;
    case 'metricChange':
      metricChangeDrawing(tool, drawing);
      break;
    case 'bookPrice':
      bookPriceDrawing(tool, drawing);
      break;
    case 'decimalApprox':
      decimalApproxDrawing(tool, drawing);
      break;
    case 'triangleHeight':
      triangleHeightDrawing(tool, drawing);
      break;
    case 'triangleSort':
      triangleSortDrawing(tool, drawing);
      break;
    case 'stickTriangle':
      stickTriangleDrawing(tool, drawing);
      break;
    case 'braceFrame':
      braceFrameDrawing(tool, drawing);
      break;
    case 'polygonFan':
      polygonFanDrawing(tool, drawing);
      break;
    case 'joinCorners':
      joinCornersDrawing(tool, drawing);
      break;
    case 'triangleAngles':
      triangleAnglesDrawing(tool, drawing);
      break;
    case 'countTriangles':
      countTrianglesDrawing(tool, drawing);
      break;
    case 'decimalColumn':
      decimalColumnDrawing(tool, drawing);
      break;
    case 'decimalMix':
      decimalMixDrawing(tool, drawing);
      break;
    case 'runningScores':
      runningScoresDrawing(tool, drawing);
      break;
    case 'shoppingSlip':
      shoppingSlipDrawing(tool, drawing);
      break;
    case 'rideRoutes':
      rideRoutesDrawing(tool, drawing);
      break;
    case 'fallIntervals':
      fallIntervalsDrawing(tool, drawing);
      break;
    case 'symmetryAxes':
      symmetryAxesDrawing(tool, drawing);
      break;
    case 'gridMotion':
      gridMotionDrawing(tool, drawing);
      break;
    case 'axisDistance':
      axisDistanceDrawing(tool, drawing);
      break;
    case 'foldStrip':
      foldStripDrawing(tool, drawing);
      break;
    case 'shiftBoard':
      shiftBoardDrawing(tool, drawing);
      break;
    case 'movePiece':
      movePieceDrawing(tool, drawing);
      break;
    case 'meanPile':
      meanPileDrawing(tool, drawing);
      break;
    case 'localWeek':
      localWeekDrawing(tool, drawing);
      break;
    case 'stackedBars':
      stackedBarsDrawing(tool, drawing);
      break;
    case 'lunchTray':
      lunchTrayDrawing(tool, drawing);
      break;
    case 'lunchPoll':
      lunchPollDrawing(tool, drawing);
      break;
    case 'twoKinds':
      twoKindsDrawing(tool, drawing);
      break;
    case 'triangleCases':
      triangleCasesDrawing(tool, drawing);
      break;
    case 'doubleCheck':
      doubleCheckDrawing(tool, drawing);
      break;
    case 'rectangleCount':
      rectangleCountDrawing(tool, drawing);
      break;
    case 'cashBook':
      cashBookDrawing(tool, drawing);
      break;
    case 'decimalPuzzle':
      decimalPuzzleDrawing(tool, drawing);
      break;
    case 'decimalProduct':
      decimalProductDrawing(tool, drawing);
      break;
    case 'surveyProduct':
      surveyProductDrawing(tool, drawing);
      break;
    case 'rateStrip':
      rateStripDrawing(tool, drawing);
      break;
    case 'tierCost':
      tierCostDrawing(tool, drawing);
      break;
    case 'decimalDivide':
      decimalDivideDrawing(tool, drawing);
      break;
    case 'cycleStrip':
      cycleStripDrawing(tool, drawing);
      break;
    case 'wholePortions':
      wholePortionsDrawing(tool, drawing);
      break;
    case 'exchangeSheet':
      exchangeSheetDrawing(tool, drawing);
      break;
    case 'comparePoints':
      comparePointsDrawing(tool, drawing);
      break;
    case 'spinDial':
      spinDialDrawing(tool, drawing);
      break;
    case 'cardMover':
      cardMoverDrawing(tool, drawing);
      break;
    case 'patternBench':
      patternBenchDrawing(tool, drawing);
      break;
    case 'tryValues':
      tryValuesDrawing(tool, drawing);
      break;
    case 'equalPan':
      equalPanDrawing(tool, drawing);
      break;
    case 'areaLetters':
      areaLettersDrawing(tool, drawing);
      break;
    case 'growthRows':
      growthRowsDrawing(tool, drawing);
      break;
    case 'pairGraph':
      pairGraphDrawing(tool, drawing);
      break;
    case 'hundredWindow':
      hundredWindowDrawing(tool, drawing);
      break;
    case 'areaTransform':
      areaTransformDrawing(tool, drawing);
      break;
    case 'areaRuler':
      areaRulerDrawing(tool, drawing);
      break;
    case 'areaNumbers':
      areaNumbersDrawing(tool, drawing);
      break;
    case 'areaUnits':
      areaUnitsDrawing(tool, drawing);
      break;
    case 'baseHeights':
      baseHeightsDrawing(tool, drawing);
      break;
    case 'measureTrap':
      measureTrapDrawing(tool, drawing);
      break;
    case 'latticeArea':
      latticeAreaDrawing(tool, drawing);
      break;
    case 'areaParts':
      areaPartsDrawing(tool, drawing);
      break;
    case 'areaPaint':
      areaPaintDrawing(tool, drawing);
      break;
    case 'stackRows':
      stackRowsDrawing(tool, drawing);
      break;
    case 'tileProbe':
      tileProbeDrawing(tool, drawing);
      break;
    case 'tileStudio':
      tileStudioDrawing(tool, drawing);
      break;
    case 'chanceDraw':
      chanceDrawDrawing(tool, drawing);
      break;
    case 'sampleLog':
      sampleLogDrawing(tool, drawing);
      break;
    case 'chancePaint':
      chancePaintDrawing(tool, drawing);
      break;
    case 'chanceTable':
      chanceTableDrawing(tool, drawing);
      break;
    case 'diceTrial':
      diceTrialDrawing(tool, drawing);
      break;
    case 'planting':
      plantingDrawing(tool, drawing);
      break;
    case 'bladeTurn':
      bladeTurnDrawing(tool, drawing);
      break;
    case 'paperArea':
      paperAreaDrawing(tool, drawing);
      break;
    case 'productLine':
      productLineDrawing(tool, drawing);
      break;
    case 'legSquares':
      legSquaresDrawing(tool, drawing);
      break;
    case 'product':
      productDrawing(tool, drawing);
      break;
    case 'order': {
      const { rows } = reduceExpression(tool.expression)!;
      rows.forEach(({ line, op }, i) => drawing.add('ready', tap(calcX(op, line.length), calcY(i, rows.length))));
      break;
    }
    case 'tiles':
      tool.items.forEach((_, i) => drawing.add('ready', tap(tileX(i, tool.items.length), 167)));
      break;
    case 'bars':
      tool.rows.forEach(({ blocks }, i) => {
        const y = barY(i, tool.rows.length);
        const end = 160 + blocks.reduce((s, b) => s + b.width, 0) * .6;
        drawing.add('group', swipe([165, y], [end, y]));
      });
      break;
  }
  drawing.show(lines);
  return drawing;
}

/** 选项只保存从一开始的序号，手写笔迹必须走识图，不能被误当作点选。 */
type Option = Extract<MathBlank, { kind:'choice' }>;
export function mathSelections(ink: [number, number][][], choices: string[], many = false) {
  if (ink.length > (many ? choices.length : 1)) return [];
  const selected = new Set<number>();
  for (const stroke of ink) {
    if (stroke.length !== 1) return [];
    const [i, y] = stroke[0];
    if (!Number.isInteger(i) || y !== 0 || i < 1 || i > choices.length || selected.has(i)) return [];
    selected.add(i);
  }
  return choices.filter((_, index) => selected.has(index + 1));
}
export function mathChoice(ink: [number, number][][], choices: string[], many = false) {
  return mathSelections(ink, choices, many).join('、') || undefined;
}
// 按题面顺序保存多选，先点哪个都可以。再点同一项只撤回这一项。
export function toggleChoice(blank: Option, ink: [number, number][][], index: number): [number, number][][] {
  const selected = mathSelections(ink, blank.choices, blank.many);
  return blank.choices.flatMap((label, i) =>
    (i === index ? !selected.includes(label) : blank.many && selected.includes(label)) ? [[[i + 1, 0] as [number, number]]] : []);
}

/** 只有这四种笔迹要转写，其余格按各自的操作记录在本机读取。 */
export const localMathBlank = (blank: MathBlank) =>
  blank.kind !== 'digits' && blank.kind !== 'expression' && blank.kind !== 'text' && blank.kind !== 'fraction';
/** 循环小数展开时，孩子只填数字。省略号由答卷提供，回到原页、读给老师和示范时都要保留。 */
export function mathPrintedText(blank: MathBlank, value: string) {
  return blank.kind === 'decimalKeys' && blank.mode === '原样' && blank.suffix === '…' ? value + '…' : value;
}
export function mathMark(blank: MathBlank, strokes: [number, number][][]) {
  if (blank.kind === 'outline') return outlineMark(blank, strokes);
  if (blank.kind === 'mosaicTiles') return tileMark(blank, strokes);
  if (blank.kind === 'paint') return paintMark(blank, strokes);
  if (blank.kind === 'dividers') return dividerMark(blank, strokes);
  if (blank.kind === 'members') return memberMark(blank, strokes);
  if (blank.kind === 'integers') return integerMark(blank, strokes);
  if (blank.kind === 'strides') return strideMark(blank, strokes);
  if (blank.kind === 'fleet') return fleetMark(blank, strokes);
  if (blank.kind === 'trip') return tripMark(blank, strokes);
  if (blank.kind === 'bricks') return brickMark(blank, strokes);
  if (blank.kind === 'cut') return cutMark(strokes);
  if (blank.kind === 'tags') return tagMark(blank, strokes);
  if (blank.kind === 'placeKeys') return placeMark(blank, strokes);
  if (blank.kind === 'cardMaximum') return cardMaximumMark(blank.cards,strokes);
  if (blank.kind === 'baskets') return basketMark(blank.columns,strokes);
  if (blank.kind === 'terms') return termMark(blank.family,strokes);
  if (blank.kind === 'pairPlot') return pairPlotMark(strokes);
  if (blank.kind === 'setLine') return setLineMark(blank.mode,strokes);
  if (blank.kind === 'edgeGroups') return edgeGroupsMark(blank.size,blank.paint,strokes);
  if (blank.kind === 'shapeLoops') return shapeLoopsMark(blank,strokes);
  if (blank.kind === 'sliceLines') return sliceLinesMark(blank.task,strokes);
  if (blank.kind === 'assembly') return assemblyMark(blank.count,strokes);
  if (blank.kind === 'landmarks') return landmarksMark(blank.mode,strokes);
  if (blank.kind === 'ownNumber') return ownNumberMark(blank.mode,strokes);
  if (blank.kind === 'zooTrip') return zooTripMark(blank.mode,strokes);
  if (blank.kind === 'paperArc') return paperArcMark(blank.mode,strokes);
  if (blank.kind === 'legPairs') return legPairsMark(blank,strokes);
  if (blank.kind === 'sumGroups') return sumGroupsMark(blank,strokes);
  if (blank.kind === 'formulaKeys') return formulaKeysMark(blank,strokes);
  if (blank.kind === 'cubeMarks') return cubeMarksMark(blank,strokes);
  if (blank.kind === 'factorCut') return factorCutMark(blank,strokes);
  if (blank.kind==='letterKeys') return letterMark(blank,strokes);
  if (blank.kind==='decimalKeys') return decimalKeysMark(blank.mode,strokes);
  if (blank.kind === 'scalePoints') return scalePointsMark(blank,strokes);
  if (blank.kind === 'decimalFill') return decimalFillMark(blank.view,strokes);
  if (blank.kind === 'rankCards') return rankCardsMark(blank,strokes);
  if (blank.kind === 'altitude') return altitudeMark(blank,strokes);
  if (blank.kind === 'diagonals') return diagonalsMark(blank,strokes);
  if (blank.kind === 'columnSeat') return columnSeatMark(blank,strokes);
  if (blank.kind === 'axisMarks') return axisMarksMark(blank,strokes);
  if (blank.kind === 'latticeTrace') return latticeTraceMark(blank,strokes);
  if (blank.kind === 'shiftPath') return shiftPathMark(blank,strokes);
  if (blank.kind === 'pourMoves') return pourMovesMark(blank,strokes);
  if (blank.kind === 'lunchCodes') return lunchCodesMark(blank,strokes);
  if (blank.kind === 'patternTiles') return patternTilesMark(blank,strokes);
  if (blank.kind === 'windowNumbers') return windowNumbersMark(blank,strokes);
  if (blank.kind === 'rulerFoot') return rulerFootMark(blank,strokes);
  if (blank.kind === 'latticePath') return latticePathMark(blank,strokes);
  if (blank.kind === 'paintedArea') return paintedAreaMark(blank,strokes);
  if (blank.kind === 'tileDraft') return tileDraftMark(blank,strokes);
  if (blank.kind === 'trialMarks') return trialMarksMark(blank,strokes);
  if (blank.kind === 'chanceFill') return chanceFillMark(blank,strokes);
  if (blank.kind === 'rollPaper') return rollPaperMark(blank,strokes);
  if (blank.kind === 'treeRow') return treeRowMark(blank,strokes);
  if (blank.kind === 'bladeInk') return bladeInkMark(blank,strokes);
  if (blank.kind === 'deal') return dealMark(strokes);
  if (blank.kind === 'commands') return commandMark(strokes);
  if (blank.kind === 'barHeights') return barMark(blank, strokes);
  if (blank.kind === 'ray') return rayMark(blank, strokes);
  if (blank.kind === 'angles') return angleMark(blank, strokes);
  if (blank.kind === 'trace') return traceMark(blank, strokes);
  if (blank.kind === 'faces') return faceRead(strokes);
  if (blank.kind === 'longDigits') return longDigits(strokes);
  if (blank.kind === 'serial') return serialRead(blank.places, strokes);
  if (blank.kind === 'links') return markedLinks(blank, strokes);
  if (blank.kind === 'segment') return segmentLength(blank.limit, strokes);
  if (blank.kind === 'choice') return mathChoice(strokes, blank.choices, blank.many);
  if (blank.kind === 'shade') return shadeCount(blank, strokes);
}
