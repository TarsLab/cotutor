/** 独立枚举九道菜中的全部三元组合；三种不同、换序不重复、恰达上下限、未完成的选菜分别验证。 */
import assert from 'node:assert/strict';
import {fitsMeal,mealAmounts,mealList,readTray,trayInk,lunchCodesMark,traySummary,type LunchRules} from '../src/schema/legacy-math/lunch-tray.ts';
import {lunchTrayTool,lunchTrayProblem} from '../src/schema/legacy-math/lunch-tray-source.ts';
const dishes:LunchRules["dishes"]=[['炸鸡排',1254,19,20],['西红柿炒鸡蛋',899,15,11],['香菇油菜',911,11,7],['糖醋鱼块',2112,18,14],['家常豆腐',1020,16,13],['香菜冬瓜',564,7,1],['宫保鸡丁',1033,18,7],['土豆炖牛肉',1095,23,16],['韭菜炒豆芽',497,12,3]];
const rules={dishes,minHeat:2926,maxFat:50};
const tray=lunchTrayTool.parse({kind:'lunchTray',mode:'配餐',...rules});
const good='123 125 134 135 137 146 149 234 245 246 249 257 345 346 347 349 357 358 456 459 467 468 469 479'.split(' ');
assert.deepEqual(mealList(rules),good);
const alt=good.map(s=>s[1]+s[2]+s[0]);
assert.equal(lunchCodesMark(rules,trayInk(alt)),'兼顾两项');
for(let i=1;i<=9;i++)for(let j=1;j<=9;j++)for(let k=1;k<=9;k++){
  const s=''+i+j+k;
  assert.equal(lunchCodesMark(rules,trayInk([s]))==='兼顾两项',good.includes([...s].sort().join('')));
}
assert.deepEqual(mealAmounts(rules,'521'),{heat:3173,fat:50,protein:44});
assert.ok(fitsMeal({...rules,minHeat:3173},'125'));
assert.ok(!fitsMeal({...rules,minHeat:3174},'125'));
assert.ok(!fitsMeal({...rules,maxFat:49},'125'));
assert.equal(lunchCodesMark(rules,trayInk(['123'],'45')),undefined);
assert.equal(lunchCodesMark(rules,trayInk(['123','412'])),'复核搭配');
assert.match(traySummary(tray,trayInk(['124'])),/4265千焦、52克脂肪/);
assert.equal(lunchTrayProblem(tray,[{kind:'lunchCodes',...rules,label:'我的配餐'}],['例如1、2、3号','热量3064千焦，脂肪45克，蛋白质38克'],[['兼顾两项']]),undefined);
assert.deepEqual(readTray(trayInk([],'91'),true),{draft:'91',saved:[]});
for(const bad of [trayInk(['123','321']),trayInk(['111']),trayInk(['1234']),trayInk(['12']),trayInk(['104']),[[[1,0],[2,1],[3,1]]],[[[1.5,1],[2,1],[3,1]]]] as [number,number][][][])assert.equal(readTray(bad),undefined);
