/** 两张藏宝图不可按同一组编号作答。校园的东西南北和建筑的四角使用不同的中心。 */
import assert from 'node:assert/strict';
import {campusData,campusCenters} from '../src/schema/legacy-math/campus-map.ts';
import {campusMapTool,campusMapProblem,type CampusMap} from '../src/schema/legacy-math/campus-map-source.ts';
const check=(mode:CampusMap['mode'],n:number,expected:string,site?:string)=>{
  const t=campusMapTool.parse({kind:'campusMap',mode,n,site});
  const {points,i,names,demo,base}=campusData(t);
  assert.equal(names[i],expected);
  if(mode==='读图标'){
    const d=points.map(p=>Math.hypot(base[0]-p[0],base[1]-p[1]));
    assert.equal(d[i],Math.min(...d));
  }
  const b={kind:'choice' as const,choices:names,label:'位置'};
  assert.equal(campusMapProblem(t,[b],demo,[[expected]]),undefined);
  assert.ok(campusMapProblem(t,[b],demo,[['其他']]));
};
['升旗台','操场','教学楼','存车处','科技馆'].forEach((s,i)=>check('读图标',i+1,s));
['教学楼','多功能厅','图书馆','存车处','大门','科技馆','体育馆','食堂'].forEach((s,i)=>check('方位',i,s));
check('教室',0,'西边第1间');
check('角落',1,'东南角','科技馆');
assert.ok(campusCenters[5][0]<campusCenters[8][0]&&campusCenters[5][1]>campusCenters[8][1]);
assert.ok(!campusMapTool.safeParse({kind:'campusMap',mode:'读图标',n:6}).success);
console.log('校园八方位、两组寻宝指令和楼层位置通过');
