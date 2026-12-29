/** 组合面积不随点序或整体平移变化。检查同色多片、孔洞、零面积和漏掉的减号。 */
import assert from 'node:assert/strict';
import {outlineArea,piecesWork,type AreaParts} from '../src/schema/legacy-math/area-parts.ts';
import {areaPartsTool,areaPartsProblem} from '../src/schema/legacy-math/area-parts-source.ts';
const letter:AreaParts={kind:'areaParts',method:'逐块合计',unit:'平方厘米',pieces:[
  {color:'蓝',name:'外框',faces:[[[0,0],[10,0],[6,12],[4,12]]]},
  {color:'黄',name:'上孔',faces:[[[3.5,6],[6.5,6],[5,10]]],cut:true},
  {color:'橙',name:'下口',faces:[[[2,0],[8,0],[7,4],[3,4]]],cut:true}
]};
assert.ok(areaPartsTool.safeParse(letter).success);
const result=piecesWork(letter)!;
assert.deepEqual(result.keys,['72','6','20','46']);
for(const p of letter.pieces){
  const ps=p.faces[0];
  assert.equal(outlineArea(ps),outlineArea(ps.slice().reverse().map(([x,y])=>[x-35,y+12])));
}
const blanks=result.keys.map(()=>({kind:'decimalKeys' as const,label:'面积',mode:'等值' as const,suffix:'平方厘米'}));
const keys=result.keys.map(v=>[v]);
assert.ok(!areaPartsProblem(letter,blanks,result.demo,keys));
assert.ok(areaPartsProblem(letter,blanks,result.demo,[...keys.slice(0,3),['98']]));
assert.ok(!areaPartsTool.safeParse({...letter,pieces:letter.pieces.slice().reverse()}).success);
const sample:AreaParts={...letter,method:'涂色',pieces:[
  {name:'红花',color:'红',faces:[[[0,0],[3,0],[0,4]],[[3,0],[3,4],[0,4]]]},
  {name:'黄花',color:'黄',faces:[[[3,0],[3,4],[6,0]]]}
]};
assert.deepEqual(piecesWork(sample)?.keys,['12']);
assert.equal(piecesWork(sample)?.sum,18);
assert.ok(!areaPartsTool.safeParse({...sample,pieces:[sample.pieces[0],sample.pieces[0]]}).success);
