/** 制稿与舞台只接受同一篇的有限画笔，兼查进度回拖、粒子复现和超预算的数据。 */
import { SceneLayersSchema, checkSceneLayers, type SceneLayers } from '../src/schema/scene-layers.ts';
import { legacyLandscape } from '../src/ui/kid/landscape-clock.ts';
import { check, done } from './_check.ts';

const sample: SceneLayers = {
  v:1, renderer:'waterfall', size:[814,1150], particles:[719,'@drops'],
  sheets:[['surface','mist',200,200,[['rect','#fff',0,0,200,200]]]],
  frame:[
    ['image','ink',0,0],
    ['group',[['clip','@water'],['image','mist',12,34]]],
    ['alpha',['ease','@sun.0','@sun.1','time']],
    ['scatter',[['dot','#fff',['*','a',700],['*','b',300],3,1]]],
  ],
};
const valid = (patch: Partial<SceneLayers>) => SceneLayersSchema.safeParse({...sample,...patch}).success;
const accepts = (step:unknown[]) => valid({frame:[step]});
function matches(patch:Partial<SceneLayers>) {
  try { checkSceneLayers({...sample,...patch},legacyLandscape); return true; }
  catch { return false; }
}

check('可校验无底图文件的画法表',valid({}));
const plan = checkSceneLayers(sample,legacyLandscape);
const fade = plan.frame[2];
if (fade.kind !== 'paint') throw Error('缺渐入');
const opacity = fade.coords[0];
plan.time.value = 4.175;
check('读到半途',Math.abs(opacity()-.5)<1e-10);
plan.time.value = 7;
check('读到下一句',opacity()===1);
plan.time.value = 0;
check('倒回开头',opacity()===0);
const second = checkSceneLayers(sample,legacyLandscape);
check('同一底稿重开重现粒子',second.particles.length>0 &&
  JSON.stringify(plan.particles)===JSON.stringify(second.particles));
check('保留原稿里的裁框和时标引用',matches({}) && !matches({renderer:'tower'}) &&
  !matches({frame:[['alpha','@mistRise.3']]}) && !matches({frame:[['clip','@width']]}));
check('不能摘用别篇的图集',!matches({sheets:[['cut','mist',0,0,1024,200,50,120,0]]}));
check('无外链或执行入口',!accepts(['image','https://invalid',0,0]) &&
  !accepts(['rect','url(script)',0,0,10,10]) && !accepts(['eval','x']) &&
  !SceneLayersSchema.safeParse({...sample,js:'code'}).success);
check('裁切只能使用有限路径',!accepts(['clip','M0 0 L0 1<script>']) &&
  !accepts(['clip','M0 0Q1 1Z']) && !accepts(['clip','M0 0L1 99999Z']));
check('拒绝未知运算和重复声明',!accepts(['alpha',['constructor','t']]) &&
  !accepts(['bind','time',1]) && !accepts(['alpha','@constructor.prototype']));
check('变量只在图层内有效',!valid({frame:[['group',[['bind','local',1]]],['alpha','local']]}));
check('尺寸、透明度和时间计算有界',!valid({size:[0,100]}) && !valid({size:[['*',800,800],10]}) &&
  !accepts(['alpha',-1]) && !accepts(['alpha',['/',1,0]]) && !accepts(['scale',100,1]));
check('字面量与常量表达式共用边界',accepts(['alpha',['/',1,2]]) &&
  !accepts(['alpha',['+',1,1]]) && !accepts(['scale',['*',4,5],1]) &&
  !accepts(['willow',1,2,['+',512,1],0,1,0]) && !accepts(['dot','#fff',0,0,1,['-',2,3]]) &&
  !accepts(['stroke','M0 0L1 1','#fff',['+',127,2]]) && !accepts(['move',['*',4000,3],0]));
check('经绑定或分支引用的常量也要检查',!valid({frame:[['bind','x',['*',3,2]],['alpha','x']]}) &&
  !accepts(['when','time',[['light','#ffffff',1,1,1,['+',1,1]]]]));
check('提前拒绝非有限结果与常量零除数',!accepts(['alpha',['pow',-1,0.5]]) &&
  !accepts(['bind','x',['exp',1000]]) && !accepts(['move',['/','t',['-',2,2]],0]));
check('配对后才验证原稿数值，不能用占位值折叠',accepts(['alpha',['+',0.1,'@crop.x']]) &&
  !matches({frame:[['alpha',['+',0.1,'@crop.x']]]}) && matches({frame:[['alpha',['/','@width','@height']]]}));
check('静态图层不能引用逐帧时钟',!valid({sheets:[['surface','mist',20,20,[['alpha','distance']]]]}));
check('图层不能递归引用自身',!valid({sheets:[['surface','mist',20,20,[['image','mist',0,0]]]]}));
check('限制画布总量',!valid({sheets:[['surface','mist',2048,2048,[['image','ink',0,0]]]]}));
check('展开后核算嵌套与粒子开销',!accepts(['repeat','k',600,[['repeat','j',600,[['dot','#fff',1,1,1,1]]]]]) &&
  !accepts(['scatter',[['willow',10,10,200,0,1,1]]]) && !valid({particles:[1,601]}));
let nested:unknown = 't';
for(let i=0;i<32;i++) nested=['sin',nested];
check('限制表达式深度',!accepts(['alpha',nested]));
done();
