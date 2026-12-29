/**
 * 历史版按需答卷的样式。以文本载入并由旧卷挂载，避免打包器把动态入口的样式并入全局舞台。
 * 这些文件仅来自本地构建，书中脚本的样式仍逐条校验并限制到当前一行。
 */
import areaStrip from './area-strip.css' with { type: 'text' };
import awards from './awards.css' with { type: 'text' };
import barChart from './bar-chart.css' with { type: 'text' };
import basket from './basket.css' with { type: 'text' };
import cage from './cage.css' with { type: 'text' };
import calculator from './calculator.css' with { type: 'text' };
import courier from './courier.css' with { type: 'text' };
import cubeViews from './cube-views.css' with { type: 'text' };
import dateSpan from './date-span.css' with { type: 'text' };
import decimalCards from './decimal-cards.css' with { type: 'text' };
import decimalPaint from './decimal-paint.css' with { type: 'text' };
import decimalTrack from './decimal-track.css' with { type: 'text' };
import decimalUnits from './decimal-units.css' with { type: 'text' };
import digitGame from './digit-game.css' with { type: 'text' };
import division from './division.css' with { type: 'text' };
import edgeSort from './edge-sort.css' with { type: 'text' };
import frequency from './frequency.css' with { type: 'text' };
import integerRings from './integer-rings.css' with { type: 'text' };
import lattice from './lattice.css' with { type: 'text' };
import lesson from './lesson.css' with { type: 'text' };
import linePair from './line-pair.css' with { type: 'text' };
import makeFormula from './make-formula.css' with { type: 'text' };
import meanPile from './mean-pile.css' with { type: 'text' };
import metricRank from './metric-rank.css' with { type: 'text' };
import mirror from './mirror.css' with { type: 'text' };
import mosaic from './mosaic.css' with { type: 'text' };
import motion from './motion.css' with { type: 'text' };
import numberWheel from './number-wheel.css' with { type: 'text' };
import numberWorkshop from './number-workshop.css' with { type: 'text' };
import operationLaw from './operation-law.css' with { type: 'text' };
import pace from './pace.css' with { type: 'text' };
import paperAngle from './paper-angle.css' with { type: 'text' };
import paperCut from './paper-cut.css' with { type: 'text' };
import paperSlice from './paper-slice.css' with { type: 'text' };
import placeSum from './place-sum.css' with { type: 'text' };
import placeValue from './place-value.css' with { type: 'text' };
import productCards from './product-cards.css' with { type: 'text' };
import product from './product.css' with { type: 'text' };
import protractor from './protractor.css' with { type: 'text' };
import quantity from './quantity.css' with { type: 'text' };
import rectangle from './rectangle.css' with { type: 'text' };
import setSquare from './set-square.css' with { type: 'text' };
import shapeHunt from './shape-hunt.css' with { type: 'text' };
import solarTerms from './solar-terms.css' with { type: 'text' };
import statTable from './stat-table.css' with { type: 'text' };
import sumGrid from './sum-grid.css' with { type: 'text' };
import tagLines from './tag-lines.css' with { type: 'text' };
import tally from './tally.css' with { type: 'text' };
import tileAssembly from './tile-assembly.css' with { type: 'text' };
import topicTree from './topic-tree.css' with { type: 'text' };
import treasurePlan from './treasure-plan.css' with { type: 'text' };
import tunnel from './tunnel.css' with { type: 'text' };
import venn from './venn.css' with { type: 'text' };
import zooMap from './zoo-map.css' with { type: 'text' };

export const oldStyles = [
  areaStrip, awards, barChart, basket, cage, calculator,
  courier, cubeViews, dateSpan, decimalCards, decimalPaint, decimalTrack,
  decimalUnits, digitGame, division, edgeSort, frequency, integerRings,
  lattice, lesson, linePair, makeFormula, meanPile, metricRank,
  mirror, mosaic, motion, numberWheel, numberWorkshop, operationLaw,
  pace, paperAngle, paperCut, paperSlice, placeSum, placeValue,
  productCards, product, protractor, quantity, rectangle, setSquare,
  shapeHunt, solarTerms, statTable, sumGrid, tagLines, tally,
  tileAssembly, topicTree, treasurePlan, tunnel, venn, zooMap,
].join('\n');
