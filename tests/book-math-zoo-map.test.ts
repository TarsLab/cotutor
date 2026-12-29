/** 检查两种指路要求和互问。在全部地标之间枚举不折返的可行游览顺序，比较首站、终点与示例。 */
import assert from 'node:assert/strict';
import {fromHill,onRoad,readZoo,zooDirection,zooInk,zooRoads,zooTripMark,type TripMode} from '../src/schema/legacy-math/zoo-map.ts';
assert.deepEqual(fromHill.map(n=>zooDirection(4,n)),['北','东北','东','东南','西南','西','西北']);
assert.equal(zooRoads.length,16);
for(const [i,j]of zooRoads) assert.ok(onRoad(i,j)&&onRoad(j,i));
const mark=(mode:TripMode,path:number[])=>zooTripMark(mode,zooInk(mode,{path,goal:path.at(-1)}));
const ok='按约定到达';
assert.equal(mark('小红',[7,4,0]),'沿用图中的路线');
assert.equal(mark('小红',[7,6,3,0]),ok);
assert.equal(mark('小丽',[7,4,1]),'首站不同');
assert.equal(mark('小丽',[7,8,1]),undefined);
assert.equal(mark('小丽',[7,8,4,1]),ok);
assert.equal(mark('小丽',[7,8,5,2,1]),ok);
assert.equal(mark('互问',[3,4,2]),ok);
assert.equal(mark('互问',[3,0,3,4,2]),ok);
assert.equal(mark('互问',[3,0,3]),undefined);
assert.equal(mark('互问',[3,2]),undefined);
assert.equal(readZoo('互问',[[[1,1]],[[3,6]]]),undefined);
assert.equal(readZoo('小丽',[[[1,10]]]),undefined);
let count=0;
function explore(path:number[]){
  const end=path.at(-1)!;
  if(path.length>1){
    const route={path,goal:end};
    assert.deepEqual(readZoo('互问',zooInk('互问',route)),route);
    assert.equal(mark('互问',path),ok);
    if(path[0]===7){
      assert.equal(mark('小丽',path)===ok,path[1]===8&&end===1);
      assert.equal(mark('小红',path)===ok,end===0&&path.join()!=='7,4,0');
    }
    count++;
  }
  for(let i=0;i<9;i++) if(!path.includes(i)&&onRoad(end,i))explore([...path,i]);
}
for(let i=0;i<9;i++)explore([i]);
console.log('动物园可行游览顺序、按题目指路及过桥通过',count);
