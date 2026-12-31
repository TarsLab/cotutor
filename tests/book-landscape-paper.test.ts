/** 原页动景读到续页时，检验文字、相邻画面和练习区的取景边界。只用纸面坐标，和显示器分辨率无关。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { chapterFocus, chapterSlide, upperPaper, upperReading, upperSpread } from '../src/ui/stage/upper-paper.ts';

const full = 1365, wide = 657;
// 昆虫可跨页点选，横滑插图则留在手指下这一段。含跨页的独角仙续文。
for (const [d,index,center] of [[0,0,541],[.25,1,191],[.5,1,907],[.75,2,349],[1,2,349],[.749,1,907],[.249,0,541]]) {
  assert.deepEqual(chapterFocus('insectnotes',d), {index,center});
}
for (const [part, [page,y]] of [[0,520],[1,170],[1,851],[2,344]].entries()) {
  const min = chapterSlide('insectnotes',page,800,y,1,-1), max = chapterSlide('insectnotes',page,800,y,0,1);
  assert.equal(min,part/4);
  assert.equal(max,part===3?1:part/4+.249);
  assert.equal(chapterFocus('insectnotes',min).index,page);
  assert.equal(chapterFocus('insectnotes',max).index,page);
}
for (const [i, center] of [366,366,630,630,900,900,1156,1156].entries()) {
  const x = i%2 ? 656 : 270;
  assert.deepEqual(chapterFocus('sunglyphs',i/8),{index:0,center});
  assert.equal(chapterSlide('sunglyphs',0,x,center,1,-1),i/8);
  assert.equal(chapterSlide('sunglyphs',0,x,center,0,1),i===7 ? 1 : (i+1)/8-.001);
  assert.equal(upperPaper.sunglyphs![0].avoid!(x+160,center),true,'不从图旁的字起拖');
}
for (const [i,[index,center]] of [[0,287],[0,1253],[1,863],[1,863],[2,1161]].entries())
  assert.deepEqual(chapterFocus('plumsoul',i/5),{index,center});
assert.equal(chapterSlide('plumsoul',0,770,1240,.9,-1),.2,'回看惜画只动这一段');
assert.ok(upperReading(upperPaper.plumsoul![2],118,184,1450,full)<-500,'续文保留赠画');
const last = upperPaper.insectnotes![2];
assert.ok(upperReading(last,118,184,1450,full) < -650, '拉车时留住上一页的独角仙');
assert.ok(upperReading(last,418,458,1450,full) >= 0, '读到蚂蚱后放开上一页');
const [bank, night] = upperPaper.gondola!;
const onWater = upperReading(bank, 820, 845, wide, full);
assert.ok(onWater < 820 && onWater + wide > 1230);
const boarding = upperReading(night, 108, 134, wide, full);
assert.ok(boarding < -300 && boarding + wide > 134);
assert.equal(upperReading(night, 390, 452, wide, full), 0, '散场后应看得见页底月影');
assert.equal(upperReading(night, 390, 452, 1480, full), -402, '竖屏能同时看见船和最后一行');

const [village] = upperPaper.oxbow!;
assert.deepEqual(village.keep, [518,776]);
assert.equal(village.avoid!(165, 1095), true);
assert.equal(village.avoid!(165, 1176), false);
assert.equal(village.avoid!(654, 382), true);
assert.equal(village.fold!(0, wide), 1);
assert.equal(village.fold!(0, full), 0);

// 一下同一页有几幅纵向排开的图。正文和对应动作须同时可见，不能提早跳到下一幅。
const [porch] = upperPaper.fireflywalk!;
const [field, road] = upperPaper.monkeytrail!;
const [yard] = upperPaper.insectyard!;
const [lake, crowd] = upperPaper.papaya!;
for (const height of [615,wide,748]) {
  for (const [paper, line, end, actor, foot, label] of [
    [porch,585,652,188,316,'向外看'],
    [porch,738,805,1100,1200,'散步'],
    [yard,776,855,880,1135,'房前结网'],
    [lake,467,502,427,610,'木瓜落水'],
    [crowd,958,1058,891,1244,'听见的声音'],
    [field,687,754,422,634,'扛玉米'],
    [field,1070,1137,916,1174,'扔玉米'],
    [road,90,234,177,355,'捧桃子'],
    [road,550,694,625,843,'抱西瓜'],
    [road,857,924,572,898,'追兔子'],
    [road,934,1078,1108,1275,'空手回家'],
  ] as const) {
    const top = upperReading(paper,line,end,height,1413);
    assert.ok(top <= line && top + height >= end, label+'须保留原行');
    assert.ok(top + 50 < actor && top + height > foot, label+'动作要露在工具栏下方');
  }
}

for (const [kind,pages] of Object.entries(upperPaper)) {
  for (const page of pages!) {
    const start = page.top ?? 0, end = page.bottom ?? full;
    assert.ok(start < end, kind);
    if (page.keep) {
      const [a,b] = page.keep;
      assert.ok(a >= start && a < b && b <= end, kind);
    }
    for (const height of [382,wide,918,1450]) {
      for (let y=start; y<end-33; y+=41) {
        const top = upperReading(page,y,y+33,height,full);
        assert.ok(top <= y && y+33-top <= height, kind+' 横竖屏须保留当前句');
        const fold = page.fold?.(top,top+height) ?? 0;
        assert.ok(fold >= 0 && fold <= 1, kind);
      }
    }
  }
}
// 七页的《鲁滨逊漂流记》不同时建七套画布。顺读、倒翻、跳到文末和缩小都要留住视口。
for (const count of [4,5,6,7]) {
  for (let from=0; from<count; from++) for (let to=from; to<count; to++) {
    const visible = Array.from({length:to+1-from},(_,i)=>from+i);
    for (const backwards of [false,true]) {
      const kept = upperSpread(count,visible,backwards);
      assert.ok(visible.every(i=>kept.has(i)));
      assert.ok(kept.size<=Math.max(visible.length,3));
      assert.ok([...kept].every(i=>i>=0 && i<count && i>=from-1 && i<=to+1));
      if (visible.length < 3) {
        const next = backwards ? from-1 : to+1;
        if (next>=0 && next<count) assert.ok(kept.has(next));
      }
    }
  }
}
assert.deepEqual([...upperSpread(7,[],true)],[]);
assert.deepEqual([...upperSpread(7,[0],false)],[0,1]);
assert.deepEqual([...upperSpread(7,[3],false)],[3,4,2]);
assert.deepEqual([...upperSpread(7,[3,4],true)],[3,4,2]);
assert.deepEqual([...upperSpread(7,[5,6],false)],[5,6,4]);
console.log('原页动景同屏取景、跨页和保留练习通过');
