/** 兼容未绑定随书教具的旧版逐问跟学。本入口才读取旧图元、绘制程序和内置画笔表。 */
import type { ComponentType } from 'react';
import type { DrawingKind, MathDrawing } from '../../../schema/math-drawing.ts';
import { ProgramPicture, type DrawingInputs } from './program.ts';
import { NetworkPicture } from './network.tsx';
import { CompassPicture } from './compass.tsx';
import { TransferPicture } from './transfer.tsx';
import { RentalPicture } from './rental.tsx';
import { MeetingPicture } from './meeting.tsx';
import { WallPicture } from './wall.tsx';
import { TangramPicture } from './tangram.tsx';
import { SnipPicture } from './snip.tsx';
import { CornersPicture } from './corners.tsx';
import { AnglePicture } from './angle.tsx';
import { StraightPicture } from './straight.tsx';
import { ObservePicture } from './observe.tsx';
import { FoldPicture } from './fold.tsx';
import { CodePicture } from './code.tsx';
import { WeighPicture } from './weigh-picture.tsx';
import { RulerPicture } from './ruler.tsx';
import { MirrorPicture } from './mirror.tsx';
import { MotionPicture, OverlayPicture } from './motion.tsx';
import { CutoutPicture } from './paper-cut.tsx';
import { TurnPicture } from './turn-series.tsx';
import { PolygonPicture } from './polygon.tsx';
import { MosaicPicture } from './mosaic.tsx';
import { CraftPicture } from './paper-craft.tsx';
import { BorderPicture } from './border.tsx';
import { PerimeterPicture } from './perimeter.tsx';
import { RectanglePicture } from './rectangle.tsx';
import { StepShapePicture } from './step-shape.tsx';
import { JoinShapesPicture } from './join.tsx';
import { AreaGridPicture } from './area-grid.tsx';
import { UnitGridPicture } from './unit-grid.tsx';
import { TallyPicture } from './tally.tsx';
import { StatTablePicture } from './stat-table.tsx';
import { FrequencyPicture } from './frequency.tsx';
import { DateSpanPicture } from './date-span.tsx';
import { AlmanacPicture } from './almanac.tsx';
import { DayClockPicture } from './day-clock.tsx';
import { SolarTermsPicture } from './solar-terms.tsx';
import { DecimalUnitsPicture } from './decimal-units.tsx';
import { DecimalLinePicture } from './decimal-line.tsx';
import { DecimalOrderPicture } from './decimal-order.tsx';
import { OverlapPicture } from './overlap.tsx';
import { DecimalCardsPicture } from './decimal-cards.tsx';
import { StudyMapPicture } from './study-map.tsx';
import { PartitionPicture } from './partition.tsx';
import { GardenPicture } from './garden.tsx';
import { AwardsPicture } from './awards.tsx';
import { VennPicture } from './venn.tsx';
import { IntegerRingsPicture } from './integer-rings.tsx';
import { PlaceSumPicture } from './place-sum.tsx';
import { ProtractorPicture } from './protractor.tsx';
import { PlaceValuePicture } from './place-value.tsx';
import { BarChartPicture } from './bar-chart.tsx';
import { CourierPicture } from './courier.tsx';
import { DigitGamePicture } from './digit-game.tsx';
import { IntegerLinePicture } from './integer-line.tsx';
import { BatchScalePicture } from './batch-scale.tsx';
import { ProductPuzzlePicture } from './product-puzzle.tsx';
import { LatticePicture } from './lattice.tsx';
import { ProductCardsPicture } from './product-cards.tsx';
import { BoundProductPicture } from './bound-product.tsx';
import { BasketPicture } from './basket.tsx';
import { QuantityPicture } from './quantity.tsx';
import { PacePicture } from './pace.tsx';
import { LinePairPicture } from './line-pair.tsx';
import { SetSquarePicture } from './set-square.tsx';
import { EdgeSortPicture } from './edge-sort.tsx';
import { CreasePicture } from './crease.tsx';
import { QuadPicture } from './quad.tsx';
import { ShapeHuntPicture } from './shape-hunt.tsx';
import { PaperSlicePicture } from './paper-slice.tsx';
import { QuadChangePicture } from './quad-change.tsx';
import { TileAssemblyPicture } from './tile-assembly.tsx';
import { PaperBandPicture } from './paper-band.tsx';
import { HeadingDialPicture } from './heading-dial.tsx';
import { CampusMapPicture } from './campus-map.tsx';
import { TreasurePlanPicture } from './treasure-plan.tsx';
import { TopicTreePicture } from './topic-tree.tsx';
import { NumberWorkshopPicture } from './number-workshop.tsx';
import { ZooMapPicture } from './zoo-map.tsx';
import { PaperAnglePicture } from './paper-angle.tsx';
import { TunnelPicture } from './tunnel.tsx';
import { CagePicture } from './cage.tsx';
import { CageTablePicture } from './cage.tsx';
import { AreaStripPicture } from './area-strip.tsx';
import { SumGridPicture } from './sum-grid.tsx';
import { MakeFormulaPicture } from './make-formula.tsx';
import { CubeViewsPicture } from './cube-views.tsx';
import { OperationLawPicture } from './operation-law.tsx';
import { RegroupPicture } from './regroup.tsx';
import { SplitProductPicture } from './split-product.tsx';
import { DecimalTrackPicture } from './decimal-track.tsx';
import { DecimalPaintPicture } from './decimal-paint.tsx';
import { MetricRankPicture } from './metric-rank.tsx';
import { DecimalShiftPicture } from './decimal-shift.tsx';
import { TriangleHeightPicture } from './triangle-height.tsx';
import { TriangleSortPicture } from './triangle-sort.tsx';
import { StickTrianglePicture } from './stick-triangle.tsx';
import { BraceFramePicture } from './brace-frame.tsx';
import { PolygonFanPicture } from './polygon-fan.tsx';
import { JoinCornersPicture } from './join-corners.tsx';
import { CountTrianglesPicture } from './count-triangles.tsx';
import { DecimalColumnPicture } from './decimal-column.tsx';
import { RideRoutesPicture } from './ride-routes.tsx';
import { FallIntervalsPicture } from './fall-intervals.tsx';
import { SymmetryAxesPicture } from './symmetry-axes.tsx';
import { GridMotionPicture } from './grid-motion.tsx';
import { AxisDistancePicture } from './axis-distance.tsx';
import { FoldStripPicture } from './fold-strip.tsx';
import { ShiftBoardPicture } from './shift-board.tsx';
import { MovePiecePicture } from './move-piece.tsx';
import { MeanPilePicture } from './mean-pile.tsx';
import { LocalWeekPicture } from './local-week.tsx';
import { StackedBarsPicture } from './stacked-bars.tsx';
import { LunchTrayPicture } from './lunch-tray.tsx';
import { LunchPollPicture } from './lunch-poll.tsx';
import { TwoKindsPicture } from './two-kinds.tsx';
import { TriangleCasesPicture } from './triangle-cases.tsx';
import { RectangleCountPicture } from './rectangle-count.tsx';
import { CashBookPicture } from './cash-book.tsx';
import { DecimalPuzzlePicture } from './decimal-puzzle.tsx';
import { DecimalProductPicture } from './decimal-product.tsx';
import { SurveyProductPicture } from './survey-product.tsx';
import { RateStripPicture } from './rate-strip.tsx';
import { TierCostPicture } from './tier-cost.tsx';
import { DecimalDividePicture } from './decimal-divide.tsx';
import { WholePortionsPicture } from './whole-portions.tsx';
import { ExchangeSheetPicture } from './exchange-sheet.tsx';
import { ComparePointsPicture } from './compare-points.tsx';
import { SpinDialPicture } from './spin-dial.tsx';
import { CardMoverPicture } from './card-mover.tsx';
import { PatternBenchPicture } from './pattern-bench.tsx';
import { TryValuesPicture } from './try-values.tsx';
import { EqualPanPicture } from './equal-pan.tsx';
import { AreaLettersPicture } from './area-letters.tsx';
import { GrowthRowsPicture } from './growth-rows.tsx';
import { PairGraphPicture } from './pair-graph.tsx';
import { HundredWindowPicture } from './hundred-window.tsx';
import { AreaTransformPicture } from './area-transform.tsx';
import { AreaRulerPicture } from './area-ruler.tsx';
import { AreaNumbersPicture } from './area-numbers.tsx';
import { AreaUnitsPicture } from './area-units.tsx';
import { BaseHeightsPicture } from './base-heights.tsx';
import { MeasureTrapPicture } from './measure-trap.tsx';
import { LatticeAreaPicture } from './lattice-area.tsx';
import { AreaPartsPicture } from './area-parts.tsx';
import { AreaPaintPicture } from './area-paint.tsx';
import { StackRowsPicture } from './stack-rows.tsx';
import { TileProbePicture } from './tile-probe.tsx';
import { TileStudioPicture } from './tile-studio.tsx';
import { ChanceDrawPicture } from './chance-draw.tsx';
import { SampleLogPicture } from './sample-log.tsx';
import { ChancePaintPicture } from './chance-paint.tsx';
import { ChanceTablePicture } from './chance-table.tsx';
import { DiceTrialPicture } from './dice-trial.tsx';
import { PlantingPicture } from './planting.tsx';
import { BladeTurnPicture } from './blade-turn.tsx';
import { PaperAreaPicture } from './paper-area.tsx';
import { ProductLinePicture } from './product-line.tsx';
import { LegSquaresPicture } from './leg-squares.tsx';
import type { MathPicture } from '../../../schema/book-lesson-part.ts';
import { arrayMetrics, longProductWork, partialX, partialY } from '../../../schema/legacy-math/long-product.ts';
import { byPlace, places, trailing, chunkX, mentalParts, placeX, productActions, productColumns, productExpr } from '../../../schema/legacy-math/product.ts';
import { patternParts } from '../../../schema/legacy-math/product-pattern.ts';
import { seriesPoint, seriesWork } from '../../../schema/legacy-math/pair-series.ts';
import { partWork } from '../../../schema/legacy-math/unit-parts.ts';
import { columnInfo, decimalColumnX, decimalColumns } from '../../../schema/legacy-math/decimal-place.ts';
import { proofRows } from '../../../schema/legacy-math/decimal-proof.ts';
import { rewriteWork } from '../../../schema/legacy-math/decimal-rewrite.ts';
import { compareColumns } from '../../../schema/legacy-math/decimal-compare.ts';
import { changeWork } from '../../../schema/legacy-math/metric-change.ts';
import { bookCounts, examplePrices } from '../../../schema/legacy-math/book-price.ts';
import { approxWork } from '../../../schema/legacy-math/decimal-approx.ts';
import { angleWork } from '../../../schema/legacy-math/triangle-angles.ts';
import { mixWork, mixCoords } from '../../../schema/legacy-math/decimal-mix.ts';
import { scoreWork } from '../../../schema/legacy-math/running-scores.ts';
import { slipWork, moneyText } from '../../../schema/legacy-math/shopping-slip.ts';
import { checkWork } from '../../../schema/legacy-math/double-check.ts';
import { cycleWork } from '../../../schema/legacy-math/cycle-strip.ts';
import { cycleDigits } from '../../../schema/legacy-math/cycle.ts';
import { digitPlace } from '../../../schema/legacy-math/decimal-divide.ts';
import { fractionSign } from '../../../schema/legacy-math/fraction.ts';
import { Pieces, pieceSize, wholePath } from './pieces.tsx';
import { estimateBounds, groupCenter, unitGroups } from '../../../schema/legacy-math/quotient.ts';
import { nameValue, nameColumns } from '../../../schema/legacy-math/decimal-name.ts';
import { divisionGrid, divisionWork } from '../../../schema/legacy-math/division.ts';
import { puzzleSlots, solveDivision } from '../../../schema/legacy-math/division-puzzle.ts';
import { barY, calcPitch, calcX, calcY, tileX } from '../../../schema/legacy-math/geometry.ts';
import { reduceExpression } from '../../../schema/legacy-math/order.ts';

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
type Native = Exclude<Tool, { kind: keyof typeof inputs | 'network' | 'instrument' }>;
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

const usesDrawing = (kind: string): kind is keyof typeof inputs => Object.hasOwn(inputs, kind);

export function MathLessonPicture({ tool, graph, piece, step, fraction, drawing }:
  Omit<MathPicture, 'kind'> & { step: number; fraction: number; drawing?: MathDrawing }) {
  const kind = tool.kind, scripted = usesDrawing(kind), t = Math.max(0, fraction);
  if (scripted) return drawing ? <ProgramPicture key={tool.kind} inputs={inputs[kind]} drawing={drawing}
    tool={tool} step={step} fraction={t} piece={piece}/> : null;
  if (kind === 'instrument') return null; // 当前小问与回看板书由通用宿主挂载。
  if (kind === 'network') return graph && <NetworkPicture graph={graph} step={step} fraction={t}/>;
  const Picture = pictures[kind] as ComponentType<Panel<typeof tool>>;
  return <Picture tool={tool} step={step} fraction={t} piece={piece}/>;
}
