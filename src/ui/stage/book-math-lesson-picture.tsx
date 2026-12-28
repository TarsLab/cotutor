/** 跟学按本题题型选画面。画笔按同一题同一代取图，旧课的兼容模板从独立分片取得。 */
import type { ComponentType } from 'react';
import { mathDrawingSlots, type MathDrawing } from '../../schema/math-drawing.ts';
import { useLegacyDrawings } from './book-math-modules.ts';
import { mathPen, type MathPanel } from './book-math-pen.ts';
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
import { FractionPicture } from './book-math-fraction-picture.tsx';
import { BoundsPicture, SharesPicture } from './book-math-quotient.tsx';
import { PuzzlePicture } from './book-math-division-puzzle.tsx';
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
import { DecimalNamePicture } from './book-math-decimal-name.tsx';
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
import { DivisionPicture } from './book-math-division-picture.tsx';
import { LongProductPicture } from './book-math-long-product.tsx';
import { ProtractorPicture } from './book-math-protractor.tsx';
import { PlaceValuePicture } from './book-math-place-value.tsx';
import { BarChartPicture } from './book-math-bar-chart.tsx';
import { CourierPicture } from './book-math-courier.tsx';
import { DigitGamePicture } from './book-math-digit-game.tsx';
import { IntegerLinePicture } from './book-math-integer-line.tsx';
import { BatchScalePicture } from './book-math-batch-scale.tsx';
import { ProductPuzzlePicture } from './book-math-product-puzzle.tsx';
import { LatticePicture } from './book-math-lattice.tsx';
import { ProductPatternPicture } from './book-math-product-pattern.tsx';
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
import { PairSeriesPicture } from './book-math-pair-series.tsx';
import { SplitProductPicture } from './book-math-split-product.tsx';
import { UnitPartsPicture } from './book-math-unit-parts.tsx';
import { DecimalPlacePicture } from './book-math-decimal-place.tsx';
import { DecimalTrackPicture } from './book-math-decimal-track.tsx';
import { DecimalPaintPicture } from './book-math-decimal-paint.tsx';
import { DecimalProofPicture } from './book-math-decimal-proof.tsx';
import { DecimalRewritePicture } from './book-math-decimal-rewrite.tsx';
import { DecimalComparePicture } from './book-math-decimal-compare.tsx';
import { MetricRankPicture } from './book-math-metric-rank.tsx';
import { DecimalShiftPicture } from './book-math-decimal-shift.tsx';
import { MetricChangePicture } from './book-math-metric-change.tsx';
import { BookPricePicture } from './book-math-book-price.tsx';
import { DecimalApproxPicture } from './book-math-decimal-approx.tsx';
import { TriangleHeightPicture } from './book-math-triangle-height.tsx';
import { TriangleSortPicture } from './book-math-triangle-sort.tsx';
import { StickTrianglePicture } from './book-math-stick-triangle.tsx';
import { BraceFramePicture } from './book-math-brace-frame.tsx';
import { PolygonFanPicture } from './book-math-polygon-fan.tsx';
import { JoinCornersPicture } from './book-math-join-corners.tsx';
import { TriangleAnglesPicture } from './book-math-triangle-angles.tsx';
import { CountTrianglesPicture } from './book-math-count-triangles.tsx';
import { DecimalColumnPicture } from './book-math-decimal-column.tsx';
import { DecimalMixPicture } from './book-math-decimal-mix.tsx';
import { RunningScoresPicture } from './book-math-running-scores.tsx';
import { ShoppingSlipPicture } from './book-math-shopping-slip.tsx';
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
import { DoubleCheckPicture } from './book-math-double-check.tsx';
import { RectangleCountPicture } from './book-math-rectangle-count.tsx';
import { CashBookPicture } from './book-math-cash-book.tsx';
import { DecimalPuzzlePicture } from './book-math-decimal-puzzle.tsx';
import { DecimalProductPicture } from './book-math-decimal-product.tsx';
import { SurveyProductPicture } from './book-math-survey-product.tsx';
import { RateStripPicture } from './book-math-rate-strip.tsx';
import { TierCostPicture } from './book-math-tier-cost.tsx';
import { DecimalDividePicture } from './book-math-decimal-divide.tsx';
import { CycleStripPicture } from './book-math-cycle-strip.tsx';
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
import { ProductPicture } from './book-math-product-picture.tsx';
import type { MathPicture } from '../../schema/book-math-lesson.ts';
import { TilesPicture, BarsPicture, OrderPicture } from './book-math-basics.tsx';

type Tool = Exclude<MathPicture['tool'], { kind: 'network' }>;
type Panel<T> = MathPanel<T> & { piece?: MathPicture['piece'] };
// 新题型要同时登记对应的组件。连线题的图由答格决定，单独使用 graph。
const pictures: { [K in Tool['kind']]: ComponentType<Panel<Extract<Tool, { kind: K }>>> } = {
  longProduct: LongProductPicture, protractor: ProtractorPicture, placeValue: PlaceValuePicture,
  barChart: BarChartPicture, courier: CourierPicture, digitGame: DigitGamePicture,
  integerLine: IntegerLinePicture, batchScale: BatchScalePicture, productPuzzle: ProductPuzzlePicture,
  lattice: LatticePicture, productPattern: ProductPatternPicture, productCards: ProductCardsPicture,
  boundProduct: BoundProductPicture, basket: BasketPicture, quantity: QuantityPicture, pace: PacePicture,
  linePair: LinePairPicture, setSquare: SetSquarePicture, edgeSort: EdgeSortPicture, crease: CreasePicture,
  quad: QuadPicture, shapeHunt: ShapeHuntPicture, paperSlice: PaperSlicePicture, quadChange: QuadChangePicture,
  tileAssembly: TileAssemblyPicture, paperBand: PaperBandPicture, headingDial: HeadingDialPicture,
  campusMap: CampusMapPicture, treasurePlan: TreasurePlanPicture, topicTree: TopicTreePicture,
  numberWorkshop: NumberWorkshopPicture, zooMap: ZooMapPicture, paperAngle: PaperAnglePicture,
  tunnel: TunnelPicture, cage: CagePicture, cageTable: CageTablePicture, areaStrip: AreaStripPicture,
  sumGrid: SumGridPicture, makeFormula: MakeFormulaPicture, cubeViews: CubeViewsPicture,
  operationLaw: OperationLawPicture, regroup: RegroupPicture, pairSeries: PairSeriesPicture,
  splitProduct: SplitProductPicture, unitParts: UnitPartsPicture, decimalPlace: DecimalPlacePicture,
  decimalTrack: DecimalTrackPicture, decimalPaint: DecimalPaintPicture, decimalProof: DecimalProofPicture,
  decimalRewrite: DecimalRewritePicture, decimalCompare: DecimalComparePicture, metricRank: MetricRankPicture,
  decimalShift: DecimalShiftPicture, metricChange: MetricChangePicture, bookPrice: BookPricePicture,
  decimalApprox: DecimalApproxPicture, triangleHeight: TriangleHeightPicture,
  triangleSort: TriangleSortPicture, stickTriangle: StickTrianglePicture, braceFrame: BraceFramePicture,
  polygonFan: PolygonFanPicture, joinCorners: JoinCornersPicture, triangleAngles: TriangleAnglesPicture,
  countTriangles: CountTrianglesPicture, decimalColumn: DecimalColumnPicture, decimalMix: DecimalMixPicture,
  runningScores: RunningScoresPicture, shoppingSlip: ShoppingSlipPicture, rideRoutes: RideRoutesPicture,
  fallIntervals: FallIntervalsPicture, symmetryAxes: SymmetryAxesPicture, gridMotion: GridMotionPicture,
  axisDistance: AxisDistancePicture, foldStrip: FoldStripPicture, shiftBoard: ShiftBoardPicture,
  movePiece: MovePiecePicture, meanPile: MeanPilePicture, localWeek: LocalWeekPicture,
  stackedBars: StackedBarsPicture, lunchTray: LunchTrayPicture, lunchPoll: LunchPollPicture,
  twoKinds: TwoKindsPicture, triangleCases: TriangleCasesPicture, doubleCheck: DoubleCheckPicture,
  rectangleCount: RectangleCountPicture, cashBook: CashBookPicture, decimalPuzzle: DecimalPuzzlePicture,
  decimalProduct: DecimalProductPicture, surveyProduct: SurveyProductPicture, rateStrip: RateStripPicture,
  tierCost: TierCostPicture, decimalDivide: DecimalDividePicture, cycleStrip: CycleStripPicture,
  wholePortions: WholePortionsPicture, exchangeSheet: ExchangeSheetPicture,
  comparePoints: ComparePointsPicture, spinDial: SpinDialPicture, cardMover: CardMoverPicture,
  patternBench: PatternBenchPicture, tryValues: TryValuesPicture, equalPan: EqualPanPicture,
  areaLetters: AreaLettersPicture, growthRows: GrowthRowsPicture, pairGraph: PairGraphPicture,
  hundredWindow: HundredWindowPicture, areaTransform: AreaTransformPicture, areaRuler: AreaRulerPicture,
  areaNumbers: AreaNumbersPicture, areaUnits: AreaUnitsPicture, baseHeights: BaseHeightsPicture,
  measureTrap: MeasureTrapPicture, latticeArea: LatticeAreaPicture, areaParts: AreaPartsPicture,
  areaPaint: AreaPaintPicture, stackRows: StackRowsPicture, tileProbe: TileProbePicture,
  tileStudio: TileStudioPicture, chanceDraw: ChanceDrawPicture, sampleLog: SampleLogPicture,
  chancePaint: ChancePaintPicture, chanceTable: ChanceTablePicture, diceTrial: DiceTrialPicture,
  planting: PlantingPicture, bladeTurn: BladeTurnPicture, paperArea: PaperAreaPicture,
  productLine: ProductLinePicture, legSquares: LegSquaresPicture, compass: CompassPicture,
  transfer: TransferPicture, rental: RentalPicture, meeting: MeetingPicture, wall: WallPicture,
  tangram: TangramPicture, snip: SnipPicture, corners: CornersPicture, angle: AnglePicture,
  straight: StraightPicture, observe: ObservePicture, fold: FoldPicture, code: CodePicture, dial: WeighPicture, boat: WeighPicture,
  ruler: RulerPicture, fraction: FractionPicture, shareUnits: SharesPicture, estimateDivision: BoundsPicture,
  mirror: MirrorPicture, motion: MotionPicture, overlay: OverlayPicture, paperCut: CutoutPicture,
  turnSeries: TurnPicture, polygon: PolygonPicture, mosaic: MosaicPicture, paperCraft: CraftPicture,
  border: BorderPicture, perimeter: PerimeterPicture, rectangle: RectanglePicture, stepShape: StepShapePicture,
  joinShapes: JoinShapesPicture, areaGrid: AreaGridPicture, unitGrid: UnitGridPicture, tally: TallyPicture,
  statTable: StatTablePicture, frequency: FrequencyPicture, dateSpan: DateSpanPicture, almanac: AlmanacPicture,
  dayClock: DayClockPicture, solarTerms: SolarTermsPicture, decimalName: DecimalNamePicture,
  decimalUnits: DecimalUnitsPicture, decimalLine: DecimalLinePicture, decimalOrder: DecimalOrderPicture,
  overlap: OverlapPicture, decimalCards: DecimalCardsPicture, studyMap: StudyMapPicture,
  partition: PartitionPicture, garden: GardenPicture, awards: AwardsPicture, venn: VennPicture,
  integerRings: IntegerRingsPicture, placeSum: PlaceSumPicture, divisionPuzzle: PuzzlePicture,
  longDivision: DivisionPicture, product: ProductPicture, order: OrderPicture, tiles: TilesPicture,
  bars: BarsPicture,
};

export const usesDrawing = (kind: string) => Object.hasOwn(mathDrawingSlots, kind);

export function MathLessonPicture({ tool, graph, piece, step, fraction, drawing }:
  Omit<MathPicture, 'kind'> & { step: number; fraction: number; drawing?: MathDrawing }) {
  const fallback = !drawing && usesDrawing(tool.kind);
  const legacy = useLegacyDrawings(fallback);
  if (fallback && !legacy) return null;
  const t = Math.max(0, fraction), pen = mathPen(tool.kind, drawing ?? legacy?.[tool.kind], t);
  if (tool.kind === 'network') return graph && <NetworkPicture graph={graph} step={step} fraction={t}/>;
  // 上表已逐项核对参数。索引和 tool 来自同一联合类型，取出组件后恢复这层对应关系。
  const Picture = pictures[tool.kind] as ComponentType<Panel<typeof tool>>;
  return <Picture tool={tool} pen={pen} step={step} fraction={t} piece={piece}/>;
}
