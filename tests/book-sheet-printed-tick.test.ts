/** 只允许数学二选一把勾框作为答格。自评、普通填数和没有绑定的框不进入答卷。 */
import assert from 'node:assert/strict';
import type {GuideActivity} from '../src/schema/book-activity-source.ts';
import {answerRegion,printedTick} from '../src/schema/book-reasoning.ts';
import {mathChoice,toggleChoice} from '../src/schema/book-lesson-fields.ts';
import {zonesKidPage,zonesReviewPage,zoneRegions,type ZoneRegion,type ZonePage} from '../src/schema/zones.ts';
import {bookCellsOf,bookSheets} from '../src/chalk/kit/book.ts';

const mark={kind:'choice' as const,onPage:true as const,unmarked:'留空',choices:['√','留空'],label:'选项'};
const active:ZoneRegion={id:'框',kind:'tick',label:'教师标签',box:[100,40,120,60]};
const empty:ZoneRegion={...active,id:'自评',box:[200,40,220,60]};
const activity={layout:'mathLesson',printed:['框'],groups:[['另格'],['框']],fields:[[0],[1]],
  parts:[{blanks:[{kind:'digits',label:'数'}]},{blanks:[mark]}]} as GuideActivity;
const sheet:ZonePage={page:3,zones:[{id:'题',kind:'problem',label:'问题',box:[0,0,400,300],
  teacher:{activity},children:[{id:'子题',kind:'sub',label:'第一问',box:[40,25,301,65],regions:[active,empty]}]}]};
assert.equal(answerRegion(active),false);
assert.equal(answerRegion(active,false,activity),true);
assert.equal(answerRegion(empty,false,activity),false);
assert.ok(!printedTick({...activity,fields:[[1],[0]]},'框'));
for(const alt of [{...mark,onPage:undefined},{...mark,unmarked:undefined},{...mark,many:true},{...mark,choices:['√','留空','其他']}]){
  assert.ok(!printedTick({...activity,parts:[{blanks:[alt]}],fields:[[1]]} as GuideActivity,'框'));
}
for(const page of [zonesKidPage(sheet),zonesReviewPage(sheet)]){
  const [one,two]=zoneRegions(page.zones[0]);
  assert.deepEqual(one,{id:'框',kind:'write',cell:'blank',label:'格',box:active.box});
  assert.equal(two.kind,'tick');
  const pages=[{n:3,w:1000,h:1000,printed:1,lines:[]}];
  const cells=bookCellsOf(pages,bookSheets(pages),[page]);
  assert.deepEqual(cells,[{id:'3.框',kind:'blank',box:active.box}]);
}
assert.equal(active.kind,'tick');
assert.equal(zonesKidPage(sheet).zones[0].teacher,undefined);
const skipped=toggleChoice(mark,[],1),picked=toggleChoice(mark,skipped,0);
assert.equal(mathChoice([],mark.choices),undefined);
assert.equal(mathChoice(skipped,mark.choices),'留空');
assert.equal(mathChoice(picked,mark.choices),'√');
assert.deepEqual(toggleChoice(mark,picked,0),[]);
console.log('原框绑定、同页自评、留空与撤回通过');
