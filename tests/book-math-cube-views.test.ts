/** 从独立的整格占用枚举重算前、上、左三图。特别检查左视镜像、隐藏的支撑块和多种合法搭法。 */
import assert from 'node:assert/strict';
import {assembleFaces,cubeBuildBoard,cubeBuildExample,cubeBuildKey,cubeBuildRule,type CubeGoal,cubeCode,cubeFaces,cubeInk,cubeLinks,cubeMarksMark,cubeObjects,cubeRows,cubeSelection,layerCount,readCubes,trimCubes,type CubeMarks} from '../src/schema/legacy-math/cube-views.ts';
import {cubeViewsProblem,cubeViewsTool} from '../src/schema/legacy-math/cube-views-source.ts';
import {looking} from '../src/schema/legacy-math/observe.ts';
import {dot,viewAxes} from '../src/schema/legacy-math/space.ts';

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

// 按给出的视图验收，不用示范积木或三个方向的投影限制开放题。
function trial(g:CubeGoal){
  const tool=cubeViewsTool.parse({kind:'cubeViews',mode:'试搭',goal:g});
  const blank:CubeMarks={kind:'cubeMarks',label:'搭一搭',...cubeBuildBoard(g),check:cubeBuildRule(g)};
  const key=cubeBuildKey(g);
  assert.equal(cubeViewsProblem(tool,[blank],[],[[key]]),undefined);
  assert.ok(cubeViewsProblem(tool,[blank],[],[['缺了条件']]));
  assert.ok(cubeViewsProblem(tool,[{...blank,check:undefined}],[],[[key]]));
  const sample=cubeBuildExample(g,blank)!;
  assert.equal(cubeMarksMark(blank,cubeInk(sample)),key);
  return (s:string)=>cubeMarksMark(blank,cubeInk(cubeRows(s)))===key;
}
const free=trial({count:4});
assert.ok(free('4000')&&free('1111')&&free('1100/1100'));
assert.ok(!free('2000/0200')&&!free('1012')&&!free('1110'));
const profile=trial({count:5,front:'001/111'});
assert.ok(profile('001/112')&&profile('010/112'));
assert.ok(profile('002/111'));
assert.ok(!profile('100/211')&&!profile('111/101'));
const footprint=trial({count:5,front:'001/111',top:'010/111'});
assert.ok(footprint('010/112')&&!footprint('001/112')&&!footprint('111/010'));
// 五块、前面一列高两层，枚举底板上所有高度组合，去掉外圈的留白。
const one=trial({count:5,front:'1/1'}), unique=new Set<string>();
for(let i=0;i<81;i++){
  const code=i.toString(3).padStart(4,'0').split('').join('/');
  if(one(code))unique.add(cubeCode(trimCubes(cubeRows(code))));
}
assert.deepEqual([...unique].sort(),['1/1/1/2','1/1/2/1','1/2/1/1','1/2/2','2/1/1/1','2/1/2','2/2/1']);
for(const goal of [{count:3,front:'10/11',top:'10/01'},{count:2,front:'10/11'},
  {count:3,front:'1/1',top:'11'},{count:8,front:'10/01'}]){
  assert.equal(cubeBuildExample(goal,cubeBuildBoard(goal)),undefined);
}
const ten=['1/1','11','1/1/1','111','2/1','21','11/10','11/11','10/11/10','21/10'];
assert.ok(cubeViewsTool.safeParse({kind:'cubeViews',mode:'选图',models:ten,side:'左',look:'10/11'}).success);
assert.deepEqual(cubeSelection(ten,'前','1'),['①','③']);
assert.deepEqual(cubeSelection(ten,'左','10/11'),['⑤','⑩']);
assert.ok(!cubeViewsTool.safeParse({kind:'cubeViews',mode:'试搭',models:['4'],goal:{count:4}}).success);
assert.ok(!cubeViewsTool.safeParse({kind:'cubeViews',mode:'试搭',goal:{count:3,top:'11'}}).success);

import {addQuarter,alignCubes,cubeCamera,cubeOrientations,slant,turnVector,type Quarter} from '../src/schema/legacy-math/cube-turn.ts';
import type {Vec} from '../src/schema/legacy-math/space.ts';
const staircase=['321/001','211/011/001','200/110/111','100/110/112','11/20/30'];
const rotate=cubeViewsTool.parse({kind:'cubeViews',mode:'转体',models:staircase});
const abcd={kind:'choice' as const,label:'哪一组',choices:['A','B','C','D']};
assert.deepEqual(staircase.map(s=>alignCubes(staircase[0],s).same),[true,true,false,true,true]);
assert.ok(cubeViewsProblem(rotate,[abcd],[],[['C']]));
assert.equal(cubeViewsProblem(rotate,[abcd],[],[['B']]),undefined);
assert.ok(!cubeViewsTool.safeParse({...rotate,models:staircase.map(()=>staircase[0])}).success);
assert.ok(!cubeViewsTool.safeParse({...rotate,models:staircase.slice(1)}).success);
assert.equal(cubeOrientations.length,24);
const v:Vec=[5,7,9];
assert.equal(new Set(cubeOrientations.map(p=>String(p.reduce<Vec>((r,q)=>turnVector(r,q),v)))).size,24);
for(const q of [1,2,3] as const){
  let path:Quarter[]=[];
  for(let i=0;i<4;i++)path=addQuarter(path,q);
  assert.deepEqual(path,[]);
}
for(const path of cubeOrientations)for(const t of [0,.24,.5,.73,1]){
  const camera=viewAxes(cubeCamera(path,t)), fixed=viewAxes(slant);
  const turned=path.reduce<Vec>((p,q,i)=>turnVector(p,q,Math.min(1,Math.max(0,t*path.length-i))),v);
  for(const a of ['x','y','z'] as const){
    assert.ok(Math.abs(dot(camera[a],camera[a])-1)<1e-10);
    assert.ok(Math.abs(dot(camera[a],v)-dot(fixed[a],turned))<1e-10);
  }
}
console.log('转动比较保留 24 种朝向，投影与实物正向转动一致，镜像不能靠转动重合');

// 给定左面两个格，先枚举底板的所有占格，再将摆法、方向和手画图一同送入实际核对入口。
import {cubePuzzles} from '../src/schema/legacy-math/cube-views.ts';
import {gradeMathRow} from '../src/runtime/journal/legacy-math/grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
{
  const t=cubeViewsTool.parse({kind:'cubeViews',mode:'出题',goal:{count:4},side:'左',look:'11'});
  const {models,choices,keys}=cubePuzzles(4,'左','11');
  assert.equal(models.length,9);
  const available=new Set<string>();
  for(let mask=1;mask<256;mask++){
    const points=Array.from({length:8},(_,i)=>i).filter(i=>mask&(1<<i));
    if(points.length!==4||points.every(p=>p<4)||points.every(p=>p>=4))continue;
    const visited=new Set([points[0]]);
    for(const i of visited)for(const j of points){
      if(Math.abs(i%4-j%4)+Math.abs(Math.floor(i/4)-Math.floor(j/4))===1)visited.add(j);
    }
    if(visited.size!==4)continue;
    const s=mask.toString(2).padStart(8,'0');
    available.add(cubeCode(trimCubes(cubeRows(s.slice(0,4)+'/'+s.slice(4)))));
  }
  assert.deepEqual(models,[...available].sort());
  const base:CubeMarks={kind:'cubeMarks',rows:4,cols:4,limit:2,label:'摆法'};
  const blanks=[base,{kind:'choice' as const,choices,label:'方向'},{...base,limit:1 as const,label:'画图'}];
  assert.equal(cubeViewsProblem(t,blanks,[],keys,true),undefined);
  assert.ok(cubeViewsProblem(t,blanks,[],keys,false));
  assert.ok(!cubeViewsTool.safeParse({...t,look:'1/1'}).success);
  assert.ok(!cubeViewsTool.safeParse({...t,models}).success);
  const ids=['摆','选','画'],table=new Map(ids.map((id,i)=>[id,JSON.stringify(keys[i])]));
  const plan={parts:[{tool:t,coupled:true,blanks}],groups:[ids],fields:[[0,1,2]]} as unknown as MathLessonPlan;
  for(const model of available){
    const f=cubeFaces(cubeRows(model)),code=f.join('|');
    for(const side of choices)for(const drawing of new Set(keys[2])){
      const matches=f[side==='上面'?1:0]===drawing;
      assert.equal(gradeMathRow(plan,ids,[code,side,drawing],table).verdict,matches?'correct':'retry');
    }
  }
  const single=cubeViewsTool.parse({kind:'cubeViews',mode:'选图',side:'上',look:'11/10',models:['12/10','11/11','011/110']});
  const blank={kind:'choice' as const,label:'哪一组',choices:['①','②','③'],onPage:true as const};
  assert.equal(cubeViewsProblem(single,[blank],[],[['①']]),undefined);
  assert.ok(cubeViewsProblem({...single,models:['12/10','11/10','011/110']},[blank],[],[['①']]));
}
