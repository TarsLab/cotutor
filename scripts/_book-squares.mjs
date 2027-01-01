/**
 * 人教数学课本的模拟笔迹和二上第 76 页三图操作。讲解探针与二下逐题探针共用，
 * 只在临时家庭的放大格画固定的模拟笔迹，覆盖手势容错、连续跟学、翻看提问和跨课回读。
 */
import assert from 'node:assert/strict';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { walkZones } from '../src/schema/zones.ts';
import { demoInk } from '../src/schema/book-formula-ink.ts';
import { handIn, keepWritingBox, played, sendPaper } from './_book-hand-in.mjs';
import { tapBlank } from './_book-paper-scroll.mjs';
import { sortingInk } from './_book-sorting-ink.mjs';

// 通用三图只用普通讲稿。独立试验稿从第 1 版起，换稿探针再导入第 2 版。
// 更换格号或讲法名后，整册的教具、跟学和讲评都不适用。原书的互动入口由 --squares 验证。
export function genericGridPack(pack) {
  const fixture = JSON.parse(pack
    .replaceAll('"76-格0"', '"76-通用格0"').replaceAll('"76-白键"', '"76-通用白键"')
    .replaceAll('"81-格18"', '"81-通用格18"').replaceAll('"82-格10"', '"82-通用格10"')
    .replaceAll('"横竖看圆片"', '"通用圆片"'));
  fixture.content.revision = 1;
  for (const page of fixture.content.pages) walkZones(page.zones, q => {
    delete q.explanation?.follow;
    delete q.teacher?.activity;
    delete q.teacher?.guidance;
    delete q.teacher?.paper;
    delete q.teacher?.grading;
    delete q.teacher?.feedback;
  });
  fixture.sha256 = jsonDigest(fixture.content);
  return JSON.stringify(fixture);
}


// 临时家庭走本机配音替身。把输出静音，保留 Web Audio 的时长和结束事件。
export async function prepareSquares(page) {
  // WebKit 走孩子在 iPad 上看到的动态指引，Chromium 沿用主探针的减少动态效果设置。
  if (page.context().browser().browserType().name() === 'webkit') await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    if (window === window.top) return;
    Object.defineProperty(window, 'speechSynthesis', { value: undefined });
    const start = AudioBufferSourceNode.prototype.start;
    window.lessonStarts = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args);
      if (this.buffer?.duration) window.lessonStarts++;
      return result;
    };
    // 讲评是音频片段，勋章用振荡器接增益节点，最后一段到扬声器的连接一律静音。
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(destination, ...rest) {
      if (destination !== this.context.destination) return connect.call(this, destination, ...rest);
      const silent = this.context.createGain();
      silent.gain.value = 0;
      connect.call(silent, destination);
      return connect.call(this, silent);
    };
  });
}

const digits = {
  0: [[.53,.02],[.21,.05],[.04,.27],[.03,.7],[.18,.95],[.56,1],[.86,.9],[.97,.63],[.95,.22],[.77,.03],[.53,.02]],
  1: [[.14,.16],[.48,0],[.48,1]],
  2: [[0,.2],[.12,.07],[.33,0],[.66,0],[.87,.06],[1,.18],[.96,.32],[.8,.46],[.53,.62],[.02,.97],[1,.97]],
  3: [[0,.12],[.22,.02],[.48,0],[.75,.04],[.91,.13],[.94,.24],[.82,.37],[.55,.46],[.33,.47],[.6,.48],[.85,.56],[1,.67],[.97,.82],[.77,.95],[.5,1],[.21,.98],[0,.88]],
  4: [[.71,1],[.71,0],[0,.64],[1,.64]],
  5: [[.97,0],[.1,0],[.03,.46],[.28,.38],[.5,.36],[.84,.42],[1,.58],[.98,.8],[.76,.95],[.49,1],[.2,.98],[0,.89]],
  6: [[.84,0],[.38,.12],[.1,.36],[0,.69],[.11,.88],[.4,1],[.82,.93],[1,.68],[.81,.48],[.4,.46],[0,.67]],
  7: [[0,.04],[1,.04],[.49,.58],[.32,1]],
  8: [[.5,.48],[.18,.33],[.07,.14],[.37,0],[.76,.03],[.96,.24],[.5,.48],[.18,.61],[0,.83],[.34,1],[.79,.94],[1,.75],[.5,.48]],
  9: [[.97,.25],[.84,.06],[.52,0],[.12,.08],[0,.33],[.18,.52],[.59,.54],[.91,.44],[.97,.25],[.78,.76],[.34,1]],
};

export async function writeNumber(page, pad, value) {
  const b = await pad.boundingBox();
  // 1 米换算成 100 厘米要连写三位。按位数均分可写宽度，不能把最后一位写到格外。
  const step = Math.min(.34, .9 / value.length);
  for (const [i, c] of [...value].entries()) {
    const center = .5 + (i - (value.length - 1) / 2) * step;
    for (const [j, [x, y]] of digits[c].entries()) {
      await page.mouse.move(b.x + (center + (x - .5) * step * .72) * b.width, b.y + (.155 + y * .69) * b.height);
      if (!j) await page.mouse.down();
    }
    await page.mouse.up();
  }
  assert.equal(await pad.locator(':scope > path').count(), value.length, '重写时没有叠上上一份字迹');
}

// 口诀用多笔汉字，不能用几个阿拉伯数字替代。连写整句时仍由浏览器逐笔落下、提起。
const characters = {
  // 测量格会把数、图形编号、平方厘米等单位写在同一行。
  ...Object.fromEntries(Object.entries(digits).map(([n,line])=>[n,[line.map(([x,y])=>[2+6*x,10*y])]])),
  平: [[[1,1],[9,1]],[[1.5,2.4],[3,4.6]],[[8.3,2.3],[6.8,4.6]],[[0,6],[10,5.8]],[[5,1],[5,10]]],
  方: [[[4,0],[5,1.5]],[[0,2.7],[10,2.5]],[[4,4.6],[8,4.6],[7.5,9],[6.9,10],[5.6,9.3]],[[4.3,2.8],[3.6,6.5],[2.4,8.5],[1,10]]],
  号: [[[2.1,.6],[2.1,3.4]],[[2.1,.6],[8,.6],[8,3.3]],[[2.1,3.3],[8,3.3]],[[0,5],[10,4.8]],[[3.5,5],[2.5,7],[8,6.8],[7.5,9.4],[7,10],[5.5,9.6]]],
  // 二下博物馆的条件与问题分栏，问题格写字母。仍按手写路径落笔，不能把识图替身的字母当成输入。
  A: [[[1, 9], [5, 1], [9, 9]], [[3, 6], [7, 6]]],
  B: [[[2, 1], [2, 9]], [[2, 1], [6, 1], [8, 2], [8, 4], [6, 5], [2, 5]],
    [[2, 5], [6, 5], [9, 6], [9, 8], [7, 9], [2, 9]]],
  C: [[[9, 2], [7, 1], [4, 1], [2, 3], [1, 5], [2, 7], [4, 9], [7, 9], [9, 8]]],
  ...sortingInk,
  // 平均分的两种问法要分别写「人」「本」。棋类题先写两种棋的名字，再填写数量。
  人: [[[5.5,.6],[5,3.8],[4,6],[2.7,7.7],[.6,9.6]],[[5.2,3.3],[6,5.5],[7.5,7.5],[9.6,9.4]]],
  跳: [[[1,1],[1,3.7]],[[1,1],[3.8,.9],[3.8,3.6]],[[1,3.7],[3.8,3.6]],[[2.6,3.7],[2.6,8.1]],
    [[2.6,5.8],[4,5.6]],[[1,5.6],[1,8.4]],[[.2,8.8],[4,7.7]],[[4.5,2],[5.5,3.4]],[[4.2,6.2],[5.9,5]],
    [[6,.4],[6,5.6],[5.3,8],[4.1,9.6]],[[7.4,.5],[7.4,8.4],[8,9.4],[9.5,9.3],[10,7.9]],[[9.6,2],[7.7,3.7]],[[7.7,5],[9.7,6.4]]],
  棋: [[[.2,3.3],[3.7,3]],[[2,0],[2,10]],[[2,3.3],[1,5.4],[0,7.2]],[[2.1,4.2],[3.8,5.8]],
    [[4,2.2],[9.6,1.9]],[[5.2,.3],[5.2,7]],[[8.5,.2],[8.5,7]],[[5.3,3.7],[8.3,3.5]],[[5.3,5.4],[8.4,5.2]],
    [[3.4,7.1],[10,6.9]],[[5.8,7.8],[3.6,9.8]],[[7.9,7.8],[9.8,9.6]]],
  象: [[[3.8,0],[2.6,1.6],[.8,2.9]],[[3.3,1],[7.2,.8],[5.3,2.5]],[[2.2,2.8],[2.2,4.4]],
    [[2.2,2.7],[8.4,2.4],[8.3,4.2]],[[5.1,2.7],[5.1,4.3]],[[2.2,4.4],[8.3,4.1]],[[5.2,4.3],[3,5.4],[.7,6.1]],
    [[4.3,5],[5.7,6.5],[6,8.2],[5.5,9.8],[4,9.5]],[[4.7,5.8],[3,6.8],[.8,7.5]],[[5.3,7],[3.2,8.3],[.4,9.3]],
    [[8.6,4.9],[6.4,6.4]],[[6.4,6.3],[8.1,7.9],[9.8,8.8]]],
  // 读数的零、飞镖比赛的姓名和作息表的整时。
  零: [[[1,1],[9,1]],[[1,2],[.5,4]],[[1,2],[9.5,2],[9,4]],[[5,1],[5,4.5]],[[2,3],[3,3.5]],
    [[2,4],[3,4.5]],[[7,3],[8,3.5]],[[7,4],[8,4.5]],[[5,4.5],[3.5,5.7],[1,7]],[[5,4.5],[7,6],[9,6.8]],
    [[4.5,6],[5.3,6.8]],[[3,7.3],[7.5,7.2],[5.4,9]],[[4,8.6],[6.4,10]]],
  小: [[[5,1],[5,9],[3.5,8]],[[2.8,3],[2,5],[.5,7]],[[7,3],[9.5,7]]],
  亮: [[[4.5,.2],[5.5,1.3]],[[1,2],[9,1.7]],[[3,3],[3,4.5]],[[3,3],[7,2.8],[7,4.3]],[[3,4.5],[7,4.3]],
    [[1,5],[.5,7]],[[1,5.6],[9,5.5],[8.3,6.8]],[[4,7],[3.7,8.5],[1,10]],[[4,7],[6.2,7],[6,9.3],[9,9.5],[9.5,8.4]]],
  时: [[[1,2],[1,9]],[[1,2],[4,1.8],[4,8]],[[1,5],[4,4.7]],[[1,8],[4,7.8]],[[4.8,3.6],[10,3.2]],
    [[8,0],[8,9.5],[6.5,9]],[[5,5],[6,6.5]]],
  元: [[[2,1],[8,1]],[[0,4],[10,4]],[[4,4],[3,8],[.5,10]],[[6,4],[6,9],[7,10],[9,10],[10,8]]],
  羊: [[[3,0],[4,2]],[[7,0],[6,2]],[[1,2.5],[9,2.4]],[[2,5],[8,4.8]],[[0,7.5],[10,7.2]],[[5,2.5],[5,10]]],
  兔: [[[4,0],[2,2.5],[1,3]],[[3,1],[7,1],[5,3]],[[2,3],[2,5.8]],[[2,3],[8.5,3],[8.5,5.5],[2,5.5]],
    [[5,3],[5,5],[4,7],[2,9],[0,10]],[[5.5,5.5],[5.5,9],[6,9.5],[9.5,9.5],[10,8]],[[7,6.5],[8.3,7.6]]],
  猫: [[[3,0],[0,4]],[[0,1],[2,3],[2.5,6],[2,10],[.5,9]],[[2.5,4],[0,7]],
    [[3,2],[10,2]],[[5,0],[5,3.5]],[[8.5,0],[8,3.5]],[[4,4],[4,10]],[[4,4],[9.5,4],[9.5,10]],[[4,7],[9,6.8]],[[6.7,4],[6.7,9.7]],[[4,9.8],[9.5,9.6]]],
  狗: [[[3,0],[0,4]],[[0,1],[2,3],[2.5,6],[2,10],[.5,9]],[[2.5,4],[0,7]],
    [[5.5,0],[4.5,2.5],[3,4]],[[5,2],[10,1.8],[9.6,7],[9,10],[7.5,9]],[[4,4],[4,8]],[[4,4],[7.5,4],[7.5,7.5]],[[4,7.6],[7.5,7.5]]],
  北: [[[.5,4],[4,3.8]],[[4,0],[4,10]],[[0,9],[4,7]],[[9.5,2],[6,5]],[[6,0],[6,9],[7,9.6],[9.5,9.5],[10,7.5]]],
  南: [[[1,1.7],[9,1.5]],[[5,0],[5,3.5]],[[1.5,3.5],[1.5,10]],[[1.5,3.5],[8.7,3.4],[8.7,10],[7.4,9.3]],
    [[3.5,4],[4,5.5]],[[6.5,4],[6,5.5]],[[3,5.6],[7,5.5]],[[2.5,7.3],[7.6,7.1]],[[5,5.6],[5,9.5]]],
  西: [[[0,1],[10,1]],[[1,3.7],[1,10]],[[1,3.7],[9,3.5],[9,10]],[[4,1],[4,5],[3,7],[1.5,8]],[[6,1],[6,6.5],[7,7],[8.6,7]],[[1,9.5],[9,9.4]]],
  东: [[[.5,2.5],[9.5,2]],[[4,0],[1.2,5.7],[9,5]],[[5,3.5],[5,10],[3.6,9]],[[3,6.5],[.5,9]],[[7,6.5],[9.5,9]]],
  车: [[[.5,2.5],[9.5,2]],[[4,0],[1.2,5.7],[9,5]],[[5,3.5],[5,10]],[[0,8],[10,7.2]]],
  山: [[[5,0],[5,9]],[[1,3],[1,9.5],[9,9]],[[9,3],[9,10]]],
  门: [[[1,0],[2.5,1.7]],[[1,3],[1,10]],[[3.5,1],[9,.8],[9,9.9],[7,9.2]]],
  树: [[[0,3],[3.8,2.8]],[[2,0],[2,10]],[[2,3],[1,6],[0,7.5]],[[2,4],[3.4,5.8]],[[3.5,2],[6,2],[5,7],[3,9]],
    [[3.4,4],[6,8.5]],[[6.5,3],[10,2.8]],[[9,0],[9,10],[7.4,9.3]],[[6.5,4.5],[7.6,6.3]]],
  顶: [[[0,2],[4,2]],[[2,2],[2,9],[.5,8]],[[4,1],[10,1]],[[7,1],[6,3]],[[4.5,3],[4.5,8]],
    [[4.5,3],[9.5,3],[9.5,8]],[[7,4],[7,6.5],[6,8.5],[3.5,10]],[[7.5,8],[10,10]]],
  有: [[[0,2.6],[10,2.2]],[[4.7,0],[3.1,4],[0,7]],[[3.2,4],[3.2,10]],[[3.2,4],[8,4],[8,10],[6.5,9]],
    [[3.2,5.9],[8,5.7]],[[3.2,7.8],[8,7.5]]],
  无: [[[1,1.5],[9,1.2]],[[0,4.2],[10,3.9]],[[5,1.5],[4,5],[2,8.5],[0,10]],[[5.5,4],[5.5,9],[7,9.5],[9.5,9.5],[10,7.5]]],
  牌: [[[1,1],[1,6],[0,10]],[[3,0],[3,3]],[[1,3],[4,3]],[[1,5.5],[3,5.5],[3,9.7]],
    [[7,0],[6.3,1.5]],[[4.7,1.5],[4.7,5.8]],[[4.7,1.5],[9.5,1.5],[9.5,5.5]],[[4.7,3.4],[9.5,3.3]],
    [[4.7,5.6],[9.5,5.5]],[[7,1.5],[7,4],[6.5,5.6],[5,7]],[[4,7.6],[10,7.5]],[[7.7,6],[7.7,10]]],
  '＞': [[[1,1],[9,5],[1,9]]],
  '＜': [[[9,1],[1,5],[9,9]]],
  '＝': [[[1,3],[9,2.8]], [[1,6.8],[9,6.6]]],
  厘: [[[1,1],[9.5,.8]],[[1,1],[1,6],[0,10]],[[3,2.5],[3,6]],[[3,2.5],[9,2.5],[9,6]],[[3,4],[9,4]],
    [[3,5.7],[9,5.7]],[[6,2.5],[6,9]],[[3,7.5],[9,7.3]],[[2,9.4],[10,9.3]]],
  分: [[[4,1],[2,4],[0,5]],[[6,1],[8,4],[10,5]],[[2,5],[8,5],[7,9],[6,10],[5,9]],[[4,5],[3,8],[1,10]]],
  类: [[[2,1],[3,2]],[[8,1],[7,2]],[[1,3],[9,3]],[[5,0],[5,5]],[[5,3],[1,5]],[[5,3],[9,5]],
    [[1,6.5],[9,6]],[[5,5.5],[4,8],[1,10]],[[5,6],[7,9],[9,10]]],
  位: [[[3,0],[2,3],[0,5]],[[2,3],[2,10]],[[6,0],[7,2]],[[4,3],[9,3]],[[5,4],[6,8]],[[9,4],[7,9]],[[3,9],[10,9]]],
  数: [[[0,1],[1,2]],[[4,1],[3,2]],[[0,2.5],[5,2.5]],[[2.5,0],[2.5,5]],[[2.5,2.5],[0,5]],[[2.5,2.5],[4.5,4.5]],
    [[2,5],[1,7.5],[4,9]],[[4,6],[3.5,8],[0,10]],[[0,6],[5,6]],[[7,0],[6,3],[5,5]],[[6,3],[10,3]],
    [[9,3],[8,7],[6,9],[5,10]],[[6,4],[7,7],[10,10]]],
  两: [[[1,1],[9,1]],[[1,4],[1,10]],[[1,4],[9,4],[9,10],[8,9]],[[4,1],[3,6],[2,8]],[[3,6],[4,8]],
    [[7,1],[6,6],[5,8]],[[6,6],[8,8]]],
  米: [[[2,1],[3,3]],[[8,1],[7,3]],[[1,4],[9,4]],[[5,0],[5,10]],[[5,4],[3,7],[1,9]],[[5,4],[7,7],[9,9]]],
  千: [[[8,0],[5,1.5],[1,2.5]],[[0,5],[10,4.5]],[[5,1.5],[5,10]]],
  百: [[[0,1],[10,.8]],[[5,1],[4,3]],[[2,3],[2,10]],[[2,3],[8,2.8],[8,10]],[[2,6],[8,5.8]],[[2,9.5],[8,9.3]]],
  手: [[[8,0],[5,1],[1,1.5]],[[1,4],[9,3.7]],[[0,6.5],[10,6.2]],[[5,1],[5,9.5],[4.5,10],[3,9.5]]],
  指: [[[0,3],[4,2.7]],[[2,0],[2,10],[.5,9]],[[0,7],[4,5]],[[9,1],[5,2.5]],[[5,0],[5,4],[9,4],[10,3]],
    [[5,5.5],[5,10]],[[5,5.5],[9,5.3],[9,10]],[[5,7.5],[9,7.3]],[[5,9.7],[9,9.5]]],
  长: [[[8,1],[6,3],[4,4]],[[0,5],[10,4.5]],[[3,0],[3,10],[5.5,8.5]],[[5,5],[7,8],[10,9.5]]],
  共: [[[1,3],[9,3]],[[3,1],[3,6]],[[7,1],[7,6]],[[0,6],[10,6]],[[4,7],[1,10]],[[6,7],[9,10]]],
  几: [[[3,1],[3,6],[2,8],[1,9]],[[3,1],[7,1],[7,9],[9,9],[9,7]]],
  张: [[[0,1],[3,1],[3,4],[0,4]],[[.5,4],[0,6],[3,6],[3,9],[2,9]],[[9,1],[6,4]],[[4,5],[10,5]],[[5,1],[5,10],[7,9]],[[6,5],[10,10]]],
  支: [[[1,2.5],[9,2]],[[5,0],[5,4]],[[2,4.5],[8,4],[6,7],[3,9],[0,10]],[[2,5],[4,7],[7,9],[10,10]]],
  本: [[[1,3],[9,2.5]],[[5,0],[5,10]],[[5,3],[3,6],[0,8.5]],[[5,3],[7,6],[10,8]],[[3,7.5],[7,7]]],
  个: [[[5,0],[3,3],[0,5]],[[5,0],[7,3],[10,5]],[[5,4],[5,10]]],
  条: [[[4,0],[2,2.5],[1,3]],[[3,1],[7,1],[5,3.5],[1,5]],[[3,2],[6,4],[10,5]],[[2,6],[8,5.5]],[[5,4.5],[5,10],[4,9]],[[3,7],[0,9]],[[7,7],[10,9]]],
  得: [[[3,0],[2,1.5],[0,3]],[[3,3],[2,4.5],[0,6]],[[2,4.5],[2,10]],[[4,1],[4,4]],
    [[4,1],[9,.5],[9,4]],[[4,2.5],[9,2]],[[4,4],[9,3.5]],[[4,5.5],[9,5]],[[3,7],[10,6.5]],[[8,5.5],[8,10],[7,9]],[[4,8],[5,9]]],

  一: [[[1,5],[9,4.5]]],
  二: [[[2,3],[7,2.6]], [[1,7],[9,6.6]]],
  三: [[[2,2],[8,1.5]], [[3,5],[7,4.5]], [[1,8],[9,7.5]]],
  四: [[[1,2],[1,9]], [[1,2],[9,1.5],[9,9]], [[4,2],[4,4],[3.5,5],[2,6.5]], [[6,2],[6,5],[6.5,5.5],[8,5.5]], [[1,8.5],[9,8]]],
  五: [[[2,1.5],[8,1]], [[5,1.5],[3,8]], [[2,4],[7,3.8],[6.5,8]], [[1,8.5],[9,8]]],
  六: [[[4,1],[5,2]], [[1,4],[9,3.5]], [[4,5.5],[3,7],[1,9]], [[6,5.5],[8,7.5],[9,9]]],
  七: [[[1,5],[9,3]], [[4,1],[4,8],[5,9],[8,9],[9,7]]],
  八: [[[4,3],[3,6],[1,9]], [[5,1],[7,6],[9,9]]],
  九: [[[4,1],[4,4],[3.5,6],[3,7.5],[1,9]], [[1,4],[7,3],[6,8],[7,9],[9,9],[9,7]]],
  十: [[[1,4.5],[9,4]], [[5,1],[5,9]]],
};
function characterInk(value) {
  const ink = [...value].flatMap((c, i) => {
    assert.ok(characters[c], '模拟手写缺少字形「' + c + '」');
    return characters[c].map(stroke => stroke.map(([x, y]) => [x + 11 * i, y]));
  });
  return { ink, width: 11 * value.length - 1, height: 10 };
}

// 长格用同一尺寸写完一句口诀或整道算式，除号的两个点也要成为独立的一笔。
export async function writeLine(page, zoom, rect, value) {
  const { ink, width, height } = demoInk(value) ?? characterInk(value);
  const scale = Math.min(.9 * rect.width / width, .8 * rect.height / height);
  for (const stroke of ink) {
    for (const [i, [x, y]] of stroke.entries()) {
      await page.mouse.move(rect.x + rect.width / 2 + (x - width / 2) * scale, rect.y + rect.height / 2 + (y - height / 2) * scale);
      if (!i) await page.mouse.down();
    }
    await page.mouse.up();
  }
  assert.equal(await zoom.locator('path').count(), ink.length, value + ' 各笔都能保留');
}

// 直接点题面选空，放大格是唯一能写的地方。三套答题页都要在抬笔后保留选中位置和原笔。
export async function writeBlank(page, pad, id, value) {
  const cell = '[data-cell="' + id + '"]';
  const target = pad.locator('button.bk-blank-target:has(.bk-page-field' + cell + ')');
  const zoom = pad.locator('svg.bk-blank-zoom' + cell);
  const paths = root => root.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const previous = await paths(target);
  await tapBlank(target);
  await zoom.waitFor({ timeout: 3000 });
  assert.equal(await pad.locator('svg.bk-blank-zoom').count(), 1);
  assert.deepEqual(await paths(zoom), previous, '点原题只选格，不落笔或替换旧字');
  const rect = await zoom.boundingBox(), size = await zoom.getAttribute('data-size');
  const viewport = page.viewportSize();
  assert.ok(rect.height >= 180 && rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= viewport.width &&
    rect.y + rect.height <= viewport.height, '放大格须足够高且完整露出 ' + JSON.stringify(rect));
  if (viewport.width >= 850 && viewport.height >= 520 && viewport.width > viewport.height) {
    assert.ok(Math.abs(rect.width / viewport.width - .66) < .035 && Math.abs(rect.height / viewport.height - .385) < .025,
      '横屏平板的数字、口诀和整道算式共用同一块白板 ' + id + ' ' + JSON.stringify(rect));
  } else {
    const ratio = { square: 1, wide: 1.5, long: 3.2 }[size];
    assert.ok(Math.abs(rect.width / rect.height - ratio) < .04, '书写格比例 ' + id + ' ' + JSON.stringify(rect));
  }
  if (size === 'long' || !/^\d+$/.test(value)) await writeLine(page, zoom, rect, value);
  else await writeNumber(page, zoom, value);
  assert.equal(await target.getAttribute('aria-pressed'), 'true', '抬笔不自动换格');
  const written = await paths(zoom);
  assert.deepEqual(await paths(target), written, '原题同步显示孩子的笔迹');
  return written;
}

// 用真实 SVG 的箭头定位，沿直线或弧线逐点检查按下时就能接管手势。
export async function touchCue(action, timeout = 5000) {
  const cue = action.locator('g.bk-touch-cue');
  await cue.waitFor({ timeout });
  const points = await cue.evaluate(group => {
    const origin = group.querySelector('circle.bk-touch-origin'), path = group.querySelector('path.bk-touch-route');
    const button = group.closest('button'), frame = window.frameElement, offset = frame.getBoundingClientRect();
    const plane = group.ownerSVGElement.getScreenCTM().inverse();
    function point(shape, p) {
      const screen = new DOMPoint(p.x, p.y).matrixTransform(shape.getScreenCTM());
      const local = screen.matrixTransform(plane);
      const x = offset.x + screen.x, y = offset.y + screen.y;
      const target = document.elementFromPoint(screen.x, screen.y);
      const hit = button.contains(target) && parent.document.elementFromPoint(x, y) === frame &&
        (!path || getComputedStyle(target).touchAction === 'none');
      return { x, y, u: local.x, v: local.y, hit };
    }
    return {
      gesture: group.dataset.gesture,
      hand: !!group.querySelector('.bk-touch-finger'),
      from: point(origin, { x: origin.cx.baseVal.value, y: origin.cy.baseVal.value }),
      middle: path && point(path, path.getPointAtLength(path.getTotalLength() / 2)),
      to: path && point(path, path.getPointAtLength(path.getTotalLength())),
    };
  });
  assert.ok(points.hand, '用手指图标示意起点');
  assert.ok(points.from.hit && (!points.to || points.middle.hit && points.to.hit), '手势路径被遮住或没有接住手指 ' + JSON.stringify(points));
  assert.doesNotMatch(await action.innerText(), /向[左右]滑|向右挪|点一下|点这里|拖过去/);
  assert.equal(Boolean(points.to), points.gesture !== 'tap');
  return points;
}

// 检查手指刚落下时，提示已让出位置。模拟中途松手或系统取消，随后应能按新提示接着做。
export async function breakGesture(page, engine, action, from, dx) {
  const cdp = engine === 'chromium' && await page.context().newCDPSession(page);
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y: from.y }] });
  try {
    if (cdp) await touch('touchStart', from.x);
    else { await page.mouse.move(from.x, from.y); await page.mouse.down(); }
    await action.locator('.bk-touch-cue').waitFor({ state: 'hidden', timeout: 1200 });
    if (cdp) {
      await touch('touchMove', from.x + dx);
      await touch(dx < 0 ? 'touchCancel' : 'touchEnd');
    } else {
      await page.mouse.move(from.x + dx, from.y, { steps: 4 });
      await page.mouse.up();
    }
  } finally { if (cdp) await cdp.detach(); }
  await action.locator('.bk-touch-cue').waitFor({ timeout: 1500 });
}

// 等过单击判定窗口，防止紧接着点题号时掩盖了正文误开讲解。
export async function checkBodyTap(page, stage, zone) {
  await stage.locator('.bk-page-number[data-zone="' + zone + '"]').waitFor({ state: 'attached', timeout: 8000 });
  await page.waitForTimeout(400);
  assert.equal(await stage.locator('.bk-square-lesson, .bk-page-guide, .bk-guide, .bk-page-pad, .bk-cell-desk, .bk-explain, .bk-strip-bg').count(),
    0, zone + ' 点原题正文应留在课本上');
}

// 跟学时示范和换问不打开答卷。收起应回到发起讲解的课本或答卷。
export async function checkGuideActions(guide) {
  assert.equal(await guide.locator('.bk-lesson-write, .bk-page-submit, .bk-piano-write').count(), 0);
  assert.equal(await guide.getByRole('button', { name: /我来写|接着写|继续写|看答卷/ }).count(), 0);
  assert.equal(await guide.locator('.bk-square-exit').innerText(), '收起');
}

// 只看课本和接通课堂时都使用老师签原有的对白气泡，不能在舞台再画第二份。
export async function checkGuideEnding(page, guide, finished) {
  const bubble = page.locator('#stage #cv-hold[data-voice=guide-finished] + .vb-say:visible');
  if (!finished) return assert.equal(await bubble.count(), 0, '不应显示讲完提示');
  assert.equal(await guide.locator('.bk-explore-next').count(), 0, '末组讲完不再换问');
  await bubble.waitFor({ timeout: 1800 });
  assert.equal(await bubble.locator('.vb-t b').textContent(), '讲完啦');
  assert.equal(await bubble.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  assert.equal(await bubble.locator('.vb-tail').count(), 1);
  assert.equal(await guide.locator('.bk-guide-roll[data-finished]').count(), 1);
  const face = page.locator('#stage.paper-feedback :is(#cv-hold .vb-av,.paper-face):visible');
  await face.waitFor({ timeout: 1800 });
  await bubble.evaluate(el => Promise.all(el.getAnimations().filter(a => a.animationName === 'vb-pop').map(a => a.finished)));
  const [a, b] = await Promise.all([face.boundingBox(), bubble.boundingBox()]);
  const x = a.x + a.width / 2, w = page.viewportSize().width;
  assert.ok(b.x < x && b.x + b.width > x && b.y >= 0 && b.y + b.height < a.y,
    '对白气泡指向老师头像 ' + JSON.stringify({ a, b }));
  assert.ok(x > w / 2 ? b.x >= w - 116 : b.x + b.width <= 116, '讲完提示不遮盖示范答卷');
}

export async function closeGuide(page, guide, paper, fromPaper = false) {
  await checkGuideActions(guide);
  await guide.locator('.bk-square-exit').tap();
  await guide.waitFor({ state: 'detached', timeout: 5000 });
  await page.locator('#cv-hold[data-voice=guide-finished]').waitFor({ state: 'detached', timeout: 1500 });
  if (fromPaper) {
    await paper.waitFor({ timeout: 5000 });
    // 组件挂载时各行仍在等随书程序首帧。回到原笔前不能读取占位提示。
    return paper.locator('section[data-sheet-root]:not([data-sheet-ready])').first().waitFor({ state: 'detached', timeout: 5000 });
  }
  await page.locator('#stage.book-squares').waitFor({ state: 'detached', timeout: 5000 });
  assert.equal(await page.locator('#stage.paper-feedback').count(), 0, '回原书后收起老师签的提示');
  assert.equal(await paper.count(), 0, '从课本点题号，收起回到课本');
}

export async function probeSquares({ speak, page, stage, shape, tapBox, allowMaterial, dragGrid, shot, tile, failures, engine }) {
  const grid = stage.locator('.bk-grid-guide'), blank = stage.locator('.bk-square-blank:enabled');
  const paper = stage.locator('.bk-lesson-paper[data-zone="76-1.3"]');
  const field = i => paper.locator('.bk-page-field[data-cell="81.' + shape.regions[i].id + '"]');
  const active = i => paper.locator('.bk-page-field[data-cell="81.' + shape.regions[i].id + '"][data-active=true]').waitFor({ timeout: 6500 });
  const close = async () => {
    await paper.locator('.bk-page-close').tap();
    await paper.waitFor({ state: 'detached', timeout: 5000 });
  };
  const number = stage.locator('.bk-page-number[data-zone="76-1.3"]');
  const submit = paper.locator('.bk-page-submit');
  const medal = stage.locator('.bk-square-medal[data-zone="76-1.3"]');
  const lesson = stage.locator('.bk-square-lesson');
  const roll = lesson.locator('.bk-guide-roll');
  const past = roll.locator('.bk-roll-past');
  const step = attrs => stage.locator('.bk-grid-guide' + attrs).waitFor({ timeout: 10000 });
  const diagram = name => tapBox(shape.explanation.grids[name].box);
  const write = i => tapBox(shape.regions[i].box);
  const follow = async (gesture, x, y, endX, endY, partial = 0) => {
    const b = await grid.boundingBox();
    assert.ok(b.x >= 0 && b.y > 10 && b.x + b.width <= page.viewportSize().width && b.y + b.height < page.viewportSize().height - 45);
    const cue = await touchCue(grid);
    const { from, to } = cue;
    assert.equal(cue.gesture, gesture);
    const at = (p, col, row) => Math.hypot(p.u - 100 * col, p.v - 100 * row) < 12;
    assert.ok(at(from, x, y), '从当前活动格起手 ' + JSON.stringify(cue));
    if (!to) return page.touchscreen.tap(from.x, from.y);
    assert.ok(at(to, endX, endY), '箭头指向预期落点 ' + JSON.stringify(cue));
    if (partial) return breakGesture(page, engine, grid, from, (to.x - from.x) * partial);
    // 第二排、平移和切拼都从小手经过的中点跟上。
    const down = gesture === 'drag' || y === 1.5 ? cue.middle : from;
    await dragGrid(down.x, down.y, to.x - down.x, to.y - down.y);
  };
  const checkMedal = async count => {
    if (count === 0) return assert.equal(await medal.count(), 0, '未答对就没有勋章');
    await stage.locator('.bk-square-medal[data-zone="76-1.3"][data-count="' + count + '"][data-earned="' + (count === 3) + '"]').waitFor({ timeout: 5000 });
  };
  const ink = i => stage.locator('.bk-cells [data-cell="81.' + shape.regions[i].id + '"]');
  const paths = locator => locator.evaluateAll(list => list.map(path => path.getAttribute('d')));
  const sum = async (text, name, count) => {
    await blank.waitFor({ timeout: 12000 });
    await shot(name + '拼好');
    await checkMedal(count);
    const { from, gesture } = await touchCue(blank);
    assert.equal(gesture, 'tap');
    const box = await blank.boundingBox();
    assert.ok(Math.abs(from.x - box.x - box.width / 2) < box.width / 4, '落指点在括号内');
    await page.touchscreen.tap(from.x, from.y);
    if (name === '左图') {
      for (let i = 1; i <= 4; i++) {
        await stage.locator('.bk-square-lesson[data-phase="count"][data-row="' + i + '"]').waitFor({ timeout: 4000 });
        const total = lesson.locator('.bk-gg-total').last();
        assert.equal(await total.textContent(), String(i * 8));
        assert.ok(await total.evaluate(label => {
          const frame = label.closest('.bk-roll-current').getBoundingClientRect(), r = label.getBoundingClientRect();
          return r.left >= frame.left - 1 && r.right <= frame.right + 1;
        }), '累计数完整留在跟学画面内');
        if (i === 2 && speak && !count) {
          const { run } = await speak('累计停顿');
          assert.ok(run.prompt.includes('累计到第2排，共16格'), run.prompt.slice(-1300));
          await stage.locator('.bk-square-lesson[data-paused="false"]').waitFor({ timeout: 10000 });
        }
        if (i === 3) await shot('左图累计');
      }
    }
    const equation = roll.locator('.bk-roll-current .bk-square-expression strong');
    await equation.waitFor();
    assert.match(await equation.innerText(), text);
    await shot(name + '列式');
    const value = name === '右图' ? '25' : '32';
    await stage.locator('.bk-square-lesson[data-phase="result"]').waitFor({ timeout: 12000 });
    assert.ok((await equation.innerText()).includes(value));
    await shot(name + '得数');
    const filled = roll.locator('.bk-roll-current .bk-square-filled');
    await filled.waitFor({ timeout: 8000 });
    assert.equal(await filled.textContent(), value);
    await shot(name + '演示填空');
    await stage.locator('.bk-square-lesson[data-ready=true]').waitFor({ timeout: 12000 });
    await checkGuideActions(lesson);
    await checkGuideEnding(page, lesson, name === '右图');
  };
  const openAfterGuide = async (name, count, fromPaper = false) => {
    const equation = stage.locator('.bk-square-expression strong');
    await closeGuide(page, lesson, paper, fromPaper);
    if (!fromPaper) await write(count);
    await active(count);
    await paper.locator('svg.bk-blank-zoom[data-cell="81.' + shape.regions[count].id + '"]').waitFor({ timeout: 3500 });
    assert.equal(await paper.locator('.bk-page-field').count(), 3, '三幅图的答案都在同一张答卷上');
    assert.equal(await paper.locator('[data-paper-ink]').count(), 0, '原图下已有括号，不再附加演算纸');
    assert.equal(await grid.count(), 0);
    assert.equal(await stage.locator('.bk-touch-cue').count(), 0);
    assert.equal(await equation.count(), 0);
    assert.equal(await field(count).locator(':scope > path').count(), 0);
    assert.ok(await submit.isDisabled());
    assert.equal(await page.locator('#st-nav:visible, #st-toc:visible, #st-go:visible, #cv-type:visible').count(), 0);
    await shot(name + '独立填空');
  };
  let leftBox;
  const ask = async (name, progress, focus, exclude) => {
    if (!speak) return;
    const { run } = await speak(name, leftBox);
    assert.ok(run.prompt.includes('课本第76页第3题「' + name + '」') && run.prompt.includes(progress), run.prompt.slice(-1900));
    assert.ok(run.prompt.includes(focus) && !run.prompt.includes(exclude), run.prompt.slice(-1900));
    assert.equal(run.boards?.length, 1, run.prompt.slice(-1200));
    assert.ok(run.prompt.includes('附图只含本问印刷原图'));
    assert.equal(await stage.locator('[data-suggested]').count(), 0);
    if (name !== '左图') await stage.locator('.bk-square-lesson[data-paused="false"]').waitFor({ timeout: 10000 });
  };
  const answers = [];
  const send = async (i, text, verdict) => {
    const zoom = paper.locator('svg.bk-blank-zoom');
    if (!await zoom.count()) await tapBlank(field(i).locator('..'));
    await active(i);
    if (i === 0 && text === '32') {
      await keepWritingBox(zoom, () => writeNumber(page, zoom, text));
    } else await writeBlank(page, paper, '81.' + shape.regions[i].id, text);
    assert.ok(await submit.isEnabled());
    await shot('第' + (i + 1) + '空手写' + text);
    if (text === '31') await ask('左图', '当前草稿尚未提交', '建立乘法意义', '配十用第1');
    if (verdict === 'unclear') {
      // 先让一次请求在抵达临时老师前中断，不消耗替身的识图结果。原笔应可直接重交。
      const pattern = '**/api/kid/textbook/grid-grade?*';
      const fail = route => route.request().method() === 'POST' ? route.fulfill({ status: 503 }) : route.continue();
      await page.route(pattern, fail);
      const before = await paths(field(i).locator('path'));
      try {
        await sendPaper(paper);
        await paper.locator('.bk-paper-feedback[data-state=unavailable]').waitFor({ timeout: 4500 });
        assert.deepEqual(await paths(field(i).locator('path')), before);
        assert.ok(await submit.isEnabled(), '老师没收到时可以原笔重交');
        await shot('未收到保留笔迹');
      } finally { await page.unroute(pattern, fail); }
    }
    const response = await handIn(page, paper, shape);
    if (i === 0 && verdict === 'unclear') leftBox = response.request().postDataJSON().paper.fields[0].box;
    assert.deepEqual(response.request().postDataJSON().submissions.map(row => row.cell), ['81.' + shape.regions[i].id],
      '三幅图始终同屏，只批新交的这一空');
    const grade = await response.json();
    assert.equal(grade.verdict, verdict);
    if (verdict !== 'correct') {
      assert.ok(await submit.isDisabled(), '先改写再交');
      await checkMedal(0);
      await shot(verdict === 'unclear' ? '第一空没看清' : '第一空再算算');
      return;
    }
    assert.equal(grade.medal, i === 2);
    if (i < 2) {
      await active(i + 1);
      assert.ok(await submit.isDisabled(), '未改动的答案不能重复提交');
    }
    await checkMedal(i + 1);
    await ink(i).nth(1).waitFor({ state: 'attached' });
    answers[i] = await paths(ink(i));
    assert.equal(answers[i].length, 2);
    await shot('已答对' + (i + 1) + '空');
  };
  // 摘要还没到时点过左图，加载后也不应自动开始。点题号才学第一幅。
  await diagram('左图');
  await page.waitForTimeout(380);
  allowMaterial.resolve();
  await checkBodyTap(page, stage, shape.id);
  await number.tap();
  await step('[data-mode="rows"][data-row="1"]').catch(async e => {
    await shot('入口异常');
    throw new Error(failures.join(' ') + ' ' + e);
  });
  assert.equal(await page.locator('#st-nav:visible, #st-toc:visible, #st-go:visible').count(), 0);
  await shot('左图向右滑');
  await follow('swipe', .5, .5, 7.5, .5, .36);
  await page.setViewportSize({ width: 768, height: 1024 });
  await grid.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await shot('竖屏接着滑');
  await follow('swipe', 3.5, .5, 7.5, .5, .8);
  await shot('竖屏只剩最后一格');
  await follow('swipe', 6.7, .5, 7.5, .5);
  for (let i = 2; i <= 4; i++) {
    await step('[data-row="' + i + '"]');
    if (i === 3) await page.setViewportSize({ width: 1024, height: 768 });
    await follow('swipe', .5, i - .5, 7.5, i - .5);
  }
  await sum(/8 × 4/u, '左图', 0);
  await openAfterGuide('左图', 0);
  await send(0, '30', 'unclear');
  await send(0, '31', 'retry');
  await send(0, '32', 'correct');
  await tapBlank(field(1).locator('..'));
  await keepWritingBox(paper.locator('svg.bk-blank-zoom'), async () => {
    await field(2).locator('..').tap();
    await active(2);
  });
  await field(1).locator('..').tap();
  await active(1);
  // 已通过第一空，在中图做记号，改写答数时不能擦掉图上记号和左图答案。
  const marks = paper.locator('.bk-grid-marks').nth(1);
  const face = await marks.boundingBox();
  await dragGrid(face.x + face.width * .15, face.y + face.height * .38, face.width * .58, 0);
  await marks.locator('path').first().waitFor({ state: 'attached', timeout: 3000 });
  assert.ok(await submit.isDisabled(), '只在图上圈画不能提交');
  const first = await paths(field(0).locator('path'));
  const draft = await writeBlank(page, paper, '81.' + shape.regions[1].id, '31');
  // 程序在抬笔时才提交原笔。书写第二空后取最终笔迹，不把移动中的一帧当成已保存的线。
  const drawn = await paths(marks.locator('path'));
  assert.equal(drawn.length, 1);
  const secondLine = () => dragGrid(face.x + face.width * .15, face.y + face.height * .8, face.width * .58, 0);
  await secondLine();
  await marks.locator('path').nth(1).waitFor({ state: 'attached' });
  assert.equal(await marks.locator('path').count(), 2);
  const tool = paper.locator('.bk-paper-actions .bk-page-erase'), clear = paper.locator('.bk-blank-clear');
  assert.equal(await clear.getAttribute('aria-label'), '擦掉第 2 空');
  assert.equal(await tool.getAttribute('aria-label'), '橡皮擦');
  await shot('单格擦掉和图上橡皮擦');
  await tool.tap();
  assert.equal(await tool.getAttribute('aria-pressed'), 'true');
  await secondLine();
  await marks.locator('path').nth(1).waitFor({ state: 'detached' });
  assert.deepEqual(await paths(marks.locator('path')), drawn, '只擦掉碰到的图上记号');
  assert.deepEqual(await paths(field(1).locator('path')), draft, '擦图上的线不清除当前答数');
  await field(1).locator('..').tap();
  assert.equal(await clear.innerText(), '擦掉');
  assert.equal(await tool.getAttribute('aria-pressed'), 'true', '从题图回到放大格仍是橡皮擦');
  const box = await paper.locator('.bk-blank-window').boundingBox();
  await dragGrid(box.x + box.width * .57, box.y + box.height * .55, box.width * .2, 0);
  const left = draft.slice(0, 1);
  assert.deepEqual(await paths(field(1).locator('path')), left, '只擦掉 31 的 1，保留 3');
  assert.deepEqual(await paths(marks.locator('path')), drawn);
  assert.equal(await tool.getAttribute('aria-pressed'), 'true');
  await shot('从图上擦到手写格');
  await close();
  await write(1);
  await active(1);
  assert.equal(await tool.getAttribute('aria-pressed'), 'false', '重新进入答卷时回到写字');
  assert.deepEqual(await paths(paper.locator('.bk-blank-zoom path')), left, '重开只恢复擦改后剩下的数字');
  await clear.tap();
  assert.equal(await clear.count(), 0);
  assert.equal(await tool.isVisible(), true, '图上的记号仍能用橡皮擦修改');
  assert.equal(await paper.locator('.bk-blank-zoom path').count(), 0);
  assert.deepEqual(await paths(field(0).locator('path')), first);
  assert.deepEqual(await paths(marks.locator('path')), drawn);
  assert.ok(await submit.isDisabled());
  await checkMedal(1);
  if (speak) {
    const { run } = await speak('直接作答');
    assert.ok(run.prompt.includes('课本第76页第3题「中图」') && run.prompt.includes('当前草稿尚未提交') &&
      !run.prompt.includes('本空曾显示过得数'), run.prompt.slice(-1500));
  }
  assert.equal(await field(1).locator(':scope > path').count(), 0);
  // 在答卷选中右图，收起讲解仍在右图。回到课本再点同一题号，从未完成的中图继续。
  await field(2).locator('..').tap();
  await active(2);
  assert.equal(await field(2).locator(':scope > path').count(), 0, '轻点换空不落笔');
  await paper.locator('.bk-paper-number').tap();
  await step('[data-step="turn"]');
  await closeGuide(page, lesson, paper, true);
  await active(2);
  assert.deepEqual(await paths(field(0).locator('path')), first);
  assert.deepEqual(await paths(marks.locator('path')), drawn);
  await close();
  await number.tap();
  await step('[data-mode="slide"]');
  assert.equal(await past.count(), 0, '直接从中图进入，不补出本次没讲过的左图');
  await closeGuide(page, lesson, paper);
  await diagram('中图');
  await checkBodyTap(page, stage, shape.id);
  await write(1);
  await active(1);
  await paper.locator('.bk-paper-number').tap();
  await step('[data-mode="slide"]');
  await shot('中图平移');
  await ask('中图', '还没有滑到对齐的位置', '理解数量守恒', '配十用第1');
  await follow('drag', 7.5, 1.5, 8.5, 1.5);
  await sum(/8 × 4/u, '中图', 1);
  await openAfterGuide('中图', 1, true);
  assert.deepEqual(await paths(marks.locator('path')), drawn, '演示平移不改答卷上的圈画');
  await close();
  await write(1);
  await active(1);
  assert.equal(await grid.count(), 0, '点括号可以直接作答');
  await send(1, '32', 'correct');
  await close();
  await diagram('右图');
  await checkBodyTap(page, stage, shape.id);
  await number.tap();
  await step('[data-step="turn"]');
  await shot('右图转动');
  await follow('tap', 2.5, 3.5);
  await step('[data-step="move"]');
  // 演示手一直在动，只等橙色块转到位、箭头显现。
  await grid.evaluate(el => Promise.all(el.getAnimations({ subtree: true })
    .filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
  await shot('右图拼入');
  await ask('右图', '等待移入右上角', '掌握转化思想', '按排累加依次是');
  await follow('drag', 2.5, 2.5, 7.5, 1.5);
  await sum(/5 × 5/u, '右图', 2);
  await openAfterGuide('右图', 2);
  await send(2, '25', 'correct');
  await close();
  if (speak) {
    const { run } = await speak('交卷后');
    assert.ok(run.prompt.includes('收起前的进度') && run.prompt.includes('交卷前演示过得数') &&
      run.prompt.includes('掌握转化思想'), run.prompt.slice(-1500));
  }
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  await page.locator(tile).tap();
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  await checkMedal(3);
  for (const [i, expected] of answers.entries()) {
    assert.deepEqual(await paths(ink(i)), expected, '退出重进保留第 ' + (i + 1) + ' 空原笔迹');
  }
  await shot('重进三空勋章');
  // 孩子放大了原题再点勋章。讲解会暂时把题干对到页首，收起后连缩放和阅读位置一起还原。
  const bookView = () => stage.locator('.bk-paper').evaluate(el => {
    const { a, e, f } = new DOMMatrix(el.style.transform);
    return [a, e, f];
  });
  const [scale] = await bookView(), title = await number.boundingBox();
  // 在题号正下方的空白处双击，让放大后的勋章仍在屏内。点屏外按钮会让浏览器额外滚动课本容器。
  const answer = await ink(0).first().boundingBox();
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(title.x + title.width / 2, answer.y + answer.height / 2);
  await page.waitForFunction(s => {
    const paper = document.querySelector('#st-frame').contentDocument.querySelector('.bk-paper');
    return Math.abs(new DOMMatrix(paper.style.transform).a - s * 2) < .00001;
  }, scale, { timeout: 3000 });
  const reading = await bookView();
  const badge = await number.boundingBox();
  await page.touchscreen.tap(badge.x + badge.width / 2, badge.y + badge.height / 2);
  await step('[data-mode="rows"][data-row="1"]');
  // 从勋章重听三幅，保留每一幅的拼法和算式。右图转动后回看左图，提问不重置右图。
  for (let i = 1; i <= 4; i++) {
    await step('[data-row="' + i + '"]');
    await follow('swipe', .5, i - .5, 7.5, i - .5);
  }
  await sum(/8 × 4/u, '左图', 3);
  await lesson.getByRole('button', { name: '下一步' }).tap();
  await step('[data-mode="slide"]:enabled');
  assert.equal(await past.count(), 1);
  await follow('drag', 7.5, 1.5, 8.5, 1.5);
  await sum(/8 × 4/u, '中图', 3);
  await lesson.getByRole('button', { name: '下一步' }).tap();
  await step('[data-step="turn"]:enabled');
  assert.deepEqual(await past.locator('.bk-square-name').allTextContents(), ['左图', '中图']);
  assert.deepEqual(await past.locator('.bk-square-filled').allTextContents(), ['32', '32']);
  assert.equal(await past.locator('button,.bk-touch-cue').count(), 0, '回看处没有可按的动作或箭头');
  assert.equal(await past.locator('.bk-gg-picture').count(), 2);
  await follow('tap', 2.5, 3.5);
  await step('[data-step="move"]');
  await roll.evaluate(el => { el.scrollTop = 0; });
  await stage.locator('.bk-guide-roll[data-review="0"]').waitFor({ timeout: 2000 });
  assert.equal(await grid.isDisabled(), true);
  assert.ok(await roll.evaluate(el => {
    const { top, bottom } = el.getBoundingClientRect();
    return [...el.querySelectorAll('.bk-roll-past :is(.bk-gg-picture,.bk-square-filled)')].every(item => {
      const r = item.getBoundingClientRect();
      return r.top >= top - 1 && r.bottom <= bottom + 1;
    });
  }), '回到纸面开头，左图和中图连同答数都在屏内');
  await shot('转动后回看左图');
  if (speak) {
    const { run } = await speak('回看左图');
    assert.ok(run.prompt.includes('在回看「左图」') && run.prompt.includes('讲解停在「右图」')
      && run.prompt.includes('等待移入右上角') && run.prompt.includes('建立乘法意义'), run.prompt.slice(-1800));
    assert.equal(run.boards?.length, 1);
  }
  await roll.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await step('[data-step="move"]:enabled');
  await follow('drag', 2.5, 2.5, 7.5, 1.5);
  await sum(/5 × 5/u, '右图', 3);
  await page.waitForTimeout(1850);
  assert.deepEqual(await roll.locator('.bk-square-filled').allTextContents(), ['32', '32', '25']);
  assert.equal(await lesson.getAttribute('data-ready'), 'true');
  assert.equal(await paper.count(), 0, '最后一幅停在纸上，不自动跳到答卷');
  await shot('连续讲解右图定格');
  await closeGuide(page, lesson, paper);
  const returned = await bookView();
  assert.ok(returned.every((v, i) => Math.abs(v - reading[i]) < .01), '收起回到放大后的原题 ' + JSON.stringify({ reading, returned }));
  const starts = await played(stage.locator('.bk-board'));
  await write(0);
  await paper.locator('.bk-paper-number[data-medal=true]').waitFor({ timeout: 5000 });
  await field(0).waitFor({ timeout: 5000 });
  assert.equal(await paper.locator('.bk-paper-feedback, .bk-paper-edit, .bk-page-submit').count(), 0);
  assert.equal(await paper.getAttribute('data-readonly'), 'true');
  assert.equal(await tool.isVisible(), false, '只读答卷不能选择橡皮擦');
  const old = await paths(field(0).locator(':scope > path'));
  const original = await field(0).boundingBox();
  await page.mouse.move(original.x + 8, original.y + 8);
  await page.mouse.down();
  await page.mouse.move(original.x + original.width - 8, original.y + original.height - 8, { steps: 5 });
  await page.mouse.up();
  assert.deepEqual(await paths(field(0).locator(':scope > path')), old, '通关后误触不能划掉已交答案');
  for (let i = 0; i < 3; i++) assert.equal(await field(i).locator(':scope > path').count(), 2);
  assert.deepEqual(await paths(marks.locator('path')), drawn, '图上圈画与答数分开保存');
  await shot('重进三图答卷');
  assert.equal(await played(paper), starts, '重新查看答卷不重播讲评');
  await field(0).locator('..').tap();
  await paper.locator('.bk-blank-zoom').waitFor({ timeout: 4500 });
  assert.equal(await paper.getAttribute('data-readonly'), 'false');
  assert.equal(await paper.locator('.bk-paper-number').getAttribute('data-medal'), 'true', '点原笔查看不撤章');
  assert.deepEqual(await paths(paper.locator('.bk-blank-zoom path')), old);
  assert.equal(await submit.count(), 0, '查看已通过的答案时不再出现交卷按钮');
  await clear.tap();
  assert.equal(await paper.locator('.bk-paper-number').getAttribute('data-medal'), 'false', '擦掉后才需要重新批改');
  await close();
  await checkMedal(2);
  assert.deepEqual(failures, []);
  console.log(engine, '手势、转屏、列式、无提示手写、错后改写、三空通关及重进笔迹和勋章通过');
}
