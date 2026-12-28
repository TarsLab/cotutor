/** 跟学按本题题型选画面。画笔按同一题同一代取图，旧课的兼容模板从独立分片取得。 */
import type { ComponentType } from 'react';
import type { DrawingKind, MathDrawing } from '../../schema/math-drawing.ts';
import { useLegacyDrawings, useLegacyPrograms } from './book-math-modules.ts';
import { ProgramPicture, type DrawingInputs } from './book-math-program.ts';
export { scratchTask, ScratchDemo } from './book-math-scratch.tsx';
import { NetworkPicture } from './book-math-network.tsx';
import { CompassPicture } from './book-math-compass.tsx';
import { TransferPicture } from './book-math-transfer.tsx';
import { RentalPicture } from './book-math-rental.tsx';
import { MeetingPicture } from './book-math-meeting.tsx';
import { WallPicture } from './book-math-wall.tsx';
import { TangramPicture } from './book-math-tangram.tsx';
import { SnipPicture } from './book-math-snip.tsx';
import { CornersPicture } from './book-math-corners.tsx';
import { AnglePicture } from './book-math-angle.tsx';
import { StraightPicture } from './book-math-straight.tsx';
import { ObservePicture } from './book-math-observe.tsx';
import { FoldPicture } from './book-math-fold.tsx';
import { CodePicture } from './book-math-code.tsx';
import { WeighPicture } from './book-math-weigh-picture.tsx';
import { RulerPicture } from './book-math-ruler.tsx';
import { MirrorPicture } from './book-math-mirror.tsx';
import { MotionPicture, OverlayPicture } from './book-math-motion.tsx';
import { CutoutPicture } from './book-math-paper-cut.tsx';
import { TurnPicture } from './book-math-turn-series.tsx';
import { PolygonPicture } from './book-math-polygon.tsx';
import { MosaicPicture } from './book-math-mosaic.tsx';
import { CraftPicture } from './book-math-paper-craft.tsx';
import { BorderPicture } from './book-math-border.tsx';
import { PerimeterPicture } from './book-math-perimeter.tsx';
import { RectanglePicture } from './book-math-rectangle.tsx';
import { StepShapePicture } from './book-math-step-shape.tsx';
import { JoinShapesPicture } from './book-math-join.tsx';
import { AreaGridPicture } from './book-math-area-grid.tsx';
import { UnitGridPicture } from './book-math-unit-grid.tsx';
import { TallyPicture } from './book-math-tally.tsx';
import { StatTablePicture } from './book-math-stat-table.tsx';
import { FrequencyPicture } from './book-math-frequency.tsx';
import { DateSpanPicture } from './book-math-date-span.tsx';
import { AlmanacPicture } from './book-math-almanac.tsx';
import { DayClockPicture } from './book-math-day-clock.tsx';
import { SolarTermsPicture } from './book-math-solar-terms.tsx';
import { DecimalUnitsPicture } from './book-math-decimal-units.tsx';
import { DecimalLinePicture } from './book-math-decimal-line.tsx';
import { DecimalOrderPicture } from './book-math-decimal-order.tsx';
import { OverlapPicture } from './book-math-overlap.tsx';
import { DecimalCardsPicture } from './book-math-decimal-cards.tsx';
import { StudyMapPicture } from './book-math-study-map.tsx';
import { PartitionPicture } from './book-math-partition.tsx';
import { GardenPicture } from './book-math-garden.tsx';
import { AwardsPicture } from './book-math-awards.tsx';
import { VennPicture } from './book-math-venn.tsx';
import { IntegerRingsPicture } from './book-math-integer-rings.tsx';
import { PlaceSumPicture } from './book-math-place-sum.tsx';
import { ProtractorPicture } from './book-math-protractor.tsx';
import { PlaceValuePicture } from './book-math-place-value.tsx';
import { BarChartPicture } from './book-math-bar-chart.tsx';
import { CourierPicture } from './book-math-courier.tsx';
import { DigitGamePicture } from './book-math-digit-game.tsx';
import { IntegerLinePicture } from './book-math-integer-line.tsx';
import { BatchScalePicture } from './book-math-batch-scale.tsx';
import { ProductPuzzlePicture } from './book-math-product-puzzle.tsx';
import { LatticePicture } from './book-math-lattice.tsx';
import { ProductCardsPicture } from './book-math-product-cards.tsx';
import { BoundProductPicture } from './book-math-bound-product.tsx';
import { BasketPicture } from './book-math-basket.tsx';
import { QuantityPicture } from './book-math-quantity.tsx';
import { PacePicture } from './book-math-pace.tsx';
import { LinePairPicture } from './book-math-line-pair.tsx';
import { SetSquarePicture } from './book-math-set-square.tsx';
import { EdgeSortPicture } from './book-math-edge-sort.tsx';
import { CreasePicture } from './book-math-crease.tsx';
import { QuadPicture } from './book-math-quad.tsx';
import { ShapeHuntPicture } from './book-math-shape-hunt.tsx';
import { PaperSlicePicture } from './book-math-paper-slice.tsx';
import { QuadChangePicture } from './book-math-quad-change.tsx';
import { TileAssemblyPicture } from './book-math-tile-assembly.tsx';
import { PaperBandPicture } from './book-math-paper-band.tsx';
import { HeadingDialPicture } from './book-math-heading-dial.tsx';
import { CampusMapPicture } from './book-math-campus-map.tsx';
import { TreasurePlanPicture } from './book-math-treasure-plan.tsx';
import { TopicTreePicture } from './book-math-topic-tree.tsx';
import { NumberWorkshopPicture } from './book-math-number-workshop.tsx';
import { ZooMapPicture } from './book-math-zoo-map.tsx';
import { PaperAnglePicture } from './book-math-paper-angle.tsx';
import { TunnelPicture } from './book-math-tunnel.tsx';
import { CagePicture } from './book-math-cage.tsx';
import { CageTablePicture } from './book-math-cage.tsx';
import { AreaStripPicture } from './book-math-area-strip.tsx';
import { SumGridPicture } from './book-math-sum-grid.tsx';
import { MakeFormulaPicture } from './book-math-make-formula.tsx';
import { CubeViewsPicture } from './book-math-cube-views.tsx';
import { OperationLawPicture } from './book-math-operation-law.tsx';
import { RegroupPicture } from './book-math-regroup.tsx';
import { SplitProductPicture } from './book-math-split-product.tsx';
import { DecimalTrackPicture } from './book-math-decimal-track.tsx';
import { DecimalPaintPicture } from './book-math-decimal-paint.tsx';
import { MetricRankPicture } from './book-math-metric-rank.tsx';
import { DecimalShiftPicture } from './book-math-decimal-shift.tsx';
import { TriangleHeightPicture } from './book-math-triangle-height.tsx';
import { TriangleSortPicture } from './book-math-triangle-sort.tsx';
import { StickTrianglePicture } from './book-math-stick-triangle.tsx';
import { BraceFramePicture } from './book-math-brace-frame.tsx';
import { PolygonFanPicture } from './book-math-polygon-fan.tsx';
import { JoinCornersPicture } from './book-math-join-corners.tsx';
import { CountTrianglesPicture } from './book-math-count-triangles.tsx';
import { DecimalColumnPicture } from './book-math-decimal-column.tsx';
import { RideRoutesPicture } from './book-math-ride-routes.tsx';
import { FallIntervalsPicture } from './book-math-fall-intervals.tsx';
import { SymmetryAxesPicture } from './book-math-symmetry-axes.tsx';
import { GridMotionPicture } from './book-math-grid-motion.tsx';
import { AxisDistancePicture } from './book-math-axis-distance.tsx';
import { FoldStripPicture } from './book-math-fold-strip.tsx';
import { ShiftBoardPicture } from './book-math-shift-board.tsx';
import { MovePiecePicture } from './book-math-move-piece.tsx';
import { MeanPilePicture } from './book-math-mean-pile.tsx';
import { LocalWeekPicture } from './book-math-local-week.tsx';
import { StackedBarsPicture } from './book-math-stacked-bars.tsx';
import { LunchTrayPicture } from './book-math-lunch-tray.tsx';
import { LunchPollPicture } from './book-math-lunch-poll.tsx';
import { TwoKindsPicture } from './book-math-two-kinds.tsx';
import { TriangleCasesPicture } from './book-math-triangle-cases.tsx';
import { RectangleCountPicture } from './book-math-rectangle-count.tsx';
import { CashBookPicture } from './book-math-cash-book.tsx';
import { DecimalPuzzlePicture } from './book-math-decimal-puzzle.tsx';
import { DecimalProductPicture } from './book-math-decimal-product.tsx';
import { SurveyProductPicture } from './book-math-survey-product.tsx';
import { RateStripPicture } from './book-math-rate-strip.tsx';
import { TierCostPicture } from './book-math-tier-cost.tsx';
import { DecimalDividePicture } from './book-math-decimal-divide.tsx';
import { WholePortionsPicture } from './book-math-whole-portions.tsx';
import { ExchangeSheetPicture } from './book-math-exchange-sheet.tsx';
import { ComparePointsPicture } from './book-math-compare-points.tsx';
import { SpinDialPicture } from './book-math-spin-dial.tsx';
import { CardMoverPicture } from './book-math-card-mover.tsx';
import { PatternBenchPicture } from './book-math-pattern-bench.tsx';
import { TryValuesPicture } from './book-math-try-values.tsx';
import { EqualPanPicture } from './book-math-equal-pan.tsx';
import { AreaLettersPicture } from './book-math-area-letters.tsx';
import { GrowthRowsPicture } from './book-math-growth-rows.tsx';
import { PairGraphPicture } from './book-math-pair-graph.tsx';
import { HundredWindowPicture } from './book-math-hundred-window.tsx';
import { AreaTransformPicture } from './book-math-area-transform.tsx';
import { AreaRulerPicture } from './book-math-area-ruler.tsx';
import { AreaNumbersPicture } from './book-math-area-numbers.tsx';
import { AreaUnitsPicture } from './book-math-area-units.tsx';
import { BaseHeightsPicture } from './book-math-base-heights.tsx';
import { MeasureTrapPicture } from './book-math-measure-trap.tsx';
import { LatticeAreaPicture } from './book-math-lattice-area.tsx';
import { AreaPartsPicture } from './book-math-area-parts.tsx';
import { AreaPaintPicture } from './book-math-area-paint.tsx';
import { StackRowsPicture } from './book-math-stack-rows.tsx';
import { TileProbePicture } from './book-math-tile-probe.tsx';
import { TileStudioPicture } from './book-math-tile-studio.tsx';
import { ChanceDrawPicture } from './book-math-chance-draw.tsx';
import { SampleLogPicture } from './book-math-sample-log.tsx';
import { ChancePaintPicture } from './book-math-chance-paint.tsx';
import { ChanceTablePicture } from './book-math-chance-table.tsx';
import { DiceTrialPicture } from './book-math-dice-trial.tsx';
import { PlantingPicture } from './book-math-planting.tsx';
import { BladeTurnPicture } from './book-math-blade-turn.tsx';
import { PaperAreaPicture } from './book-math-paper-area.tsx';
import { ProductLinePicture } from './book-math-product-line.tsx';
import { LegSquaresPicture } from './book-math-leg-squares.tsx';
import type { MathPicture } from '../../schema/book-math-lesson.ts';
import { arrayMetrics, longProductWork, partialX, partialY } from '../../schema/book-math-long-product.ts';
import { byPlace, places, trailing, chunkX, mentalParts, placeX, productActions, productColumns, productExpr } from '../../schema/book-math-product.ts';
import { patternParts } from '../../schema/book-math-product-pattern.ts';
import { seriesPoint, seriesWork } from '../../schema/book-math-pair-series.ts';
import { partWork } from '../../schema/book-math-unit-parts.ts';
import { columnInfo, decimalColumnX, decimalColumns } from '../../schema/book-math-decimal-place.ts';
import { proofRows } from '../../schema/book-math-decimal-proof.ts';
import { rewriteWork } from '../../schema/book-math-decimal-rewrite.ts';
import { compareColumns } from '../../schema/book-math-decimal-compare.ts';
import { changeWork } from '../../schema/book-math-metric-change.ts';
import { bookCounts, examplePrices } from '../../schema/book-math-book-price.ts';
import { approxWork } from '../../schema/book-math-decimal-approx.ts';
import { angleWork } from '../../schema/book-math-triangle-angles.ts';
import { mixWork, mixCoords } from '../../schema/book-math-decimal-mix.ts';
import { scoreWork } from '../../schema/book-math-running-scores.ts';
import { slipWork, moneyText } from '../../schema/book-math-shopping-slip.ts';
import { checkWork } from '../../schema/book-math-double-check.ts';
import { cycleWork } from '../../schema/book-math-cycle-strip.ts';
import { cycleDigits } from '../../schema/book-math-cycle.ts';
import { digitPlace } from '../../schema/book-math-decimal-divide.ts';
import { fractionSign } from '../../schema/book-math-fraction.ts';
import { Pieces, pieceSize, wholePath } from './book-math-pieces.tsx';
import { estimateBounds, groupCenter, unitGroups } from '../../schema/book-math-quotient.ts';
import { nameValue, nameColumns } from '../../schema/book-math-decimal-name.ts';
import { divisionGrid, divisionWork } from '../../schema/book-math-division.ts';
import { puzzleSlots, solveDivision } from '../../schema/book-math-division-puzzle.ts';
import { barY, calcPitch, calcX, calcY, tileX } from '../../schema/book-math-geometry.ts';
import { reduceExpression } from '../../schema/book-math-order.ts';

type Tool = MathPicture['tool'];
type Panel<T> = { tool: T; step: number; fraction: number; piece?: MathPicture['piece'] };
// 随书程序只接触这里按题型登记的公开计算、图形和共用数据。
const inputs = {
  longProduct: { x: partialX, arrayMetrics, trailing, longProductWork, byPlace, places, partialY },
  productPattern: { patternParts },
  pairSeries: { seriesWork, seriesPoint },
  unitParts: { partWork },
  decimalPlace: { columnInfo, decimalColumnX },
  decimalProof: { proofRows },
  decimalRewrite: { rewriteWork },
  decimalCompare: { compareColumns, decimalColumns },
  metricChange: { changeWork },
  bookPrice: { examplePrices, bookCounts },
  decimalApprox: { approxWork },
  triangleAngles: { angleWork },
  decimalMix: { mixWork, mixCoords },
  runningScores: { scoreWork },
  shoppingSlip: { slipWork, moneyText },
  doubleCheck: { checkWork },
  cycleStrip: { cycleWork, cycleDigits, digitPlace },
  fraction: { fractionSign, Pieces, pieceSize, wholePath },
  shareUnits: { unitGroups, groupCenter },
  estimateDivision: { estimateBounds },
  decimalName: { nameColumns, nameValue },
  divisionPuzzle: { solveDivision, puzzleSlots, divisionGrid },
  longDivision: { divisionWork, divisionGrid },
  product: { places, trailing, productActions, productColumns, placeX, productExpr, byPlace, mentalParts, chunkX },
  order: { reduceExpression, calcY, calcPitch, calcX },
  tiles: { tileX },
  bars: { barY },
  protractor: ProtractorPicture, placeValue: PlaceValuePicture, barChart: BarChartPicture,
  courier: CourierPicture, digitGame: DigitGamePicture, productPuzzle: ProductPuzzlePicture,
  lattice: LatticePicture, productCards: ProductCardsPicture, boundProduct: BoundProductPicture,
  basket: BasketPicture, quantity: QuantityPicture, tileAssembly: TileAssemblyPicture,
  topicTree: TopicTreePicture, numberWorkshop: NumberWorkshopPicture, zooMap: ZooMapPicture,
  cage: CagePicture, cageTable: CageTablePicture, sumGrid: SumGridPicture,
  makeFormula: MakeFormulaPicture, cubeViews: CubeViewsPicture, operationLaw: OperationLawPicture,
  regroup: RegroupPicture, splitProduct: SplitProductPicture, decimalTrack: DecimalTrackPicture,
  decimalPaint: DecimalPaintPicture, metricRank: MetricRankPicture, decimalShift: DecimalShiftPicture,
  triangleSort: TriangleSortPicture, polygonFan: PolygonFanPicture, decimalColumn: DecimalColumnPicture,
  symmetryAxes: SymmetryAxesPicture, gridMotion: GridMotionPicture, axisDistance: AxisDistancePicture,
  shiftBoard: ShiftBoardPicture, meanPile: MeanPilePicture, localWeek: LocalWeekPicture,
  lunchTray: LunchTrayPicture, lunchPoll: LunchPollPicture, twoKinds: TwoKindsPicture,
  triangleCases: TriangleCasesPicture, rectangleCount: RectangleCountPicture, cashBook: CashBookPicture,
  decimalPuzzle: DecimalPuzzlePicture, decimalProduct: DecimalProductPicture,
  surveyProduct: SurveyProductPicture, exchangeSheet: ExchangeSheetPicture,
  patternBench: PatternBenchPicture, hundredWindow: HundredWindowPicture, areaRuler: AreaRulerPicture,
  measureTrap: MeasureTrapPicture, latticeArea: LatticeAreaPicture, areaParts: AreaPartsPicture,
  areaPaint: AreaPaintPicture, stackRows: StackRowsPicture, tileProbe: TileProbePicture,
  tileStudio: TileStudioPicture, chanceDraw: ChanceDrawPicture, sampleLog: SampleLogPicture,
  chancePaint: ChancePaintPicture, chanceTable: ChanceTablePicture, diceTrial: DiceTrialPicture,
  planting: PlantingPicture, bladeTurn: BladeTurnPicture, paperArea: PaperAreaPicture,
  productLine: ProductLinePicture, legSquares: LegSquaresPicture, transfer: TransferPicture,
  rental: RentalPicture, meeting: MeetingPicture, snip: SnipPicture, corners: CornersPicture,
  angle: AnglePicture, observe: ObservePicture, fold: FoldPicture, code: CodePicture, ruler: RulerPicture,
  mirror: MirrorPicture, motion: MotionPicture, turnSeries: TurnPicture, polygon: PolygonPicture,
  mosaic: MosaicPicture, border: BorderPicture, frequency: FrequencyPicture, dateSpan: DateSpanPicture,
  almanac: AlmanacPicture, dayClock: DayClockPicture, decimalUnits: DecimalUnitsPicture,
  decimalOrder: DecimalOrderPicture, decimalCards: DecimalCardsPicture, studyMap: StudyMapPicture,
  partition: PartitionPicture, awards: AwardsPicture, placeSum: PlaceSumPicture,
} satisfies Record<DrawingKind, DrawingInputs>;
type Native = Exclude<Tool, { kind: keyof typeof inputs | 'network' }>;
const pictures: { [K in Native['kind']]: ComponentType<Panel<Extract<Native, { kind: K }>>> } = {
  integerLine: IntegerLinePicture, batchScale: BatchScalePicture, pace: PacePicture,
  linePair: LinePairPicture, setSquare: SetSquarePicture, edgeSort: EdgeSortPicture,
  crease: CreasePicture, quad: QuadPicture, shapeHunt: ShapeHuntPicture, paperSlice: PaperSlicePicture,
  quadChange: QuadChangePicture, paperBand: PaperBandPicture, headingDial: HeadingDialPicture,
  campusMap: CampusMapPicture, treasurePlan: TreasurePlanPicture, paperAngle: PaperAnglePicture,
  tunnel: TunnelPicture, areaStrip: AreaStripPicture, triangleHeight: TriangleHeightPicture,
  stickTriangle: StickTrianglePicture, braceFrame: BraceFramePicture, joinCorners: JoinCornersPicture,
  countTriangles: CountTrianglesPicture, rideRoutes: RideRoutesPicture,
  fallIntervals: FallIntervalsPicture, foldStrip: FoldStripPicture, movePiece: MovePiecePicture,
  stackedBars: StackedBarsPicture, rateStrip: RateStripPicture, tierCost: TierCostPicture,
  decimalDivide: DecimalDividePicture, wholePortions: WholePortionsPicture,
  comparePoints: ComparePointsPicture, spinDial: SpinDialPicture, cardMover: CardMoverPicture,
  tryValues: TryValuesPicture, equalPan: EqualPanPicture, areaLetters: AreaLettersPicture,
  growthRows: GrowthRowsPicture, pairGraph: PairGraphPicture, areaTransform: AreaTransformPicture,
  areaNumbers: AreaNumbersPicture, areaUnits: AreaUnitsPicture, baseHeights: BaseHeightsPicture,
  compass: CompassPicture, wall: WallPicture, tangram: TangramPicture, straight: StraightPicture,
  dial: WeighPicture, boat: WeighPicture, overlay: OverlayPicture, paperCut: CutoutPicture,
  paperCraft: CraftPicture, perimeter: PerimeterPicture, rectangle: RectanglePicture,
  stepShape: StepShapePicture, joinShapes: JoinShapesPicture, areaGrid: AreaGridPicture,
  unitGrid: UnitGridPicture, tally: TallyPicture, statTable: StatTablePicture,
  solarTerms: SolarTermsPicture, decimalLine: DecimalLinePicture, overlap: OverlapPicture,
  garden: GardenPicture, venn: VennPicture, integerRings: IntegerRingsPicture,
};

export const usesDrawing = (kind: string): kind is keyof typeof inputs => Object.hasOwn(inputs, kind);

export function MathLessonPicture({ tool, graph, piece, step, fraction, drawing }:
  Omit<MathPicture, 'kind'> & { step: number; fraction: number; drawing?: MathDrawing }) {
  const kind = tool.kind, scripted = usesDrawing(kind), t = Math.max(0, fraction);
  const legacy = useLegacyDrawings(scripted && !drawing);
  const frozen = useLegacyPrograms(scripted && drawing?.v !== 2);
  if (scripted) {
    const art = drawing ?? legacy?.[tool.kind];
    const program = drawing?.v === 2 ? drawing.program : frozen?.[tool.kind];
    return art && program ? <ProgramPicture key={tool.kind} inputs={inputs[kind]} drawing={art}
      program={program} tool={tool} step={step} fraction={t} piece={piece}/> : null;
  }
  if (kind === 'network') return graph && <NetworkPicture graph={graph} step={step} fraction={t}/>;
  const Picture = pictures[kind] as ComponentType<Panel<typeof tool>>;
  return <Picture tool={tool} step={step} fraction={t} piece={piece}/>;
}
