/** 用图尺量平底、竖底和底边以外的高。作答既要有作图，也要给对应的长度和面积。 */
import assert from 'node:assert/strict';
import {rulerInfo,rulerAnswers,rulerFootMark,rulerInk,readRuler,describeRuler,type AreaRuler} from '../src/schema/legacy-math/area-ruler.ts';
import {areaRulerTool,areaRulerProblem} from '../src/schema/legacy-math/area-ruler-source.ts';
const figures:[AreaRuler,string][]=[
  [{kind:'areaRuler',name:'平行四边形',bottom:18,rise:14,offset:6,vertical:true},'2.52'],
  [{kind:'areaRuler',name:'三角形',bottom:24,rise:27,offset:-23},'3.24'],
  [{kind:'areaRuler',name:'三角形',bottom:18,rise:24,offset:27},'2.16'],
  [{kind:'areaRuler',name:'三角形',bottom:43,rise:25,offset:0},'5.375'],
  [{kind:'areaRuler',name:'梯形',top:38,bottom:23,rise:18,offset:-8},'5.49'],
  [{kind:'areaRuler',name:'长方形',bottom:15,rise:24,offset:0},'3.6'],
];
for(const [tool,key] of figures){
  const {keys,demo}=rulerAnswers(tool),{anchors,low,high}=rulerInfo(tool);
  assert.equal(key,keys.at(-1));
  const b=keys.map((_,i)=>!i?{...tool,kind:'rulerFoot' as const,label:'作高'}:
    {kind:'decimalKeys' as const,mode:'等值' as const,label:'量一量',suffix:i===keys.length-1?'平方厘米':'厘米'});
  assert.ok(areaRulerTool.safeParse(tool).success);
  assert.equal(areaRulerProblem(tool,b,demo,keys.map(k=>[k])),undefined);
  assert.ok(areaRulerProblem(tool,b,demo,keys.map(()=>['1'])));
  for(const x of anchors){
    const good=rulerInk(tool,x,x);
    assert.equal(rulerFootMark(tool,good),keys[0]);
    assert.equal(describeRuler(tool,good).includes('延长线'),x<0||x>tool.bottom);
    assert.notEqual(rulerFootMark(tool,rulerInk(tool,x,x===high?low:high)),keys[0]);
    assert.equal(readRuler(tool,rulerInk(tool,x,high+1)),undefined);
  }
}
assert.ok(!areaRulerTool.safeParse({...figures[0][0],offset:2000}).success);

const trapezoid={kind:'areaRuler',name:'梯形',top:22,bottom:42,rise:19,offset:13,identify:true} as const;
const edges=['AB','BC','CD','DA'];
const cells=[
  {kind:'choice' as const,label:'平行边',choices:edges,many:true as const},
  {kind:'choice' as const,label:'平行的一组',choices:['两底','两腰']},
  {kind:'choice' as const,label:'另外两条',choices:['两底','两腰']},
];
const {demo,keys}=rulerAnswers(trapezoid);
const marks=keys.map(k=>[k]);
assert.ok(areaRulerTool.safeParse(trapezoid).success);
for(const change of [{drawOnly:true},{vertical:true},{name:'三角形',top:undefined},{top:42}]){
  assert.ok(!areaRulerTool.safeParse({...trapezoid,...change}).success);
}
assert.deepEqual(keys,['AB、CD','两底','两腰']);
assert.equal(areaRulerProblem(trapezoid,cells,demo,marks),undefined);
assert.ok(areaRulerProblem(trapezoid,cells,demo,[['BC、DA'],...marks.slice(1)]));
assert.ok(areaRulerProblem(trapezoid,cells,demo,[marks[0],marks[2],marks[1]]));
assert.ok(areaRulerProblem(trapezoid,cells,demo.slice(1),marks));
for(const change of [{many:undefined},{choices:[...edges].reverse()}]){
  assert.ok(areaRulerProblem(trapezoid,[{...cells[0],...change},...cells.slice(1)],demo,marks));
}
