/** 从独立的整格占用枚举重算前、上、左三图。特别检查左视镜像、隐藏的支撑块和多种合法搭法。 */
import assert from 'node:assert/strict';
import {assembleFaces,cubeCode,cubeFaces,cubeInk,cubeLinks,cubeMarksMark,cubeObjects,cubeRows,cubeSelection,layerCount,readCubes,trimCubes,type CubeMarks} from '../src/schema/book-math-cube-views.ts';
import {cubeViewsProblem,cubeViewsTool} from '../src/schema/book-math-cube-views-source.ts';
import {looking} from '../src/schema/book-math-observe.ts';
import {dot,viewAxes} from '../src/schema/book-math-space.ts';

const models=['010/111','11/11','11/01/01','110/011','10/10/11','111/001'];
assert.deepEqual(cubeSelection(models,'前','11'),['②','③','⑤']);
assert.deepEqual(cubeSelection(models,'前','111'),['①','④','⑥']);
assert.deepEqual(cubeSelection(models,'左','11'),['①','②','④','⑥']);
assert.deepEqual(cubeSelection(models,'上','相同'),[]);
assert.deepEqual(cubeFaces(cubeRows('211/111')),['100/111','111/111','10/11']);
assert.deepEqual(cubeFaces(cubeRows('22/10')),['11/11','11/10','10/11']);
assert.deepEqual(cubeFaces(cubeRows('211'),true),['100/222','122','1/2']);
assert.equal(cubeLinks('100/111',false,['11','111','100/111']),'AE,BF,CD');
assert.equal(cubeLinks('211',true,['1/2','100/222','122']),'AE,BF,CD');
assert.deepEqual(layerCount(cubeRows('4321/3210/2100/1000')),[10,6,3,1]);
const faces=['0010/1111','0011/1111','10/11'];
const tool=cubeViewsTool.parse({kind:'cubeViews',mode:'搭建',pictures:faces});
assert.equal(cubeCode(assembleFaces(faces)!),'0021/1111');
assert.equal(assembleFaces([faces[0],faces[1],'11/11/11']),undefined);
assert.equal(cubeViewsTool.safeParse({...tool,models:['0021/1111']}).success,false);
const b:CubeMarks={kind:'cubeMarks',cols:4,rows:2,limit:3,label:'摆'};
assert.equal(cubeViewsProblem(tool,[b],[],[[faces.join('|')]]),undefined);
assert.ok(cubeViewsProblem(tool,[b],[],[['错位']]));
assert.equal(cubeMarksMark(b,cubeInk(cubeRows('0021/1111'))),faces.join('|'));
assert.notEqual(cubeMarksMark(b,cubeInk(cubeRows('0011/1121'))),faces.join('|'));
assert.equal(cubeMarksMark(b,cubeInk(cubeRows('1200/2100'))),cubeMarksMark(b,cubeInk(cubeRows('2200/2200'))));
assert.equal(cubeMarksMark({...b,limit:1},cubeInk(cubeRows('0010/0011'))),'10/11');
assert.equal(cubeMarksMark({...b,limit:1},[[[1,2]]]),undefined);
assert.equal(readCubes(b,[[[1,1]],[[1,2]]]),undefined);
assert.equal(readCubes(b,[[[9,1]]]),undefined);
assert.equal(readCubes(b,[[[1.1,1]]]),undefined);
for(let k=1;k<4096;k++){
  const s=k.toString(4).padStart(6,'0'),m=trimCubes(cubeRows(s.slice(0,3)+'/'+s.slice(3)));
  const faces=cubeFaces(m),blocks=cubeObjects(m);
  assert.deepEqual(cubeFaces(assembleFaces(faces)!),faces);
  for(const [i,side] of (['前','上','左'] as const).entries()){
    const axes=viewAxes(looking(side));
    const grid=Array.from({length:4},()=>[0,0,0,0]);
    for(const p of blocks){
      const x=Math.round(dot(axes.x,p.at)),y=Math.round(dot(axes.y,p.at));
      grid[y+(side==='上'?0:3)][x]=1;
    }
    assert.equal(cubeCode(trimCubes(grid)),faces[i]);
  }
}
console.log('4095 种摆法的三面投影、搭建、涂格、双色积木和分层通过');
const same=cubeViewsTool.parse({kind:'cubeViews',mode:'选图',models,side:'上',look:'相同'});
const option={kind:'choice' as const,label:'比较',choices:['有相同的','都不相同']};
assert.equal(cubeViewsProblem(same,[option],[],[['都不相同']]),undefined);
assert.ok(cubeViewsProblem(same,[option],[],[['有相同的']]));
assert.equal(cubeViewsProblem({...same,side:'前'},[option],[],[['有相同的']]),undefined);
