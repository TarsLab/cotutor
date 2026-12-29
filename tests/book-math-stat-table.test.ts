/** 用同一份数据正放、转置，核实两种合表的手势、0 的落笔和各组比较。 */
import assert from 'node:assert/strict';
import { statSheets,type StatTable } from '../src/schema/legacy-math/stat-table.ts';
import { statTableTool,statTableProblem } from '../src/schema/legacy-math/stat-table-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const num={kind:'digits' as const,label:'数量'},item={kind:'choice' as const,label:'项目',choices:['甲','乙','丙']};
const rows=[{name:'上周',values:[0,4,9]},{name:'这周',values:[5,3,1]}];
const t:StatTable={kind:'statTable',topic:'项目',items:item.choices,rows,ask:'移入',from:0};
assert.equal(statTableProblem(t,[num,num,num],[['0'],['4'],['9']]),undefined);
assert.ok(statTableProblem(t,[num,num,num],[['5'],['3'],['1']]));
const read:StatTable={...t,from:undefined,ask:'合计和最多'};
assert.equal(statTableProblem(read,[num,num,num,item,item],[['13'],['9'],['22'],['丙'],['甲']]),undefined);
assert.ok(statTableProblem({...read,rows:[{name:'并列',values:[8,8,0]}]},[num,item],[['16'],['甲']]));
for(const invalid of [{...t,from:2},{...t,from:undefined},{...t,byItem:true},{...t,items:['甲','乙']},{...t,rows:[rows[0],rows[0]]}])
  assert.ok(!statTableTool.safeParse(invalid).success);
const gram={kind:'expression' as const,label:'克'};
const milk:StatTable={...t,items:['碳水化合物','蛋白质','脂肪'],rows:[{name:'豆浆',values:[1.2,3,1.6]},{name:'牛奶',values:[4.9,3.3,3.6]}]};
assert.ok(statTableTool.safeParse(milk).success);
assert.equal(statTableProblem(milk,[gram,num,gram],[['1.2'],['3'],['1.6']]),undefined);
assert.ok(statTableProblem(milk,[gram,num,gram],[['1.6'],['3'],['1.2']]));
assert.ok(statTableProblem(milk,[num,num,num],[['1.2'],['3'],['1.6']]));
assert.equal(statTableProblem({...milk,ask:'各组合计',from:undefined},[gram,gram,gram],[['5.8'],['11.8'],['17.6']]),undefined);
assert.ok(!statTableTool.safeParse({...t,rows:[{name:'样品',values:[0.04,1,2]}]}).success);
for(const vertical of [true,undefined] as const)for(let n=2;n<=6;n++)for(let m=1;m<=3;m++){
  const items=Array.from({length:n},(_,i)=>String(i));
  const rows=Array.from({length:m},(_,k)=>({name:String(k),values:items.map(Number)}));
  for(let from=0;from<m;from++){
    const tool={...t,rows,items,from,vertical};
    assert.ok(statTableTool.safeParse(tool).success);
    const {cell,at,source,target}=statSheets(tool);
    for(let j=-1;j<n;j++){
      for(let k=-1;k<m;k++){
        const {x,y,w,h}=cell(k,j);
        assert.ok(x-w/2>0&&x+w/2<800&&y-h/2>0&&y+h/2<340);
      }
      assert.deepEqual(target(j),at(from,j));
      assert.equal(source(j)[vertical?1:0],target(j)[vertical?1:0]);
    }
    const actions=mathDrawing({tool,lines:1,prompt:'读',blanks:[]}).frames.map(f=>f.action);
    assert.deepEqual(actions[2],{gesture:'drag',from:source(-1),to:target(-1)});
  }
}
console.log('复式统计表与原表保持相同顺序，核对转置、零值与总计');
