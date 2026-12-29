/** 验证闭环、交叉、共线、换起点与换朝向。点阵作图的依据不能依赖某个固定画法。 */
import assert from 'node:assert/strict';
import { mathDrawing,mathMark } from '../src/schema/legacy-math/model.ts';
import { polygonTool,polygonProblem } from '../src/schema/legacy-math/polygon-source.ts';
import { vertices,rectangleSize,type Polygon,type Outline } from '../src/schema/legacy-math/polygon.ts';
import type { Point } from '../src/schema/book-lesson-story.ts';

const box:Outline={kind:'outline',task:'长宽',label:'画出长方形'};
const pair:Outline={...box,task:'不同图形'};
const rect:Point[]=[[1,1],[5,1],[5,3],[1,3]];
const triangle:Point[]=[[4,1],[6,3],[4,3],[4,1]];
const end=(ps:Point[])=>[...ps,ps[0]];
const t:Polygon={kind:'polygon',mode:'方格',points:rect};
assert.ok(polygonTool.safeParse(t).success);
assert.equal(polygonProblem(t,[box],[['4×2']]),undefined);
assert.ok(polygonProblem(t,[box],[['3×2']]));
assert.ok(polygonProblem(t,[pair],[['两种多边形']]));
assert.ok(polygonProblem({...t,mode:'数边'},[{kind:'digits',label:'几条边'}],[['5']]));
assert.ok(!polygonTool.safeParse({...t,points:triangle}).success);
assert.ok(!polygonTool.safeParse({...t,mode:'对边',points:triangle.slice(0,-1)}).success);
assert.ok(!polygonTool.safeParse({...t,points:[[1,1],[9,1],[5,3],[1,3]]}).success);
assert.deepEqual(vertices([[1,1],[2,1],[4,1],[5,1],[5,3],[1,3],[1,1]]),rect);
assert.equal(vertices([[1,1],[5,1],[4,1],[5,3],[1,3]]),undefined);
assert.equal(vertices([[1,1],[5,1],[1,3],[5,3]]),undefined);
assert.equal(vertices([[1,1],[6,1],[6,4],[4,1],[2,3]]),undefined);
assert.equal(vertices([[1,1],[5,1],[1,1],[5,2]]),undefined);
assert.equal(vertices([[0,0],[4,0],[4,4],[2,2],[0,4]])?.length,5);
assert.deepEqual(rectangleSize([[4,0],[7,4],[3,7],[0,3]]),[5,5]);
assert.equal(rectangleSize([[0,0],[2,0],[3,2],[1,2]]),undefined);
assert.equal(mathMark(box,[rect]),undefined);
assert.equal(mathMark(box,[end([[0,1],[8,1],[8,8],[0,8]])]),undefined);
assert.equal(mathMark(pair,[end(rect)]),undefined);
assert.equal(mathMark(pair,[end(rect),triangle]),'两种多边形');
assert.equal(mathMark(pair,[triangle,end([[3,2],[3,0],[1,0]])]),'形状大小相同');
assert.equal(mathMark(pair,[triangle,end([[3,3],[3,0],[0,0]])]),'两种多边形');
for(let a=1;a<=8;a++)for(let b=1;b<=5;b++){
  for(let x=0;x<=8-a;x++)for(let y=0;y<=5-b;y++){
    const s:Point[]=[[x,y],[x+a,y],[x+a,y+b],[x,y+b]];
    const answer=Math.max(a,b)+'×'+Math.min(a,b);
    for(let k=0;k<4;k++){
      const u=end([...s.slice(k),...s.slice(0,k)]);
      assert.equal(mathMark(box,[u]),answer);
      assert.equal(mathMark(box,[u.reverse()]),answer);
      assert.equal(mathMark(pair,[end(s),u]),'形状大小相同');
    }
  }
}
const draw=mathDrawing({tool:t,prompt:'作图',blanks:[box],lines:1}).frames;
assert.equal(draw.length,6);
assert.equal(mathDrawing({tool:{...t,mode:'对边'},prompt:'平移',blanks:[],lines:2}).frames.length,4);
console.log('逐边描图、平移、点阵多边形和方格图所有整格长宽的起点与方向通过');

// 四上作图既有给一条边的，也有任意取点作两幅不同平行四边形的。
const trap:Outline={kind:'outline',label:'补成梯形',task:'梯形',given:[[1,4],[5,4],[3,1]]};
const trap4:Point[]=[[1,4],[5,4],[3,1],[1,1]];
const pr:Outline={kind:'outline',label:'平行四边形',task:'平行四边形'};
const grid:Point[]=[[1,3],[4,3],[5,1],[2,1]];
assert.equal(mathMark(trap,[end(trap4)]),'梯形');
assert.equal(mathMark(trap,[end(trap4).reverse()]),'梯形');
assert.equal(mathMark(trap,[end([[0,4],[5,4],[3,1],[1,1]])]),'没有按给出的边补画');
assert.equal(mathMark(pr,[end(trap4)]),'梯形');
assert.equal(mathMark(pr,[end(grid)]),'平行四边形');
assert.equal(mathMark(pr,[end(rect)]),'平行四边形');
assert.equal(mathMark(pr,[end([[0,0],[4,4],[1,4],[4,0]])]),'边线相交或折返');
const two:Outline={...pair,task:'两种平行四边形'};
assert.equal(mathMark(two,[end(rect),end(grid)]),'两种平行四边形');
assert.equal(mathMark(two,[end(rect),end(trap4)]),'再看两组对边');
assert.equal(mathMark(two,[end(grid),end([[5,1],[4,3],[1,3],[2,1]])]),'形状大小相同');
const left:Outline={...box,right:true,given:[[4,1],[4,4]]};
assert.equal(mathMark(left,[end([[4,1],[4,4],[7,4],[7,1]])]),'3×3');
assert.equal(mathMark(left,[end([[4,1],[4,4],[1,4],[1,1]])]),'没有按给出的边补画');
assert.equal(polygonProblem({...t,points:trap4,given:3},[trap],[['梯形']]),undefined);
assert.ok(polygonProblem({...t,points:trap4,given:3},[pr],[['平行四边形']]));
assert.ok(polygonProblem({...t,points:trap4},[pr],[['梯形']]));
assert.ok(polygonProblem({...t,points:trap4,mode:'点阵'},[two],[['两种平行四边形']]));
console.log('给边补图，顺逆作图、两种平行四边形和梯形分类通过');
