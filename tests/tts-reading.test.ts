/** 语文课文匀分回包的分段修正。仿真 24k MP3 帧，不连云端，检查缓存、并发、失败回退和临界时间。 */
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { needsReadingRepair, readingGroups, readingTakes, synthesizeReading, uniformReading } from '../src/media/tts-reading.ts';
import { synthesize, synthesizeTimed } from '../src/media/tts.ts';
import { startFakeTts } from './_fake-tts.ts';
import { keysHome } from './_keys.ts';

const words = (step: number, count: number) => Array.from({length:count}, (_,i) => ({
  text: '读', begin_time: Math.round(i * step), end_time: Math.round((i+1)*step)
}));
assert.equal(uniformReading(words(234.5, 44)),true);
assert.equal(uniformReading(words(239.5, 12)),true);
assert.equal(uniformReading(words(240.5, 12)),true);
assert.equal(uniformReading(words(240, 12)),false);
assert.equal(uniformReading(words(160, 12)),false);
assert.equal(uniformReading(words(234, 11)),false);
assert.equal(needsReadingRepair('读ɑ、o、e。',[{ text:'、o',begin_time:40,end_time:120 }]),true);
assert.deepEqual(readingGroups('小船\n“来！来！”他喊道。'),['小船','“来！来！”他喊道。']);
assert.deepEqual(readingGroups('“来！来！”他喊道。',1),['“来！','来！”','他喊道。']);
const lines: [string,string?][] = [];
const texts = '领读\n单韵母ɑ、o、e。\n雨停了，天晴了。';
const parts = await readingTakes(texts,async (text,instruction) => {
  lines.push([text, instruction]);
  return { words:words(text.includes('雨停了，天')?235:160,6),file:text,error:null };
});
assert.ok(lines.some(([s, instruction]) => s.includes('ɑ') && instruction?.includes('停顿')));
assert.equal(parts.map(r=>r.file).join(''),texts.replaceAll('\n',''));
assert.equal(parts.length,4);

const phrases: [string, string?][] = [];
await readingTakes('课文\n听：“呀，呀，呀……”\n轻烟散了，如薄雾，被阳光照亮。', async (text,_,py) => {
  phrases.push([text,py?.['薄']]);
  return { file:text, words:words(160,4), error:null };
});
assert.equal(phrases.filter(([s])=>s.includes('呀')).length, 3);
assert.deepEqual(phrases.filter(([,py])=>py),[['如薄雾，','bo2']]);
const frame = Buffer.alloc(480);
frame.set([0xff, 0xf3, 0xe4, 0xc4]);
const raw = Buffer.concat(Array(90).fill(frame));
const id3 = Buffer.from([73,68,51,3,0,0,0,0,0,3,0,0,0]);
const mp3 = Buffer.concat([id3,raw]);
const home = keysHome({ payg:'sk-test', workspaceId:'llm-test' });
const good = await startFakeTts({mp3});
const bad = await startFakeTts({mp3, rejectText:'风穿过树梢。'});
const wav = await startFakeTts({wav:'silent'});
const opts = (name: string, url: string) => ({ cacheDir: join(home,name), env: {HOME:home,COTUTOR_TTS_ENDPOINT:url} });
const say = {text:'初夏\n风穿过树梢。\n湖水映着晚霞。',voice:'longanlingxin_v3.1'};
try {
  const o=opts('good',good.url);
  const debits: string[] = [];
  const guarded = { ...o, beforeSynthesis: async (text: string) => {
    debits.push(text);
    if (debits.length > 1) throw Error('预算不足');
  } };
  const original=await synthesizeTimed(say,guarded);
  assert.deepEqual(await synthesizeTimed(say,guarded),original);
  assert.deepEqual(debits,[say.text]);
  assert.equal((await synthesizeTimed({...say,text:'新录音'},guarded)).error,'预算不足');
  assert.equal((await synthesize({...say,text:'新录音'},guarded)).error,'预算不足');
  assert.deepEqual(debits,[say.text,'新录音','新录音']);
  assert.equal(good.requests.length,1);
  const results=await Promise.all(Array.from({length:6},()=>synthesizeReading(say,o)));
  const first=results[0];
  assert.equal(good.requests.length,4);
  assert.ok(first.file && results.every(r=>r.file===first.file) && first.file!==original.file);
  const bytes = readFileSync(first.file);
  assert.deepEqual(bytes,Buffer.concat([raw,raw,raw]));
  assert.ok(first.file.endsWith(createHash('sha256').update(bytes).digest('hex').slice(0,24)+'.mp3'));
  assert.equal(first.words[2].begin_time,90*24+150);
  assert.equal(first.words.at(-1)?.end_time,90*24*2+8*150);
  assert.deepEqual(await synthesizeReading(say,o),first);
  assert.equal(good.requests.length,4);
  assert.deepEqual(await synthesizeTimed(say,o),original);
  // 上游末字的起点已过片尾，即使终点只晚了不到一帧，也不能裁出负时长。
  const edge = opts('edge', good.url);
  await synthesizeTimed({ ...say, text: '初夏' }, edge);
  const meta = join(edge.cacheDir, readdirSync(edge.cacheDir).find(name => name.endsWith('.words.json'))!);
  const clip = JSON.parse(readFileSync(meta, 'utf8'));
  Object.assign(clip.words.at(-1), { begin_time: 2162, end_time: 2170 });
  writeFileSync(meta, JSON.stringify(clip));
  assert.deepEqual(await synthesizeReading(say, edge), await synthesizeTimed(say, edge));
  for (const [name,service] of [['bad',bad],['wav',wav]] as const) {
    const cfg=opts(name,service.url);
    const orig=await synthesizeTimed(say,cfg);
    assert.deepEqual(await synthesizeReading(say,cfg),orig);
    const n=service.requests.length;
    assert.deepEqual(await synthesizeReading(say,cfg),orig);
    assert.equal(service.requests.length,n);
  }
  assert.equal(wav.requests.length,1);
  console.log('匀分检测、拼音提示、分段续接、字时间、并发缓存、格式和断网回退通过');
} finally {
  await Promise.all([good.close(),bad.close(),wav.close()]);
  rmSync(home,{recursive:true,force:true});
}
