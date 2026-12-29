/** 仅为未声明随书答卷的历史小问解读旧笔。新稿交给公开投影和作答图。 */
import type { MathLessonPlan } from '../../../schema/book-activity.ts';
import type { BookInk } from '../../../schema/lesson.ts';
import type { mathSlot } from '../../journal/book-lesson-slot.ts';
import { lessonExtras } from '../../../schema/book-squares.ts';
import { placeEntry } from '../../../schema/legacy-math/place-value.ts';
import { wheelText } from '../../../schema/legacy-math/number-wheel.ts';
import { sampleRecord } from '../../../schema/legacy-math/batch-scale.ts';
import { readPairPlot, pairType } from '../../../schema/legacy-math/line-pair.ts';
import { squareRecord } from '../../../schema/legacy-math/set-square.ts';
import { readEdges, edgeName } from '../../../schema/legacy-math/edge-sort.ts';
import { tracedLoops } from '../../../schema/legacy-math/shape-hunt.ts';
import { readPaperCuts, cutSummary } from '../../../schema/legacy-math/paper-slice.ts';
import { readAssembly, assemblyName, pieceNames } from '../../../schema/legacy-math/tile-assembly.ts';
import { readLandmarks, describeMap } from '../../../schema/legacy-math/treasure-plan.ts';
import { describeNumber, numberFromTable } from '../../../schema/legacy-math/number-workshop.ts';
import { readZoo, describeZoo } from '../../../schema/legacy-math/zoo-map.ts';
import { describeArc } from '../../../schema/legacy-math/paper-angle.ts';
import { describeCage } from '../../../schema/legacy-math/cage.ts';
import { sumDescription } from '../../../schema/legacy-math/sum-grid.ts';
import { formulaKeysMark } from '../../../schema/legacy-math/make-formula.ts';
import { describeCubes } from '../../../schema/legacy-math/cube-views.ts';
import { scaleDescription } from '../../../schema/legacy-math/decimal-track.ts';
import { fillDescription } from '../../../schema/legacy-math/decimal-paint.ts';
import { rankDescription } from '../../../schema/legacy-math/metric-rank.ts';
import { altitudeDescription } from '../../../schema/legacy-math/triangle-height.ts';
import { describeDiagonals } from '../../../schema/legacy-math/polygon-fan.ts';
import { seatDescription } from '../../../schema/legacy-math/decimal-column.ts';
import { describeAxes } from '../../../schema/legacy-math/symmetry-axes.ts';
import { areaNotes } from '../../../schema/legacy-math/paper-area.ts';
import { describeGridLines } from '../../../schema/legacy-math/grid-motion.ts';
import { describeShift } from '../../../schema/legacy-math/shift-board.ts';
import { describePour } from '../../../schema/legacy-math/mean-pile.ts';
import { weekSummary } from '../../../schema/legacy-math/local-week.ts';
import { traySummary } from '../../../schema/legacy-math/lunch-tray.ts';
import { pollSummary } from '../../../schema/legacy-math/lunch-poll.ts';
import { exchangeSummary } from '../../../schema/legacy-math/two-kinds.ts';
import { describePattern } from '../../../schema/legacy-math/pattern-bench.ts';
import { describeWindow } from '../../../schema/legacy-math/hundred-window.ts';
import { describeRuler } from '../../../schema/legacy-math/area-ruler.ts';
import { describeLattice } from '../../../schema/legacy-math/lattice-area.ts';
import { describePaint } from '../../../schema/legacy-math/area-paint.ts';
import { describeDraft } from '../../../schema/legacy-math/tile-studio.ts';
import { describeTrial } from '../../../schema/legacy-math/sample-log.ts';
import { describeScheme } from '../../../schema/legacy-math/chance-paint.ts';
import { describeRolls } from '../../../schema/legacy-math/dice-trial.ts';
import { treeSummary } from '../../../schema/legacy-math/planting.ts';
import { describeBlade } from '../../../schema/legacy-math/blade-turn.ts';
import { readTerms } from '../../../schema/legacy-math/quantity.ts';
import { basketLine, readBaskets } from '../../../schema/legacy-math/basket.ts';
import { productLine, readPicks } from '../../../schema/legacy-math/product-cards.ts';
import { dealText, readDeal } from '../../../schema/legacy-math/digit-game.ts';
import { longDigits } from '../../../schema/legacy-math/calculator.ts';
import { commandMark, programText, readCommands } from '../../../schema/legacy-math/courier.ts';
import { barValues, chartSlots, topOfChart } from '../../../schema/legacy-math/bar-chart.ts';
import { rightAt } from '../../../schema/legacy-math/straight.ts';
import { readFleet, fleetName, transportName, seats, cost } from '../../../schema/legacy-math/rental.ts';
import { tripTicks } from '../../../schema/legacy-math/meeting.ts';
import { readBricks, units as wallUnits } from '../../../schema/legacy-math/wall.ts';
import { readCut } from '../../../schema/legacy-math/snip.ts';
import { cornerList, cornerPlace, readTags, choseNone } from '../../../schema/legacy-math/corners.ts';
import { triangleInfo } from '../../../schema/legacy-math/triangle.ts';
import { vertices, closes, rectangleSize, parallelPairs } from '../../../schema/legacy-math/polygon.ts';
import { tileRead, tileContour, mat, stampNames } from '../../../schema/legacy-math/mosaic.ts';
import { edgeParts, readPaint } from '../../../schema/legacy-math/border.ts';
import { dividerMark, readDividers } from '../../../schema/legacy-math/partition.ts';
import { allNames, memberPlaces } from '../../../schema/legacy-math/venn.ts';
import { gridOpening, readAngles, kinds as angleKinds } from '../../../schema/legacy-math/angle.ts';
import { readStrides } from '../../../schema/legacy-math/compass.ts';
import { readLinks } from '../../../schema/legacy-math/network.ts';
import { segmentEnds } from '../../../schema/legacy-math/ruler.ts';
import { faceMarks, faceNames } from '../../../schema/legacy-math/fold.ts';
import { serialDigits } from '../../../schema/legacy-math/code.ts';
import { mathMark } from '../../../schema/legacy-math/mark.ts';
import { mathPrintedText } from '../../../schema/legacy-math/options.ts';

export function previousPaper(spec: MathLessonPlan, slot: NonNullable<ReturnType<typeof mathSlot>>, zone: string,
  cell: string, position: string, strokes: BookInk['ink'], cells?: BookInk['cells']) {
  const graph = slot.blank;
  if (graph.kind==='placeKeys' && graph.entry==='自选') {
    const digits=placeEntry(graph,strokes);
    return position+(digits?'孩子自己举的数是'+digits+'，只按位数和首位核对。':'');
  }
  if (slot.part.tool.kind==='paperArea'&&slot.part.tool.task==='格点六边形') {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    const answer=mathMark(graph,strokes);
    return position+(answer?'孩子填了'+answer+'平方厘米。':'')+areaNotes(cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
  }
  if (slot.part.tool.kind==='placeValue' && slot.part.tool.wheel) {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    const data=cells?.[lessonExtras(zone,group,spec.page)[2]]??[];
    const text=wheelText(data,String(slot.part.tool.n).length);
    return position+'原题只核对书上示例的读法。'+(text?'孩子自己按顺序转出'+text+'，另作口头读写练习。':'');
  }
  if (slot.part.tool.kind==='localWeek') {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    return position+weekSummary(cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
  }
  if (slot.part.tool.kind==='lunchPoll') {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    return position+pollSummary(slot.part.tool,cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
  }
  if (slot.part.tool.kind==='twoKinds') {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    return position+exchangeSummary(slot.part.tool,cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
  }
  if (slot.part.tool.kind==='batchScale') {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    const data=cells?.[lessonExtras(zone,group,spec.page)[2]]??[];
    const obs=sampleRecord(slot.part.tool,data);
    return position+'核对书上假设下的推算。'+(obs?'孩子另记了实测值，按这个条件讨论差异。'+obs+'。':'');
  }
  if (graph.kind==='pairPlot') {
    const v=readPairPlot(strokes);
    return position+(v?'已定'+v.points.length+'个点。'+(v.chosen?'孩子选了'+v.chosen+'。':'')+
      (v.points.length===4?'按所画方向，两条直线'+pairType(v.points)+'。':''):'');
  }
  if (graph.kind==='setLine') {
    return position+squareRecord(graph.mode,strokes);
  }
  if (graph.kind==='edgeGroups'&&slot.part.tool.kind==='edgeSort') {
    const v=readEdges(graph.size,graph.paint,strokes),t=slot.part.tool;
    return position+(v?'孩子标出的组有'+(v.groups.map(ns=>ns.map(i=>edgeName(t,i)).join('和')).join('，')||'零组')+
      '。'+(v.draft!==undefined?'还选了'+edgeName(t,v.draft)+'。':''):'');
  }
  if (graph.kind==='shapeLoops') {
    const traced=tracedLoops(graph,strokes);
    return position+(traced?'已围出'+(traced.done.join('、')||'零个')+(traced.path?'，还点到'+traced.path:'')+'。':'');
  }
  if (graph.kind==='sliceLines') {
    const work=readPaperCuts(graph.task,strokes);
    return position+(work?cutSummary(work):'');
  }
  if (graph.kind==='assembly') {
    const pieces=readAssembly(strokes);
    return position+(pieces?.length?'选了'+pieces.map(([k,r,x,y])=>pieceNames[k]+'放在第'+(x+1)+'列第'+(y+1)+'行'+
      (r>=4?'，翻面后':'，')+'顺时针转'+r%4+'个直角').join('。')+'。外框为'+(assemblyName(pieces)??'尚未围成四边形')+'。':'');
  }
  if (graph.kind==='landmarks') {
    const draft=readLandmarks(strokes);
    return position+(draft?describeMap(draft):'');
  }
  if (slot.part.tool.kind==='numberWorkshop') {
    if (graph.kind==='ownNumber') return position+describeNumber(graph.mode,strokes);
    const ids=spec.groups.flat();
    const row=spec.fields[spec.parts.indexOf(slot.part)].map(i=>cells?.[spec.page+'.'+ids[i]]??[]);
    return position+'孩子在数位表里写了'+numberFromTable(row).replaceAll(' ','空')+'。从最高的非空数位读，核对是否大于一亿。';
  }
  if (graph.kind==='zooTrip') {
    const route=readZoo(graph.mode,strokes);
    return position+(route?describeZoo(route):'');
  }
  if (graph.kind==='paperArc') {
    return position+describeArc(graph.mode,strokes);
  }
  if (graph.kind==='legPairs') {
    return position+describeCage(graph,strokes);
  }
  if (graph.kind==='sumGroups') return position+sumDescription(graph,strokes);
  if (graph.kind==='formulaKeys') {
    const line=formulaKeysMark(graph,strokes);
    return position+(line?'孩子排的是'+line+'。':'');
  }
  if (graph.kind==='cubeMarks') return position+describeCubes(graph,strokes);
  if (graph.kind==='factorCut') {
    const cut=mathMark(graph,strokes);
    return position+(cut?'把'+graph.whole+'拆成了'+cut+'和'+(graph.whole-Number(cut))+'。':'还没有选好拆法。');
  }
  if (graph.kind==='scalePoints') return position+scaleDescription(graph,strokes);
  if (graph.kind==='decimalFill') return position+fillDescription(graph.view,strokes);
  if (graph.kind==='rankCards') return position+rankDescription(graph,strokes);
  if (graph.kind==='altitude') return position+altitudeDescription(graph,strokes);
  if (graph.kind==='diagonals') return position+describeDiagonals(graph,strokes);
  if (graph.kind==='columnSeat') return position+seatDescription(graph,strokes);
  if (graph.kind==='axisMarks') return position+describeAxes(graph,strokes);
  if (graph.kind==='latticeTrace') {
    const work=position+describeGridLines(graph,strokes);
    if(slot.part.tool.kind!=='gridMotion'||!slot.part.tool.freeSheet)return work;
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    const free=cells?.[lessonExtras(zone,group,spec.page)[2]];
    return work+(free?.length?'另在空白纸上自由画了'+free.length+'条线段，按孩子的意图讨论，不按平移练习核对。':'');
  }
  if (graph.kind==='shiftPath') return position+describeShift(graph,strokes);
  if (graph.kind==='pourMoves') return position+describePour(graph,strokes);
  if (slot.part.tool.kind==='lunchTray') {
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    return position+traySummary(slot.part.tool,graph.kind==='lunchCodes'?strokes:cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
  }
  if (graph.kind==='patternTiles') return position+describePattern(graph,strokes);
  if (graph.kind==='windowNumbers') return position+describeWindow(graph,strokes);
  if (graph.kind==='rulerFoot') return position+describeRuler(graph,strokes);
  if (graph.kind==='latticePath') return position+describeLattice(graph,strokes);
  if (graph.kind==='paintedArea') return position+describePaint(graph,strokes);
  if (graph.kind==='tileDraft') return position+describeDraft(graph,strokes);
  if (graph.kind==='trialMarks') return position+describeTrial(graph,strokes);
  if (graph.kind==='chanceFill') return position+describeScheme(graph,strokes);
  if (graph.kind==='rollPaper') return position+describeRolls(graph,strokes);
  if (graph.kind==='treeRow') return position+treeSummary(graph,strokes);
  if (graph.kind==='bladeInk') return position+describeBlade(graph,strokes);
  if (graph.kind==='terms') {
    const parts=readTerms(graph.family,strokes);
    return position+(parts&&strokes.length?'孩子拼的是'+graph.label+'＝'+parts.map(v=>v||'□').join('')+'。':'');
  }
  if (graph.kind==='baskets' && slot.part.tool.kind==='basket') {
    const shop=slot.part.tool, state=readBaskets(graph.columns,strokes);
    if (!state) return position;
    const items=state.rows.filter(r=>r.chosen).map(r=>basketLine(shop,r.counts));
    return position+'记下了'+state.rows.length+'种买法，选中'+items.length+'种。'+
      (items.length?items.join('，')+'。':'')+(state.draft.some(Boolean)?'还在摆'+basketLine(shop,state.draft)+'。':'');
  }
  if (graph.kind==='cardMaximum') {
    const picks=readPicks(graph.cards,strokes);
    if (!picks) return position;
    const chosen=picks.chosen;
    return position+'孩子已记下'+picks.list.length+'种摆法。'+
      (chosen?'选的是'+productLine(chosen)+'。':'还没选定。')+
      '最近试过的有'+(picks.list.slice(-3).map(productLine).join('、')||'零种')+'。按所选的积核对，可能有并列的摆法。';
  }
  if (graph.kind==='deal') {
    const deal=readDeal(strokes);
    return position+(deal?'按孩子实际摆的两行比较。'+dealText(deal)+'。最高位若为零，要按实际位数读。':'');
  }
  if (graph.kind === 'commands') {
    const p=readCommands(strokes);
    return position+(p?.codes.length?'孩子编排的指令是'+programText(p)+'。执行结果为'+commandMark(strokes)+'。':'还没有编排指令。');
  }
  if (slot.part.tool.kind === 'barChart' && (graph.kind === 'barHeights' || slot.part.tool.ask === '调查')) {
    const chart=slot.part.tool, survey=chart.ask==='调查';
    const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
    const data=survey?cells?.[lessonExtras(zone,group,spec.page)[2]]??[]:strokes;
    const slots=chartSlots(chart).filter(s=>!s.given);
    const values=barValues(slots.length,survey?999:topOfChart(chart),data);
    if(!values) return position;
    return position + (survey?'调查人数由孩子记录，允许并列。':'所画直条，不含书上已给的。') +
      slots.map(({item,name},i)=>item+(chart.series.length>1?'的'+name:'')+
        (values[i]===undefined?'未画':values[i]+chart.unit)).join('，')+'。';
  }
  if (graph.kind === 'strides' && slot.part.tool.kind === 'transfer') {
    const pts = readStrides(graph, strokes);
    if (!pts) return position;
    const tool = slot.part.tool;
    const segments = pts.slice(1).map((n,i) => (n>pts[i]?'向右':'向左') + (tool.source === '图尺'
      ? Math.abs(n-pts[i]) + '毫米' : Math.abs(n-pts[i]) === tool.length ? '取了一段与样线一样长的线段' :
        Math.abs(n-pts[i]) < tool.length ? '取的一段比样线短' : '取的一段比样线长'));
    return position + '孩子已定起点。' + (segments.length ? '接着' + segments.join('，') + '。' : '');
  }
  if (graph.kind === 'fleet' && slot.part.tool.kind === 'rental') {
    const data=readFleet(graph,strokes);
    if (!data) return position;
    const t=slot.part.tool;
    if(t.compare){
      const show=(p:[number,number])=>transportName(t,p)+'，共'+seats(t,p)+'个座位，'+cost(t,p)+'元。';
      return position+(data.draft.some(Boolean)?'孩子选了'+show(data.draft):'还没有选择。')+
        (data.rows.length?'另有试摆记录。'+data.rows.map(show).join(''):'');
    }
    const records=data.rows.length?'孩子已记下'+data.rows.map(fleetName).join('。')+'。':'还没记下方案。';
    return position+records+(data.draft.some(Boolean)?'正在试摆'+fleetName(data.draft)+'。':'');
  }
  if (graph.kind === 'trip' && slot.part.tool.kind === 'meeting') {
    const ns=tripTicks(graph,strokes);
    if (!ns?.length) return position;
    const t=slot.part.tool, records=ns.flatMap((n,i)=>i%2?[]:[
      '再过'+(i/2+1)*t.minutes+'分钟，王叔叔距左端'+n+'格，'+
      (ns[i+1]===undefined?'还没标李叔叔':('李叔叔距右端'+(t.parts-ns[i+1])+'格'))]);
    return position + '孩子从题图已有的位置起接着画。' + records.join('。') + '。';
  }
  if (graph.kind === 'bricks') {
    const ns=readBricks(graph,strokes);
    if (!ns?.length) return position;
    return position + '孩子依次取出' + wallUnits(ns).join('、') + '。' +
      (graph.mode==='拼满'?'让孩子看看拼起来的纸带和整条的终点在哪里。':'让孩子指出相邻的两块哪块更长。');
  }
  if (graph.kind === 'cut') {
    const s = readCut(strokes);
    if (!s?.cut) return position + (s?.a!==undefined?'孩子选了剪口的一端。':'');
    const left = s.side===undefined ? '还没有选要留下的那块。' :
      '剪掉的一块有'+s.cut.parts[1-s.side].length+'个角，留下的有'+s.cut.parts[s.side].length+'个角。';
    return position + '孩子的剪口' + (s.cut.mode==='不经过顶点'?'': '经过') + s.cut.mode + '。' + left;
  }
  if (graph.kind === 'tags' && slot.part.tool.kind === 'corners') {
    if (choseNone(strokes)) return position + (graph.mode==='标直角'?'孩子选了没有直角。':'孩子选了没有角。');
    const tags = readTags(graph, strokes);
    if (!tags?.size) return position;
    const tool = slot.part.tool, list = cornerList(tool);
    return position + '孩子标了' + [...tags].map(([i,k])=>{
      const w=list[i];
      return cornerPlace(tool,w) + (k ? '，选作'+angleKinds[k-1] : '') +
        '，此处' + (w.type?'是'+w.type:'接着弧线');
    }).join('。') + '。';
  }
  if (graph.kind === 'outline') {
    return position + strokes.map((row,i)=>{
      const head='第'+(i+1)+'幅';
      if (!closes(row)) return head+'点了'+row.length+'个点，还没有回到起点。';
      const corners=vertices(row), sides=rectangleSize(row);
      return head + (sides ? '相邻两边各长'+sides.map(n=>Number(n.toFixed(2))).join('格和')+'格，四个角都是直角。' :
        corners?.length===3 ? triangleInfo(corners)!.description+'。' :
        corners?.length===4 ? '四边形有'+parallelPairs(corners)+'组平行的对边。' :
        corners ? '封闭图形有'+corners.length+'条边。' : '可以请孩子检查有没有交叉或原路折返。');
    }).join('');
  }
  if (graph.kind === 'mosaicTiles') {
    const ss=tileRead(graph.kit,strokes);
    if(!ss?.length)return position;
    const c=tileContour(graph.kit,ss), names=stampNames(graph.kit);
    return position+'孩子摆了'+ss.length+'块，题目要再摆的总数是'+mat(graph.kit).count+'块。'+
      '从左上起，按每块外框的左上格定位。'+ss.map(([i,r,x,y])=>
        names[i]+'在第'+(y+1)+'行第'+(x+1)+'列'+(r>=4?'，翻过面':'')+'，顺时针转了'+(r%4)+'次四分之一圈').join('。')+
      '。当前拼图'+(c.issue??'外面一圈有'+c.corners.length+'条边')+'。';
  }
  if (graph.kind === 'paint') {
    const list=readPaint(graph,strokes)??[],n=edgeParts(graph.shape).length;
    const missing=edgeParts(graph.shape).flatMap((_,i)=>list.includes(i)?[]:[i+1]);
    return position+(missing.length?'从图上起点顺着边看，还没描到第'+missing.join('、')+'段。':'外面一周已经描完。')+
      (graph.surface?(list.includes(n)?'内部已经涂色。':'内部还没涂色。'):'');
  }
  if (graph.kind === 'dividers') {
    const ids=readDividers(graph,strokes);
    if(!ids?.length)return position;
    const marks=ids.map(i=>i<graph.width-1?'距左边'+(i+1)+'分米的竖线':'距上边'+(i-graph.width+2)+'分米的横线');
    return position+'画了'+marks.join('、')+'。'+dividerMark(graph,strokes)+'。';
  }
  if (graph.kind === 'members') {
    const groups=memberPlaces(graph,strokes);
    if(!groups||!strokes.length)return position;
    const detail=groups.map((g,i)=>['左边','中间','右边'][i]+'放了'+(g.join('、')||'零人'));
    const left=allNames(graph).filter(n=>!groups.some(g=>g.includes(n)));
    return position+detail.join('，')+'。'+(left.length?'还没摆的是'+left.join('、')+'。':'');
  }
  if (graph.kind === 'angles') {
    const rows = readAngles(graph, strokes);
    if (!rows?.some(row=>row.dots.length)) return position;
    const detail = rows.map(({dots,name},i) => '第' + (i+1) + '个角' + (dots.length < 3
      ? ['还没动笔','定了顶点','画了一条边'][dots.length] : '画出' + (gridOpening(dots)?.name ?? '两条共线的边')) +
      (name ? '，孩子选的是「' + name + '」' : ''));
    return position + detail.join('。') + '。' + (graph.count===3 ? '只给老师的核对结果为「' + (mathMark(graph,strokes)??'尚未完成') + '」。' : '');
  }
  if (graph.kind === 'trace') {
    const line = mathMark(graph, strokes);
    const tool=slot.part.tool;
    if(line && tool.kind==='straight' && typeof tool.through!=='string' && line.startsWith('直线')){
      const count=rightAt(tool,line.slice(2)).length;
      return position + '孩子画了「' + line + '」。现在图内共有' + count + '个直角。先请孩子指出原有的和新添的各在哪里。';
    }
    return position + (line ? '孩子画了「' + line + '」。' : '还没画出经过两点的线。');
  }
  if (graph.kind === 'faces') {
    const digits = faceMarks(strokes);
    return position + (digits?.some(Boolean) ? '除前面外，孩子在展开图从上往下、从左往右依次标了「' +
      digits.map(v=>v ? faceNames[v] : '□').join('、') + '」。' : '');
  }
  if (graph.kind === 'longDigits') {
    const text = longDigits(strokes);
    return position + (text ? '孩子从左往右写了「' + text + '」，共' + text.length + '位。' : '');
  }
  if (graph.kind === 'serial') {
    const digits = serialDigits(graph.places, strokes);
    return position + (digits?.some(Boolean) ? '孩子已经编到「' + digits.map(v=>v || '□').join('') + '」。开头的零也占一位。' : '');
  }
  if (graph.kind === 'links') {
    const lines = readLinks(graph,strokes);
    if (!lines?.length) return position;
    const name = (i:number) => graph.dots[i].name;
    const seen = graph.rule === 'path' ? [name(0),...lines.map(([,b])=>name(b))].join('、') :
      lines.map(([a,b])=>name(a) + '与' + name(b)).join('，');
    return position + (graph.rule === 'path' ? '按先后经过' : '已经连了') + '「' + seen + '」。';
  }
  if (slot.part.tool.kind === 'ruler' || slot.part.tool.kind === 'perimeter') {
    const ends = segmentEnds(slot.part.tool.limit, strokes);
    const measured = slot.blank.kind === 'segment' && ends
      ? '孩子的起点和终点在' + ends[0] + '毫米和' + ends[1] + '毫米处，相隔' + Math.abs(ends[1] - ends[0]) + '毫米。'
      : '';
    return position + '尺与图一起缩放，用图内刻度数小格。' + measured;
  }
  const chosen = mathMark(slot.blank, strokes);
  if (chosen && slot.blank.kind === 'decimalKeys') {
    const printed = mathPrintedText(slot.blank, chosen);
    return position + '孩子填了「' + printed + '」。' + (printed !== chosen ? '省略号由题面提供。' : '');
  }
  return position +
    (chosen && slot.blank.kind === 'shade' ? '孩子涂的数量是「' + chosen + '」' +
      (slot.blank.colors ? '，先红后蓝。' : '。') : chosen ? '孩子选的是「' + chosen + '」。' : '');
}
