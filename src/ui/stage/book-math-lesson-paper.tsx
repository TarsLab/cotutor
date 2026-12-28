/** 数学独立作答只排原题、题图和空格。跟学用过的路线、图中结果和老师的示范都不搬到答卷。 */
import { ProductPuzzlePaper } from './book-math-product-puzzle.tsx';
import { LatticePaper } from './book-math-lattice.tsx';
import { BoundPreview } from './book-math-bound-product.tsx';
import { LongProductPaper } from './book-math-long-product-paper.tsx';
import { byDigit, productDraft, longProductWork } from '../../schema/book-math-long-product.ts';
import { ProtractorLab } from './book-math-protractor.tsx';
import { PlaceValueLab } from './book-math-place-value.tsx';
import { drawnSource } from '../../schema/book-math-bar-chart.ts';
import { useEffect, useState } from 'react';
import type { GridVoice } from './book-grid-voice.ts';
import { longPairs } from '../../schema/book-math-network.ts';
import { NumberWheel } from './book-math-number-wheel.tsx';
import { PaceLab } from './book-math-pace.tsx';
import { LinePairLab } from './book-math-line-pair.tsx';
import { SetSquareLab } from './book-math-set-square.tsx';
import { EdgeSortLab } from './book-math-edge-sort.tsx';
import { QuadChangeLab } from './book-math-quad-change.tsx';
import { PaperBandLab } from './book-math-paper-band.tsx';
import { HeadingDialLab } from './book-math-heading-dial.tsx';
import { CampusMapLab } from './book-math-campus-map.tsx';
import { TopicTreeLab } from './book-math-topic-tree.tsx';
import { QuadLab } from './book-math-quad.tsx';
import { CreasePreview } from './book-math-crease.tsx';
import { ShapeHuntLab } from './book-math-shape-hunt.tsx';
import { PaperSliceLab } from './book-math-paper-slice.tsx';
import { TileAssemblyLab } from './book-math-tile-assembly.tsx';
import { TreasurePlanLab } from './book-math-treasure-plan.tsx';
import { NumberWorkshopLab } from './book-math-number-workshop.tsx';
import { ZooMapLab } from './book-math-zoo-map.tsx';
import { PaperAngleLab } from './book-math-paper-angle.tsx';
import { TunnelLab } from './book-math-tunnel.tsx';
import { CageLab, CageTablePaper } from './book-math-cage.tsx';
import { AreaStripLab } from './book-math-area-strip.tsx';
import { SumGridLab } from './book-math-sum-grid.tsx';
import { MakeFormulaLab } from './book-math-make-formula.tsx';
import { CubeViewsLab, CubeQuestionLab } from './book-math-cube-views.tsx';
import { LawExamplePaper, DecimalExamplePreview } from './book-math-operation-law.tsx';
import { PairCards } from './book-math-regroup.tsx';
import { SplitProductLab } from './book-math-split-product.tsx';
import { LetterKeys } from './book-math-letter-keys.tsx';
import { DecimalKeys } from './book-math-decimal-keys.tsx';
import { DecimalTrackLab } from './book-math-decimal-track.tsx';
import { DecimalPaintLab } from './book-math-decimal-paint.tsx';
import { MetricRankLab, RankList } from './book-math-metric-rank.tsx';
import { DecimalShiftLab } from './book-math-decimal-shift.tsx';
import { TriangleHeightLab } from './book-math-triangle-height.tsx';
import { TriangleSortLab } from './book-math-triangle-sort.tsx';
import { StickTriangleLab } from './book-math-stick-triangle.tsx';
import { BraceFrameLab } from './book-math-brace-frame.tsx';
import { PolygonFanLab } from './book-math-polygon-fan.tsx';
import { JoinCornersLab } from './book-math-join-corners.tsx';
import { CountTrianglesLab } from './book-math-count-triangles.tsx';
import { RateStripLab } from './book-math-rate-strip.tsx';
import { TierCostLab } from './book-math-tier-cost.tsx';
import { DecimalDivideLab } from './book-math-decimal-divide.tsx';
import { WholePortionsLab } from './book-math-whole-portions.tsx';
import { ExchangeSheetLab } from './book-math-exchange-sheet.tsx';
import { ComparePointsLab } from './book-math-compare-points.tsx';
import { SpinDialLab } from './book-math-spin-dial.tsx';
import { CardMoverLab } from './book-math-card-mover.tsx';
import { TryValuesLab } from './book-math-try-values.tsx';
import { EqualPanLab } from './book-math-equal-pan.tsx';
import { AreaLettersLab } from './book-math-area-letters.tsx';
import { GrowthRowsLab } from './book-math-growth-rows.tsx';
import { PairGraphLab } from './book-math-pair-graph.tsx';
import { AreaTransformLab } from './book-math-area-transform.tsx';
import { AreaNumbersLab } from './book-math-area-numbers.tsx';
import { AreaUnitsLab } from './book-math-area-units.tsx';
import { BaseHeightsLab } from './book-math-base-heights.tsx';
import { MeasureTrapLab } from './book-math-measure-trap.tsx';
import { AreaPartsLab } from './book-math-area-parts.tsx';
import { StackRowsLab } from './book-math-stack-rows.tsx';
import { TileProbeLab } from './book-math-tile-probe.tsx';
import { ChanceDrawLab } from './book-math-chance-draw.tsx';
import { ChanceTableLab } from './book-math-chance-table.tsx';
import { PaperAreaLab } from './book-math-paper-area.tsx';
import { ProductLineLab } from './book-math-product-line.tsx';
import { LegSquaresLab } from './book-math-leg-squares.tsx';
import { SurveyProductLab } from './book-math-survey-product.tsx';
import { DecimalProductLab, DotPaper } from './book-math-decimal-product.tsx';
import { DecimalColumnLab, DecimalVerify } from './book-math-decimal-column.tsx';
import { RideRoutesLab } from './book-math-ride-routes.tsx';
import { FallIntervalsLab } from './book-math-fall-intervals.tsx';
import { SymmetryAxesLab } from './book-math-symmetry-axes.tsx';
import { GridMotionLab } from './book-math-grid-motion.tsx';
import { AxisDistanceLab } from './book-math-axis-distance.tsx';
import { FoldStripLab } from './book-math-fold-strip.tsx';
import { ShiftBoardLab } from './book-math-shift-board.tsx';
import { MovePieceLab } from './book-math-move-piece.tsx';
import { MeanPileLab } from './book-math-mean-pile.tsx';
import { LocalWeekLab } from './book-math-local-week.tsx';
import { StackedBarsLab } from './book-math-stacked-bars.tsx';
import { LunchTrayLab } from './book-math-lunch-tray.tsx';
import { LunchPollLab } from './book-math-lunch-poll.tsx';
import { TwoKindsLab } from './book-math-two-kinds.tsx';
import { TriangleCasesLab } from './book-math-triangle-cases.tsx';
import { RectangleCountLab } from './book-math-rectangle-count.tsx';
import { CashBookLab } from './book-math-cash-book.tsx';
import { DecimalPuzzleLab } from './book-math-decimal-puzzle.tsx';
import { PatternBenchLab } from './book-math-pattern-bench.tsx';
import { HundredWindowLab } from './book-math-hundred-window.tsx';
import { AreaRulerLab, TrapPicker } from './book-math-area-ruler.tsx';
import { LatticeAreaLab } from './book-math-lattice-area.tsx';
import { AreaPaintLab } from './book-math-area-paint.tsx';
import { TileStudioLab } from './book-math-tile-studio.tsx';
import { SampleLogLab } from './book-math-sample-log.tsx';
import { ChancePaintLab } from './book-math-chance-paint.tsx';
import { DiceTrialLab } from './book-math-dice-trial.tsx';
import { PlantingLab } from './book-math-planting.tsx';
import { BladeTurnLab } from './book-math-blade-turn.tsx';
import { QuantityLab } from './book-math-quantity.tsx';
import { BasketLab } from './book-math-basket.tsx';
import { ProductCardsLab } from './book-math-product-cards.tsx';
import { DigitGameLab } from './book-math-digit-game.tsx';
import { CourierLab } from './book-math-courier.tsx';
import { BarChartLab, CatalogLab } from './book-math-bar-chart.tsx';
import { CompassLab } from './book-math-compass.tsx';
import { OutlinePaper } from './book-math-polygon.tsx';
import { MosaicPaper } from './book-math-mosaic.tsx';
import { BorderPaper } from './book-math-border.tsx';
import { DividersPaper } from './book-math-partition.tsx';
import { MembersPaper, VennLab } from './book-math-venn.tsx';
import { IntegersPaper, JoinedRings } from './book-math-integer-rings.tsx';
import { StridePaper } from './book-math-transfer.tsx';
import { FleetPaper } from './book-math-rental.tsx';
import { TripPaper } from './book-math-meeting.tsx';
import { WallPaper } from './book-math-wall.tsx';
import { TangramLab } from './book-math-tangram.tsx';
import { CutPaper } from './book-math-snip.tsx';
import { TagsPaper } from './book-math-corners.tsx';
import { AnglePaper } from './book-math-angle-paper.tsx';
import { TracePaper } from './book-math-straight.tsx';
import { ObserveLab } from './book-math-observe.tsx';
import { FoldPaper } from './book-math-fold.tsx';
import { Calculator, LongDigits } from './book-math-calculator.tsx';
import { CodePaper } from './book-math-code.tsx';
import { NetworkPaper } from './book-math-network.tsx';
import { RulerPaper } from './book-math-ruler.tsx';
import { ShadePaper } from './book-math-pieces.tsx';
import { MirrorLab } from './book-math-mirror.tsx';
import { OverlayPaper } from './book-math-motion.tsx';
import { CutoutLab } from './book-math-paper-cut.tsx';
import { TurnPaper } from './book-math-turn-series.tsx';
import { CraftLab } from './book-math-paper-craft.tsx';
import { PerimeterLab } from './book-math-perimeter.tsx';
import { RectangleLab } from './book-math-rectangle.tsx';
import { StepShapeLab } from './book-math-step-shape.tsx';
import { JoinShapesLab } from './book-math-join.tsx';
import { AreaGridLab } from './book-math-area-grid.tsx';
import { UnitGridLab } from './book-math-unit-grid.tsx';
import { TallyLab } from './book-math-tally.tsx';
import { StatFields, StatSource, StatTableLab } from './book-math-stat-table.tsx';
import { binNames } from '../../schema/book-math-frequency.ts';
import { FrequencyLab } from './book-math-frequency.tsx';
import { DateSpanLab } from './book-math-date-span.tsx';
import { DayClockLab } from './book-math-day-clock.tsx';
import { SolarTermsLab } from './book-math-solar-terms.tsx';
import { DecimalUnitsLab } from './book-math-decimal-units.tsx';
import { BatchScaleLab } from './book-math-batch-scale.tsx';
import { IntegerLineLab } from './book-math-integer-line.tsx';
import { DecimalLineLab } from './book-math-decimal-line.tsx';
import { DecimalOrderLab } from './book-math-decimal-order.tsx';
import { OverlapLab } from './book-math-overlap.tsx';
import { DecimalCardsLab } from './book-math-decimal-cards.tsx';
import { GardenLab } from './book-math-garden.tsx';
import { AwardsLab } from './book-math-awards.tsx';
import { PlaceSumPaper } from './book-math-place-sum.tsx';
import { DivisionPaper, PuzzlePaper } from './book-math-division-paper.tsx';
import { ProductPaper } from './book-math-product-paper.tsx';
import { divisionDraft, divisionWork } from '../../schema/book-math-division.ts';
import { lessonExtras } from '../../schema/book-squares.ts';
import { localMathBlank, mathRows, mathSelections, toggleChoice, type MathPart, type MathBlank, type MathTool } from '../../schema/book-math-options.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import type { BookInk } from '../../schema/index.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import './book-math-lesson.css';

// 逐问答卷的落笔方式由本题工具决定。普通答卷无需加载竖式演算、位数和逐问选项规则。
export function paperFields(plan: MathLessonPlan, groups: string[][]) {
  const maths = mathRows(plan.parts);
  const actions = new Set(maths.flatMap((p, g) => p.blanks.flatMap((b, i) => localMathBlank(b) ? [groups[g][i]] : [])));
  const draft = (g: number) => divisionDraft(maths[g]?.tool) || productDraft(maths[g]?.tool);
  function digit(g: number, i: number) {
    const part = maths[g], tool = part?.tool;
    return tool?.kind === 'divisionPuzzle' || tool?.kind === 'longDivision' && tool.paper === 'digits' && i < divisionWork(tool).fields.length ||
      tool?.kind === 'longProduct' && byDigit(tool) && i < longProductWork(tool).fields.length + Number(tool.paper === 'align') ||
      tool?.kind === 'product' && tool.paper === 'digits' &&
      i < String(tool.a * tool.b).length - (tool.prefill ?? 0);
  }
  return { actions, draft, digit };
}

type Ink = BookInk['ink'];
interface Props extends PaperImage {
  plan: MathLessonPlan; zone: string; voice?: GridVoice;
  groups: string[][];
  field(group: number, index: number): React.ReactNode;
  draft(group: number): React.ReactNode;
  disabled: boolean;
  at(id: string): Ink;
  change(id: string, ink: Ink): void;
  note(id: string, ink: Ink): void;
}

/** 用原书的上下排法显示分数。线和字都是卷面图元，老师看到的交卷图也有分数线。 */
function Formula({ text }: { text: string }) {
  return <>{text.split(/(\d+\/[1-9]\d*)/).map((token, i) => {
    if (i % 2 === 0) return token;
    const [a, b] = token.split('/'), w = Math.max(a.length, b.length) * 14 + 8;
    return <svg key={i} className="bk-math-ratio" role="img" aria-label={b + '分之' + a}
      viewBox={'0 0 ' + w + ' 54'} textAnchor="middle" fill="#193f50" fontSize="22">
      <text x={w/2} y="21">{a}</text>
      <path d={'M0 27H' + w} stroke="#193f50" strokeWidth="1.6"/>
      <text x={w/2} y="50">{b}</text>
    </svg>;
  })}</>;
}

/** 保留原书行间的等号、括号等印刷内容，数字格、运算符和末行的单位分别存笔。 */
function Working({ rows, field }: { rows: string[]; field(index: number): React.ReactNode }) {
  let index = 0;
  return <div className="bk-math-form">{rows.map((row, i) => <div key={i}>
    {row.split('□').map((label, j) => <span key={j}>{j > 0 && field(index++)}{label}</span>)}
  </div>)}</div>;
}

function Listen({zone,start,voice,disabled}:{zone:string;start:number;voice?:GridVoice;disabled:boolean}) {
  const [playing,play]=useState(false);
  useEffect(()=>()=>voice?.endNumber(),[voice]);
  return <div className="bk-math-options">
    {voice&&<button type="button" disabled={disabled||playing} onClick={()=>{
      play(true);
      void voice.listenNumber(zone,start).finally(()=>play(false));
    }}>{playing?'听一听…':'听老师读数'}</button>}
    <small>也可以请家人照书读</small>
  </div>;
}

// 窄屏要给浮动的交卷按钮让位，避免挡住图的一角或一整列输入。
const sideRoom = new Set<MathTool['kind']>([
  'rateStrip', 'tierCost', 'decimalDivide', 'wholePortions', 'exchangeSheet', 'comparePoints', 'spinDial', 'cardMover', 'tryValues', 'equalPan', 'areaLetters', 'growthRows', 'pairGraph', 'areaTransform', 'areaNumbers', 'areaUnits', 'baseHeights', 'measureTrap', 'areaParts', 'stackRows', 'tileProbe', 'chanceDraw', 'chanceTable', 'paperArea', 'productLine', 'legSquares', 'decimalProduct', 'pace', 'areaStrip', 'linePair', 'setSquare', 'edgeSort', 'quadChange', 'paperBand', 'headingDial', 'campusMap',
  'topicTree', 'quad', 'crease', 'shapeHunt', 'paperSlice', 'tileAssembly', 'treasurePlan',
  'numberWorkshop', 'zooMap', 'paperAngle', 'tunnel', 'cage', 'cageTable', 'sumGrid', 'makeFormula', 'cubeViews', 'operationLaw', 'regroup', 'pairSeries', 'splitProduct', 'decimalTrack', 'decimalPaint', 'metricRank', 'runningScores', 'decimalShift', 'triangleHeight', 'triangleSort', 'stickTriangle', 'braceFrame', 'polygonFan', 'joinCorners', 'countTriangles', 'decimalColumn', 'rideRoutes', 'fallIntervals', 'symmetryAxes', 'gridMotion', 'axisDistance', 'foldStrip', 'shiftBoard', 'movePiece', 'meanPile', 'localWeek', 'stackedBars', 'lunchTray', 'lunchPoll', 'twoKinds', 'triangleCases', 'rectangleCount', 'cashBook', 'decimalPuzzle', 'patternBench', 'hundredWindow', 'areaRuler', 'latticeArea', 'areaPaint', 'tileStudio', 'sampleLog', 'chancePaint', 'diceTrial', 'planting', 'bladeTurn', 'quantity', 'basket',
  'productCards', 'digitGame', 'courier', 'barChart', 'placeValue', 'protractor', 'productPuzzle',
  'lattice', 'boundProduct', 'longProduct', 'integerRings', 'venn', 'awards', 'statTable', 'tally',
  'frequency', 'dateSpan', 'dayClock', 'solarTerms', 'decimalUnits', 'batchScale', 'integerLine',
  'decimalLine', 'decimalOrder', 'overlap', 'decimalCards', 'rental',
]);
function needsSideRoom({ tool, blanks, calculator }: MathPart) {
  return calculator || sideRoom.has(tool.kind) || tool.kind === 'overlay' && tool.turn ||
    blanks.some(b => b.kind === 'letterKeys' || b.kind === 'decimalKeys' || b.kind === 'outline' || b.kind === 'longDigits' || b.kind === 'links' && (longPairs(b) || b.rule === 'match' && b.unique));
}

// 这些原笔由上方的整件教具写入，通用答格不再为它们添空白输入框。
const writtenByTool = new Set<MathBlank['kind']>([
  'legPairs', 'paperArc', 'zooTrip', 'ownNumber', 'landmarks', 'assembly', 'sliceLines', 'shapeLoops',
  'edgeGroups', 'setLine', 'pairPlot', 'sumGroups', 'formulaKeys', 'cubeMarks', 'factorCut', 'scalePoints', 'decimalFill', 'rankCards', 'altitude', 'diagonals', 'columnSeat', 'axisMarks', 'latticeTrace', 'shiftPath', 'pourMoves', 'lunchCodes', 'patternTiles', 'windowNumbers', 'rulerFoot', 'latticePath', 'paintedArea', 'tileDraft', 'trialMarks', 'chanceFill', 'rollPaper', 'treeRow', 'bladeInk', 'terms', 'baskets', 'cardMaximum', 'deal', 'commands',
  'barHeights', 'ray', 'segment', 'faces',
]);

export function MathLessonPaper({ zone, plan, groups, field, draft, disabled, at, change, note, crop, sy, voice }: Props) {
  const [typing,setTyping]=useState('');
  const rows = mathRows(plan.parts);
  return <div className="bk-lesson-stem bk-math-paper"
    data-side-room={rows.some(needsSideRoom) || undefined}>
    {rows.map((part, group) => <section key={group} data-group={group} className="bk-paper-row">
      <div className="bk-math-prompt">
        {rows.length > 1 && <span className="bk-math-index">{group + 1}</span>}
        <span><Formula text={part.prompt}/></span>
      </div>
      {part.crop && (part.tool.kind === 'statTable' && part.tool.from !== undefined ?
        <StatSource tool={part.tool}><PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/></StatSource> :
        <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>)}
      {part.tool.kind === 'placeValue' && part.tool.listen &&
        <Listen zone={zone} start={plan.starts[plan.parts.indexOf(part)]} voice={voice} disabled={disabled}/>}
      {part.tool.kind === 'rateStrip' && <RateStripLab tool={part.tool}/>}
      {part.tool.kind === 'tierCost' && <TierCostLab tool={part.tool}/>}
      {part.tool.kind === 'decimalDivide' && <DecimalDivideLab tool={part.tool}/>}
      {part.tool.kind === 'wholePortions' && <WholePortionsLab tool={part.tool}/>}
      {part.tool.kind === 'exchangeSheet' && <ExchangeSheetLab tool={part.tool} input={groups[group].map(id=>at(id))}/>}
      {part.tool.kind === 'comparePoints' && <ComparePointsLab tool={part.tool}/>}
      {part.tool.kind === 'spinDial' && <SpinDialLab tool={part.tool} field={part.blanks[0]} id={groups[group][0]}
        disabled={disabled} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'cardMover' && <CardMoverLab tool={part.tool}/>}
      {part.tool.kind === 'tryValues' && <TryValuesLab tool={part.tool} field={part.blanks[0]} input={at(groups[group][0])}/>}
      {part.tool.kind === 'equalPan' && <EqualPanLab tool={part.tool}/>}
      {part.tool.kind === 'areaLetters' && <AreaLettersLab tool={part.tool}/>}
      {part.tool.kind === 'growthRows' && <GrowthRowsLab tool={part.tool}/>}
      {part.tool.kind === 'pairGraph' && <PairGraphLab tool={part.tool}/>}
      {part.tool.kind === 'areaTransform' && <AreaTransformLab tool={part.tool}/>}
      {part.tool.kind === 'areaNumbers' && <AreaNumbersLab tool={part.tool}/>}
      {part.tool.kind === 'areaUnits' && <AreaUnitsLab tool={part.tool}/>}
      {part.tool.kind === 'baseHeights' && <BaseHeightsLab tool={part.tool}/>}
      {part.tool.kind === 'measureTrap' && <MeasureTrapLab input={groups[group].map(id=>at(id))}/>}
      {part.tool.kind === 'areaParts' && <AreaPartsLab tool={part.tool}/>}
      {part.tool.kind === 'stackRows' && <StackRowsLab tool={part.tool}/>}
      {part.tool.kind === 'tileProbe' && <TileProbeLab tool={part.tool}/>}
      {part.tool.kind === 'chanceDraw' && <ChanceDrawLab tool={part.tool}/>}
      {part.tool.kind === 'chanceTable' && <ChanceTableLab tool={part.tool} ids={groups[group]} {...{at,change,disabled}}/>}
      {part.tool.kind === 'paperArea' && <PaperAreaLab tool={part.tool} disabled={disabled} id={lessonExtras(zone,group)[2]}
        ink={at(lessonExtras(zone,group)[2])} onChange={v=>note(lessonExtras(zone,group)[2],v)}/>}
      {part.tool.kind === 'productLine' && <ProductLineLab tool={part.tool}/>}
      {part.tool.kind === 'legSquares' && <LegSquaresLab tool={part.tool}/>}
      {part.tool.kind === 'surveyProduct' && <SurveyProductLab tool={part.tool} input={groups[group].map(id=>at(id))}/>}
      {part.tool.kind === 'decimalProduct' && (part.tool.work || part.tool.mode === '变倍' || part.tool.mode === '验算') &&
        <DecimalProductLab tool={part.tool} input={groups[group].map(id=>at(id))}/>}
      {part.tool.kind === 'placeValue' && <PlaceValueLab tool={part.tool} blanks={part.blanks}
        ids={groups[group]} {...{ disabled, at, change }}/> }
      {part.tool.kind === 'placeValue' && part.tool.round && <div className="bk-math-fields">
        <div className="bk-math-field"><span>约是</span>{field(group,1)}<span>{part.tool.round===4?'万':'亿'}</span></div>
      </div>}
      {part.tool.kind === 'placeValue' && part.tool.wheel &&
        <NumberWheel disabled={disabled} size={String(part.tool.n).length} ink={at(lessonExtras(zone,group)[2])}
          onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'boundProduct' && <BoundPreview tool={part.tool}
        first={at(groups[group][0])} second={at(groups[group][1])}/>}
      {part.tool.kind === 'pace' && <PaceLab tool={part.tool} disabled={disabled}
        ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'linePair' && <LinePairLab tool={part.tool} disabled={disabled}
        id={part.tool.mode==='自画'?groups[group][0]:undefined}
        ink={at(part.tool.mode==='自画'?groups[group][0]:lessonExtras(zone,group)[2])}
        onChange={ink=>part.tool.kind==='linePair'&&part.tool.mode==='自画'?change(groups[group][0],ink):note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'setSquare' && <SetSquareLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'edgeSort' && <EdgeSortLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'quadChange' && <QuadChangeLab tool={part.tool}/>}
      {part.tool.kind === 'paperBand' && <PaperBandLab tool={part.tool}/>}
      {part.tool.kind === 'headingDial' && part.blanks[0]?.kind==='choice' &&
        <HeadingDialLab tool={part.tool} blank={part.blanks[0]} ink={at(groups[group][0])} disabled={disabled}
          choose={i=>{const b=part.blanks[0];if(b.kind==='choice')change(groups[group][0],toggleChoice(b,at(groups[group][0]),i));}}/>}
      {part.tool.kind === 'campusMap' && part.blanks[0]?.kind==='choice' &&
        <CampusMapLab tool={part.tool} blank={part.blanks[0]} ink={at(groups[group][0])} disabled={disabled}
          choose={i=>{const b=part.blanks[0];if(b.kind==='choice')change(groups[group][0],toggleChoice(b,at(groups[group][0]),i));}}/>}
      {part.tool.kind === 'quad' && <QuadLab tool={part.tool}/>}
      {part.tool.kind === 'crease' && <CreasePreview tool={part.tool} ink={groups[group].map(at)}/>}
      {part.tool.kind === 'shapeHunt' && <ShapeHuntLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'paperSlice' && <PaperSliceLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'tileAssembly' && <TileAssemblyLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'treasurePlan' && <TreasurePlanLab tool={part.tool} disabled={disabled} at={at}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'numberWorkshop' && <NumberWorkshopLab tool={part.tool} ids={groups[group]}
        table={groups[rows.findIndex(r=>r.tool.kind==='numberWorkshop'&&r.tool.mode==='举数')]}
        {...{ disabled, at, change }}/> }
      {part.tool.kind === 'zooMap' && <ZooMapLab tool={part.tool} ids={groups[group]} {...{ disabled, at, change }}/> }
      {part.tool.kind === 'paperAngle' && <PaperAngleLab tool={part.tool} id={groups[group][0]} ink={at(groups[group][0])}
        disabled={disabled} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'tunnel' && <TunnelLab disabled={disabled}
        ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'cage' && <CageLab tool={part.tool} id={groups[group][0]} ink={at(groups[group][0])}
        disabled={disabled} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'areaStrip' && <AreaStripLab tool={part.tool} disabled={disabled}
        ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'sumGrid' && <SumGridLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'makeFormula' && <MakeFormulaLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'cubeViews' && part.tool.mode==='出题' ?
        <CubeQuestionLab tool={part.tool} ids={groups[group]} blanks={part.blanks} {...{at,change,disabled}}/> :
        part.tool.kind === 'cubeViews' && <CubeViewsLab tool={part.tool} disabled={disabled} field={part.blanks[0]}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'splitProduct' && <SplitProductLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'decimalTrack' && <DecimalTrackLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'decimalPaint' && <DecimalPaintLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'metricRank' && <MetricRankLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'decimalShift' && <DecimalShiftLab tool={part.tool}/>}
      {part.tool.kind === 'triangleHeight' && <TriangleHeightLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'triangleSort' && part.blanks[0]?.kind==='choice' &&
        <TriangleSortLab tool={part.tool} blank={part.blanks[0]} disabled={disabled}
          id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'stickTriangle' && <StickTriangleLab tool={part.tool}/>}
      {part.tool.kind === 'braceFrame' && <BraceFrameLab tool={part.tool}/>}
      {part.tool.kind === 'polygonFan' && <PolygonFanLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'joinCorners' && <JoinCornersLab tool={part.tool}/>}
      {part.tool.kind === 'countTriangles' && <CountTrianglesLab tool={part.tool}/>}
      {part.tool.kind === 'decimalColumn' && part.tool.arrange && <DecimalColumnLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'rideRoutes' && <RideRoutesLab tool={part.tool} disabled={disabled}
        ids={groups[group]} at={at} change={change}/>}
      {part.tool.kind === 'fallIntervals' && <FallIntervalsLab tool={part.tool}/>}
      {part.tool.kind === 'symmetryAxes' && <SymmetryAxesLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'gridMotion' && part.tool.freeSheet && <details style={{width:'100%',maxWidth:670}}>
        <summary data-paper-nav style={{lineHeight:'46px',cursor:'pointer'}}>自由画方格纸（另存，不计入练习）</summary>
        <GridMotionLab tool={part.tool} free disabled={disabled} id={lessonExtras(zone,group)[2]}
          ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>
      </details>}
      {part.tool.kind === 'gridMotion' && <GridMotionLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'axisDistance' && <AxisDistanceLab tool={part.tool}/>}
      {part.tool.kind === 'foldStrip' && <FoldStripLab tool={part.tool}/>}
      {part.tool.kind === 'shiftBoard' && <ShiftBoardLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'movePiece' && <MovePieceLab tool={part.tool}/>}
      {part.tool.kind === 'meanPile' && part.tool.mode==='分一分' && <MeanPileLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'localWeek' && <LocalWeekLab disabled={disabled}
        ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'stackedBars' && <StackedBarsLab tool={part.tool}/>}
      {part.tool.kind === 'lunchTray' && <LunchTrayLab tool={part.tool} disabled={disabled}
        id={part.tool.mode==='配餐'?groups[group][0]:undefined}
        ink={at(part.tool.mode==='配餐'?groups[group][0]:lessonExtras(zone,group)[2])}
        onChange={ink=>part.tool.kind==='lunchTray'&&part.tool.mode==='配餐'?change(groups[group][0],ink):note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'lunchPoll' && <LunchPollLab tool={part.tool} disabled={disabled}
        ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'twoKinds' && <TwoKindsLab tool={part.tool} disabled={disabled}
        ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'triangleCases' && <TriangleCasesLab tool={part.tool}/>}
      {part.tool.kind === 'rectangleCount' && <RectangleCountLab tool={part.tool}/>}
      {part.tool.kind === 'cashBook' && <CashBookLab tool={part.tool} disabled={disabled}
        ids={groups[group]} at={at} change={change} previous={rows[group-1]?.tool.kind==='cashBook'?groups[group-1]:undefined}/>}
      {part.tool.kind === 'decimalPuzzle' && <DecimalPuzzleLab tool={part.tool} disabled={disabled}
        ids={groups[group]} at={at} change={change}/>}
      {part.tool.kind === 'patternBench' && <PatternBenchLab tool={part.tool} disabled={disabled}
        id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'hundredWindow' && <HundredWindowLab id={groups[group][0]} tool={part.tool} disabled={disabled}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'areaRuler' && part.tool.identify && part.blanks[0]?.kind==='choice' &&
        <TrapPicker tool={part.tool} selected={mathSelections(at(groups[group][0]),part.blanks[0].choices,true)}
          pick={disabled?undefined:i=>{
            const b=part.blanks[0],cell=groups[group][0];
            if(b.kind==='choice')change(cell,toggleChoice(b,at(cell),i));
          }}/>}
      {part.tool.kind === 'areaRuler' && !part.tool.identify && <AreaRulerLab tool={part.tool} disabled={disabled} id={groups[group][0]}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'latticeArea' && <LatticeAreaLab tool={part.tool} disabled={disabled} id={groups[group][0]}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'areaPaint' && <AreaPaintLab tool={part.tool} disabled={disabled} id={groups[group][0]}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'tileStudio' && <TileStudioLab tool={part.tool} disabled={disabled} id={groups[group][0]}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'sampleLog' && <SampleLogLab tool={part.tool} ids={groups[group]} {...{at,change,disabled}}/>}
      {part.tool.kind === 'chancePaint' && <ChancePaintLab tool={part.tool} id={groups[group][0]} disabled={disabled}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'diceTrial' && <DiceTrialLab tool={part.tool} ids={groups[group]} {...{disabled,at,change}}/>}
      {part.tool.kind === 'planting' && <PlantingLab tool={part.tool} blanks={part.blanks} ids={groups[group]} {...{disabled,at,change}}/>}
      {part.tool.kind === 'bladeTurn' && <BladeTurnLab tool={part.tool} {...{disabled,groups,group,at,change}}/>}
      {part.tool.kind === 'quantity' && <QuantityLab tool={part.tool} id={groups[group][0]}
        disabled={disabled} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'basket' && <BasketLab tool={part.tool} id={groups[group][0]}
        disabled={disabled} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'productCards' && <ProductCardsLab tool={part.tool} id={groups[group][0]}
        disabled={disabled} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'digitGame' && <DigitGameLab id={groups[group][0]}
        disabled={disabled} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/> }
      {part.tool.kind === 'courier' && <CourierLab tool={part.tool} id={groups[group][0]}
        disabled={disabled} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/> }
      {part.tool.kind === 'barChart' && (part.tool.ask==='查表'?<CatalogLab tool={part.tool}/>:
        <BarChartLab tool={part.tool} id={groups[group][0]}
        copied={part.tool.catalog&&part.tool.ask==='作图'?rows[group-1].blanks.map((b,k)=>
          b.kind==='choice'?mathSelections(at(groups[group-1][k]),b.choices)[0]:undefined):undefined}
        source={drawnSource(rows,group)} groups={groups}
        paper={lessonExtras(zone,group)[2]} {...{ disabled, at, change, note }}/>) }
      {part.tool.kind === 'protractor' && <ProtractorLab tool={part.tool}
        id={part.blanks[0]?.kind==='ray'?groups[group][0]:undefined}
        disabled={disabled} ink={part.blanks[0]?.kind==='ray'?at(groups[group][0]):[]}
        onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'mirror' && <MirrorLab tool={part.tool}/>}
      {part.tool.kind === 'overlay' && part.blanks[0]?.kind==='choice' &&
        <OverlayPaper tool={part.tool} blank={part.blanks[0]} disabled={disabled}
          id={groups[group][0]} ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'paperCut' && <CutoutLab tool={part.tool}/>}
      {part.tool.kind === 'turnSeries' && part.blanks[0]?.kind==='choice' &&
        <TurnPaper tool={part.tool} blank={part.blanks[0]} id={groups[group][0]} disabled={disabled}
          ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'paperCraft' && <CraftLab tool={part.tool}/>}
      {part.tool.kind === 'perimeter' && <PerimeterLab tool={part.tool} id={groups[group][0]} disabled={disabled}
        ink={at(groups[group][0])} onChange={ink=>change(groups[group][0],ink)}/>}
      {part.tool.kind === 'rectangle' && part.tool.lab && <RectangleLab tool={part.tool}/>}
      {part.tool.kind === 'stepShape' && <StepShapeLab tool={part.tool}/>}
      {part.tool.kind === 'joinShapes' && <JoinShapesLab tool={part.tool}/>}
      {part.tool.kind === 'areaGrid' && <AreaGridLab tool={part.tool}/>}
      {part.tool.kind === 'unitGrid' && <UnitGridLab tool={part.tool}/>}
      {part.tool.kind === 'tally' && <TallyLab tool={part.tool}/>}
      {part.tool.kind === 'statTable' && part.tool.from === undefined && <StatTableLab tool={part.tool}/>}
      {part.tool.kind === 'frequency' && <FrequencyLab tool={part.tool}/>}
      {part.tool.kind === 'dateSpan' && <DateSpanLab tool={part.tool}/>}
      {part.tool.kind === 'dayClock' && <DayClockLab/>}
      {part.tool.kind === 'solarTerms' && <SolarTermsLab tool={part.tool}/>}
      {part.tool.kind === 'decimalUnits' && <DecimalUnitsLab tool={part.tool}/>}
      {part.tool.kind === 'batchScale' && <BatchScaleLab tool={part.tool}
        disabled={disabled} ink={at(lessonExtras(zone,group)[2])} onChange={ink=>note(lessonExtras(zone,group)[2],ink)}/>}
      {part.tool.kind === 'integerLine' && <IntegerLineLab tool={part.tool}/>}
      {part.tool.kind === 'decimalLine' && <DecimalLineLab tool={part.tool}/>}
      {part.tool.kind === 'decimalOrder' && part.tool.mode!=='compare' && <DecimalOrderLab tool={part.tool}/>}
      {part.tool.kind === 'overlap' && <OverlapLab tool={part.tool}/>}
      {part.tool.kind === 'decimalCards' && <DecimalCardsLab tool={part.tool}/>}
      {part.tool.kind === 'garden' && <GardenLab tool={part.tool}/>}
      {part.tool.kind === 'integerRings' && part.tool.other && group>=2 &&
        <JoinedRings left={part.tool} right={part.tool.other} a={at(groups[group-2][0])} b={at(groups[group-1][0])}/>}
      {part.tool.kind === 'venn' && part.tool.data.mode==='个数' && <VennLab tool={part.tool}/>}
      {part.tool.kind === 'awards' && <AwardsLab tool={part.tool}/>}
      {part.tool.kind === 'tangram' && <TangramLab tool={part.tool}/>}
      {part.tool.kind === 'compass' && <CompassLab tool={part.tool}/>}
      {part.tool.kind === 'observe' && <ObserveLab tool={part.tool}/>}
      {part.tool.kind === 'fold' && <FoldPaper tool={part.tool} disabled={disabled} ink={at(groups[group][0])}
        id={part.blanks[0].kind === 'faces' ? groups[group][0] : undefined} onChange={ink=>change(groups[group][0], ink)}/>}
      {part.tool.kind === 'ruler' && <RulerPaper tool={part.tool} id={groups[group][0]}
        ink={at(groups[group][0])} disabled={disabled} onChange={ink => change(groups[group][0], ink)}/>}
      {part.tool.kind==='operationLaw'&&part.tool.decimal&&!part.tool.numbers&&
        <DecimalExamplePreview tool={part.tool} inks={groups[group].map(at)}/>}
      {part.tool.kind === 'frequency' && (part.tool.ask==='分组'||part.tool.ask==='合计') ?
        <StatFields title={part.tool.ask==='合计'?'合计人数':part.tool.groups[0].name+'人数'}
          items={binNames(part.tool)} field={i=>field(group,i)}/> :
      part.tool.kind === 'operationLaw' && !part.tool.numbers && !part.tool.decimal ? <LawExamplePaper tool={part.tool} field={i=>field(group,i)}/> :
      part.tool.kind === 'cageTable' ? <CageTablePaper tool={part.tool} field={i=>field(group,i)}/> :
      part.tool.kind === 'statTable' && part.tool.from !== undefined ?
        <StatFields title={part.tool.rows[part.tool.from].name} items={part.tool.items} vertical={part.tool.vertical}
          field={i=>field(group,i)}/> :
      part.tool.kind === 'placeValue' && (part.blanks[0]?.kind === 'placeKeys' ||
        part.tool.mode === '数位' || part.tool.mode === '单位') ? null :
      part.tool.kind === 'cashBook' ? null :
      part.tool.kind === 'decimalPuzzle' ? null :
      part.tool.kind === 'cubeViews' && part.tool.mode==='出题' ? null :
      part.tool.kind === 'chanceTable' ? null :
      part.tool.kind === 'numberWorkshop' ? null :
      part.tool.kind === 'zooMap' ? null :
      part.tool.kind === 'spinDial' && part.tool.task.item==='花瓣' && part.tool.task.number===1 ? null :
      part.tool.kind === 'topicTree' ? <TopicTreeLab tool={part.tool} blanks={part.blanks} ids={groups[group]} {...{ disabled, at, change }}/> :
      part.tool.kind === 'triangleSort' || part.tool.kind === 'overlay' || part.tool.kind === 'turnSeries' ? null : part.tool.kind === 'placeSum' && part.tool.paper ?
        <PlaceSumPaper tool={part.tool} count={part.blanks.length} field={i => field(group, i)}/> :
      part.tool.kind === 'productPuzzle' ? <ProductPuzzlePaper tool={part.tool} field={i => field(group,i)}/> :
      part.tool.kind === 'lattice' ? <LatticePaper tool={part.tool} field={i => field(group,i)}/> :
      part.tool.kind === 'divisionPuzzle' ? <PuzzlePaper tool={part.tool} field={i => field(group,i)}/> :
      part.tool.kind === 'longDivision' && part.tool.paper === 'digits' ?
        <DivisionPaper tool={part.tool} count={part.blanks.length} field={i => field(group, i)}/> :
      part.tool.kind === 'longProduct' && byDigit(part.tool) ?
        <LongProductPaper tool={part.tool} count={part.blanks.length} field={i => field(group, i)}
          setup={groups[group][0]} carries={lessonExtras(zone, group)[2]} {...{ disabled, at, change, note }}/> :
      part.tool.kind === 'product' && part.tool.paper ? <ProductPaper tool={part.tool} count={part.blanks.length}
        field={i => field(group, i)} setup={groups[group][0]} carries={lessonExtras(zone, group)[2]}
        {...{ disabled, at, change, note }}/> : part.form ? <Working rows={part.form} field={i => field(group, i)}/> :
      <div className="bk-math-fields">{part.blanks.map((blank, index) => {
        const asks = part.tool.kind === 'fraction' ? part.tool.asks : undefined;
        const pair = (j: number) => (asks?.[j] === 'top' || asks?.[j] === 'resultTop') && asks[j+1] === 'bottom' ||
          asks?.[j] === 'other' && asks[j+1] === 'divisor';
        if (part.tool.kind==='runningScores'&&blank.kind==='rankCards'){
          const id=groups[group][index];
          return <RankList key={id} id={id} names={blank.names} labels={blank.names} ascending={false}
            title={blank.label} ink={at(id)} disabled={disabled} onChange={ink=>change(id,ink)}/>;
        }
        if (pair(index - 1) || writtenByTool.has(blank.kind)) return null;
        const id = groups[group][index];
        if (pair(index)) {
          const name = blank.label.replace(/分子$/, '');
          return <div key={id} className="bk-math-field">
            {name && <span>{name}</span>}
            <div className="bk-math-pair">
              {field(group,index)}
              <svg viewBox="0 0 100 3"><path d="M0 1.5H100" stroke="#193f50" strokeWidth="2"/></svg>
              {field(group,index+1)}
            </div>
          </div>;
        }
        const selected = blank.kind === 'choice' ? mathSelections(at(id), blank.choices, blank.many) : [];
        return <div key={id} className="bk-math-field" data-blank={blank.kind}>
          <span><Formula text={blank.label}/>{blank.kind === 'choice' && blank.many && '（可多选）'}</span>
          {blank.kind === 'fleet' && part.tool.kind === 'rental'
            ? <FleetPaper {...{ id, disabled }} tool={part.tool} field={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'trip' && part.tool.kind === 'meeting'
            ? <TripPaper {...{ id, disabled }} tool={part.tool} field={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'bricks'
            ? <WallPaper {...{ id, disabled }} field={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'cut'
            ? <CutPaper {...{ id, disabled }} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'tags' && part.tool.kind === 'corners'
            ? <TagsPaper {...{ id, disabled }} tool={part.tool} field={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'angles'
            ? <AnglePaper {...{ id, disabled }} field={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'outline'
            ? <OutlinePaper {...{ id, disabled }} blank={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'mosaicTiles'
            ? <MosaicPaper {...{ id, disabled }} blank={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'paint'
            ? <BorderPaper {...{ id, disabled }} blank={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'dividers'
            ? <DividersPaper {...{ id, disabled }} blank={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'members' && part.tool.kind === 'venn'
            ? <MembersPaper tool={part.tool} {...{ id, disabled }} blank={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'integers'
            ? <IntegersPaper {...{ id, disabled }} blank={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'strides' && part.tool.kind === 'transfer'
            ? <StridePaper {...{ id, disabled }} tool={part.tool} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'trace' && part.tool.kind === 'straight'
            ? <TracePaper {...{ id, disabled }} tool={part.tool} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'longDigits'
            ? <LongDigits {...{ id, disabled }} label={blank.label} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'serial'
            ? <CodePaper {...{ id, disabled }} field={blank} ink={at(id)} onChange={ink => change(id, ink)}/>
            : blank.kind === 'links'
            ? <NetworkPaper g={blank} pictures={part.tool.kind==='cubeViews'?part.tool.pictures:undefined} id={id} ink={at(id)} disabled={disabled} onChange={ink => change(id, ink)}/>
            : blank.kind === 'shade'
            ? <ShadePaper blank={blank} id={id} ink={at(id)} disabled={disabled} onChange={ink => change(id, ink)}/>
            : blank.kind==='letterKeys'
            ? <LetterKeys cell={blank} id={id} ink={at(id)} onChange={ink=>change(id,ink)} disabled={disabled}
              open={typing===id} toggle={()=>setTyping(typing===id?'':id)}/>
            : blank.kind==='decimalKeys'
            ? <DecimalKeys cell={blank} id={id} ink={at(id)} onChange={ink=>change(id,ink)} disabled={disabled}
              open={typing===id} toggle={()=>setTyping(typing===id?'':id)}/>
            : blank.kind === 'choice' && part.tool.kind==='decimalProduct' && part.tool.mode==='点位'
            ? <DotPaper choices={blank.choices} selected={selected} id={id} disabled={disabled}
              choose={i=>change(id,toggleChoice(blank,at(id),i))}/>
            : blank.kind === 'choice' && part.tool.kind==='regroup'
            ? <PairCards tool={part.tool} disabled={disabled} id={id} field={blank} ink={at(id)} onChange={ink=>change(id,ink)}/>
            : blank.kind === 'choice'
            ? <div className="bk-math-options" data-paper-cell={id} role="group" aria-label={blank.label}>
              {blank.choices.map((label, i) => <button key={i} type="button" aria-pressed={selected.includes(label)}
                disabled={disabled} onClick={() => change(id, toggleChoice(blank, at(id), i))}>{label}</button>)}
            </div>
            : field(group, index)}
          {'suffix' in blank && blank.suffix && <span>{blank.suffix}</span>}
        </div>;
      })}</div>}
      {part.tool.kind === 'decimalColumn' && part.tool.verify && <DecimalVerify tool={part.tool}
        value={at(groups[group][part.blanks.length-2])} choice={at(groups[group][part.blanks.length-1])}/>}
      {(part.tool.kind === 'longDivision' && divisionDraft(part.tool) || part.tool.kind === 'longProduct' && productDraft(part.tool)) &&
        <div className="bk-math-draft"><small data-paper-nav>{part.tool.verify ? '演算、验算' : '列竖式'}</small>{draft(group)}</div>}
      {part.calculator && !disabled && <Calculator key={zone} mode={part.calculator}/>}
    </section>)}
  </div>;
}
