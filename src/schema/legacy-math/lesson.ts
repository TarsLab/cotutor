/**
 * 为未附随书脚本的旧数学题推演跟学动作和停点，安装旧稿时仍须逐帧核对。
 * 新题由 textbook-stage 直接对照题稿检验动作与揭晓格，不调用这份分派。
 */
import { mathPicture, type MathPart } from '../book-lesson-part.ts';
import type { LessonLayout } from '../book-lesson-layout.ts';
import { calcX, calcY, tileX, barY } from './geometry.ts';
import { layout } from '../book-lesson-layout.ts';
import { tap, swipe } from '../book-lesson-story.ts';
import { fractionDrawing } from './fraction.ts';
import { networkDrawing } from './network.ts';
import { rulerDrawing } from './ruler.ts';
import { rentalDrawing } from './rental.ts';
import { meetingDrawing } from './meeting.ts';
import { wallDrawing } from './wall.ts';
import { tangramDrawing } from './tangram.ts';
import { snipDrawing } from './snip.ts';
import { cornersDrawing } from './corners.ts';
import { angleDrawing } from './angle.ts';
import { compassDrawing, transferDrawing } from './compass.ts';
import { straightDrawing } from './straight.ts';
import { observeDrawing } from './observe.ts';
import { foldDrawing } from './fold.ts';
import { codeDrawing } from './code.ts';
import { weighDrawing } from './weigh.ts';
import { mirrorDrawing } from './mirror.ts';
import { motionDrawing, overlayDrawing } from './motion.ts';
import { paperCutDrawing } from './paper-cut.ts';
import { turnDrawing } from './turn-series.ts';
import { polygonDrawing } from './polygon.ts';
import { mosaicDrawing } from './mosaic.ts';
import { craftDrawing } from './paper-craft.ts';
import { borderDrawing } from './border.ts';
import { perimeterDrawing } from './perimeter.ts';
import { rectangleDrawing } from './rectangle.ts';
import { stepShapeDrawing } from './step-shape.ts';
import { joinShapesDrawing } from './join.ts';
import { areaGridDrawing } from './area-grid.ts';
import { unitGridDrawing } from './unit-grid.ts';
import { tallyDrawing } from './tally.ts';
import { statTableDrawing } from './stat-table.ts';
import { frequencyDrawing } from './frequency.ts';
import { dateSpanDrawing } from './date-span.ts';
import { almanacDrawing } from './almanac.ts';
import { dayClockDrawing } from './day-clock.ts';
import { solarTermsDrawing } from './solar-terms.ts';
import { decimalNameDrawing } from './decimal-name.ts';
import { decimalUnitsDrawing } from './decimal-units.ts';
import { decimalLineDrawing } from './decimal-line.ts';
import { decimalOrderDrawing } from './decimal-order.ts';
import { overlapDrawing } from './overlap.ts';
import { decimalCardsDrawing } from './decimal-cards.ts';
import { studyMapDrawing } from './study-map.ts';
import { partitionDrawing } from './partition.ts';
import { gardenDrawing } from './garden.ts';
import { awardsDrawing } from './awards.ts';
import { vennDrawing } from './venn.ts';
import { integerRingsDrawing } from './integer-rings.ts';
import { sumDrawing } from './place-sum.ts';
import { puzzleDrawing } from './division-puzzle.ts';
import { estimateDrawing, shareUnitsDrawing } from './quotient.ts';
import { divisionDrawing } from './division.ts';
import { longProductDrawing } from './long-product.ts';
import { protractorDrawing } from './protractor.ts';
import { placeValueDrawing } from './place-value.ts';
import { barChartDrawing } from './bar-chart.ts';
import { courierDrawing } from './courier.ts';
import { digitGameDrawing } from './digit-game.ts';
import { integerLineDrawing } from './integer-line.ts';
import { batchScaleDrawing } from './batch-scale.ts';
import { productPuzzleDrawing } from './product-puzzle.ts';
import { latticeDrawing } from './lattice.ts';
import { productPatternDrawing } from './product-pattern.ts';
import { productCardsDrawing } from './product-cards.ts';
import { boundProductDrawing } from './bound-product.ts';
import { basketDrawing } from './basket.ts';
import { quantityDrawing } from './quantity.ts';
import { paceDrawing } from './pace.ts';
import { linePairDrawing } from './line-pair.ts';
import { setSquareDrawing } from './set-square.ts';
import { edgeSortDrawing } from './edge-sort.ts';
import { creaseDrawing } from './crease.ts';
import { quadDrawing } from './quad.ts';
import { shapeHuntDrawing } from './shape-hunt.ts';
import { paperSliceDrawing } from './paper-slice.ts';
import { quadChangeDrawing } from './quad-change.ts';
import { tileAssemblyDrawing } from './tile-assembly.ts';
import { paperBandDrawing } from './paper-band.ts';
import { headingDialDrawing } from './heading-dial.ts';
import { campusMapDrawing } from './campus-map.ts';
import { treasurePlanDrawing } from './treasure-plan.ts';
import { topicTreeDrawing } from './topic-tree.ts';
import { numberWorkshopDrawing } from './number-workshop.ts';
import { zooMapDrawing } from './zoo-map.ts';
import { paperAngleDrawing } from './paper-angle.ts';
import { tunnelDrawing } from './tunnel.ts';
import { cageDrawing } from './cage.ts';
import { cageTableDrawing } from './cage.ts';
import { areaStripDrawing } from './area-strip.ts';
import { sumGridDrawing } from './sum-grid.ts';
import { makeFormulaDrawing } from './make-formula.ts';
import { cubeViewsDrawing } from './cube-views.ts';
import { operationLawDrawing } from './operation-law.ts';
import { regroupDrawing } from './regroup.ts';
import { pairSeriesDrawing } from './pair-series.ts';
import { splitProductDrawing } from './split-product.ts';
import { unitPartsDrawing } from './unit-parts.ts';
import { decimalPlaceDrawing } from './decimal-place.ts';
import { decimalTrackDrawing } from './decimal-track.ts';
import { decimalPaintDrawing } from './decimal-paint.ts';
import { decimalProofDrawing } from './decimal-proof.ts';
import { decimalRewriteDrawing } from './decimal-rewrite.ts';
import { decimalCompareDrawing } from './decimal-compare.ts';
import { metricRankDrawing } from './metric-rank.ts';
import { decimalShiftDrawing } from './decimal-shift.ts';
import { metricChangeDrawing } from './metric-change.ts';
import { bookPriceDrawing } from './book-price.ts';
import { decimalApproxDrawing } from './decimal-approx.ts';
import { triangleHeightDrawing } from './triangle-height.ts';
import { triangleSortDrawing } from './triangle-sort.ts';
import { stickTriangleDrawing } from './stick-triangle.ts';
import { braceFrameDrawing } from './brace-frame.ts';
import { polygonFanDrawing } from './polygon-fan.ts';
import { joinCornersDrawing } from './join-corners.ts';
import { triangleAnglesDrawing } from './triangle-angles.ts';
import { countTrianglesDrawing } from './count-triangles.ts';
import { decimalColumnDrawing } from './decimal-column.ts';
import { decimalMixDrawing } from './decimal-mix.ts';
import { runningScoresDrawing } from './running-scores.ts';
import { shoppingSlipDrawing } from './shopping-slip.ts';
import { rideRoutesDrawing } from './ride-routes.ts';
import { fallIntervalsDrawing } from './fall-intervals.ts';
import { symmetryAxesDrawing } from './symmetry-axes.ts';
import { gridMotionDrawing } from './grid-motion.ts';
import { axisDistanceDrawing } from './axis-distance.ts';
import { foldStripDrawing } from './fold-strip.ts';
import { shiftBoardDrawing } from './shift-board.ts';
import { movePieceDrawing } from './move-piece.ts';
import { meanPileDrawing } from './mean-pile.ts';
import { localWeekDrawing } from './local-week.ts';
import { stackedBarsDrawing } from './stacked-bars.ts';
import { lunchTrayDrawing } from './lunch-tray.ts';
import { lunchPollDrawing } from './lunch-poll.ts';
import { twoKindsDrawing } from './two-kinds.ts';
import { triangleCasesDrawing } from './triangle-cases.ts';
import { doubleCheckDrawing } from './double-check.ts';
import { rectangleCountDrawing } from './rectangle-count.ts';
import { cashBookDrawing } from './cash-book.ts';
import { decimalPuzzleDrawing } from './decimal-puzzle.ts';
import { decimalProductDrawing } from './decimal-product.ts';
import { surveyProductDrawing } from './survey-product.ts';
import { rateStripDrawing } from './rate-strip.ts';
import { tierCostDrawing } from './tier-cost.ts';
import { decimalDivideDrawing } from './decimal-divide.ts';
import { cycleStripDrawing } from './cycle-strip.ts';
import { wholePortionsDrawing } from './whole-portions.ts';
import { exchangeSheetDrawing } from './exchange-sheet.ts';
import { comparePointsDrawing } from './compare-points.ts';
import { spinDialDrawing } from './spin-dial.ts';
import { cardMoverDrawing } from './card-mover.ts';
import { patternBenchDrawing } from './pattern-bench.ts';
import { tryValuesDrawing } from './try-values.ts';
import { equalPanDrawing } from './equal-pan.ts';
import { areaLettersDrawing } from './area-letters.ts';
import { growthRowsDrawing } from './growth-rows.ts';
import { pairGraphDrawing } from './pair-graph.ts';
import { hundredWindowDrawing } from './hundred-window.ts';
import { areaTransformDrawing } from './area-transform.ts';
import { areaRulerDrawing } from './area-ruler.ts';
import { areaNumbersDrawing } from './area-numbers.ts';
import { areaUnitsDrawing } from './area-units.ts';
import { baseHeightsDrawing } from './base-heights.ts';
import { measureTrapDrawing } from './measure-trap.ts';
import { latticeAreaDrawing } from './lattice-area.ts';
import { areaPartsDrawing } from './area-parts.ts';
import { areaPaintDrawing } from './area-paint.ts';
import { stackRowsDrawing } from './stack-rows.ts';
import { tileProbeDrawing } from './tile-probe.ts';
import { tileStudioDrawing } from './tile-studio.ts';
import { chanceDrawDrawing } from './chance-draw.ts';
import { sampleLogDrawing } from './sample-log.ts';
import { chancePaintDrawing } from './chance-paint.ts';
import { chanceTableDrawing } from './chance-table.ts';
import { diceTrialDrawing } from './dice-trial.ts';
import { plantingDrawing } from './planting.ts';
import { bladeTurnDrawing } from './blade-turn.ts';
import { paperAreaDrawing } from './paper-area.ts';
import { productLineDrawing } from './product-line.ts';
import { legSquaresDrawing } from './leg-squares.ts';
import { productDrawing } from './product.ts';
import { reduceExpression } from './order.ts';

export function mathDrawing(part: MathPart): LessonLayout {
  const { tool, lines } = part;
  const picture = mathPicture(part);
  const { graph } = picture;
  const drawing = layout(picture);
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
      if (tool.listen) return { ...drawing, frames: [...drawing.frames, { phase: 'fill', demo: lines }],
        pictureFor: rows => mathPicture(part, rows[0].speech) };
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
