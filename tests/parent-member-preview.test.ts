/** 用可控音频时钟跑家长试听的真实脚本。播放边界交给音频引擎，页面刷新延后也不能串读下一句。 */
import assert from 'node:assert/strict';
import { SAMPLE_PLAYER_JS } from '../src/ui/parent/parent-textbook-preview.ts';

const segments = [
  {id:'title',startMs:0,endMs:1000},
  {id:'line',startMs:1250,endMs:2500},
];
type Segment = typeof segments[number];
type Player = {
  toggle(): Promise<void>;
  read(segment: Segment): Promise<void>;
  whole(): Promise<void>;
  pause(): void;
  stop(): void;
  dispose(): void;
};

class Clip {
  onended?: () => void;
  range: number[] = [];
  stopped = false;
  connect() {}
  disconnect() {}
  start(...args: number[]) { this.range = args; }
  stop() { this.stopped = true; }
}
const clips: Clip[] = [];
let now = 0, decodes = 0, closes = 0, corrupt = false;
class Context {
  state = 'suspended';
  get currentTime() { return now; }
  async resume() { this.state = 'running'; }
  async close() { closes++; }
  async decodeAudioData() {
    decodes++;
    if (corrupt) throw new Error('invalid');
    return { duration: 3 };
  }
  createBufferSource() {
    assert.equal(this.state, 'running');
    const clip = new Clip();
    clips.push(clip);
    return clip;
  }
}
let nextFrame: (() => void) | undefined;
const make = new Function('AudioContext','requestAnimationFrame','cancelAnimationFrame',
  SAMPLE_PLAYER_JS + '; return createSamplePlayer;')(Context, (tick: () => void) => { nextFrame = tick; }, () => { nextFrame = undefined; });
let view: unknown;
const player: Player = make({audio:{base64:'AA=='},segments,durationMs:3000},
  (...fields:unknown[]) => { view = fields; });

assert.equal(decodes,0);
await player.toggle();
assert.deepEqual(clips[0].range,[0,0,3]);
assert.deepEqual(view,['playing',0,'title',false]);
now = 1.125;
nextFrame!();
assert.deepEqual(view,['playing',1125,undefined,false]);
now = 1.5;
nextFrame!();
assert.deepEqual(view,['playing',1500,'line',false]);
await player.toggle();
assert(clips[0].stopped);
assert.deepEqual(view,['paused',1500,'line',false]);
now = 5;
await player.toggle();
assert.deepEqual(clips[1].range,[5,1.5,1.5]);
await player.read(segments[1]);
assert(clips[1].stopped);
assert.deepEqual(clips[2].range,[5,1.25,1.25]);
now = 5.5;
await player.toggle();
assert.deepEqual(view,['paused',1750,'line',true]);
now = 8;
await player.toggle();
assert.deepEqual(clips[3].range,[8,1.75,0.75]);
const ended = clips[3].onended!;
ended();
ended();
assert.deepEqual(view,['idle',2500,undefined,true]);
assert.equal(nextFrame,undefined);

// 快速连点和停止后，前一个片段晚到的解码结果不能重新出声。
await Promise.all([player.read(segments[0]),player.read(segments[1])]);
assert.equal(clips.length,5);
assert.deepEqual(clips[4].range,[8,1.25,1.25]);
ended();
assert.deepEqual(view,['playing',1250,'line',true]);
const pending = player.read(segments[0]);
player.stop();
await pending;
assert.equal(clips.length,5);
assert(clips[4].stopped);
assert.deepEqual(view,['idle',0,undefined,false]);
assert.equal(decodes,1);
player.dispose();
assert.equal(closes,1);

corrupt = true;
await player.toggle();
assert.deepEqual(view,['error',0,undefined,false]);
corrupt = false;
await player.toggle();
assert.deepEqual(clips.at(-1)!.range,[8,0,3]);
player.dispose();
assert(clips.at(-1)!.stopped);
assert.equal(nextFrame,undefined);

// 点读失败时「重试点读」只播放刚才选的句子。切换到整首时，旧句的结束事件不能截断整首。
corrupt = true;
await player.read(segments[1]);
assert.deepEqual(view,['error',1250,undefined,true]);
corrupt = false;
await player.toggle();
const single = clips.at(-1)!;
assert.deepEqual(single.range,[8,1.25,1.25]);
const staleEnd = single.onended!;
await player.whole();
assert(single.stopped);
staleEnd();
assert.deepEqual(view,['playing',0,'title',false]);
assert.deepEqual(clips.at(-1)!.range,[8,0,3]);

await player.read(segments[1]);
now = 8.5;
player.pause();
assert.deepEqual(view,['paused',1750,'line',true]);
await player.whole();
assert.deepEqual(clips.at(-1)!.range,[8.5,0,3]);
await player.read(segments[0]);
clips.at(-1)!.onended!();
await player.toggle();
assert.deepEqual(clips.at(-1)!.range,[8.5,0,3]);
player.dispose();

// 转到后台或在解码途中关窗，不能在异步解码完成后突然开始播放。
const beforeHidden = clips.length;
const background = player.read(segments[1]);
player.pause();
await background;
assert.deepEqual(view,['idle',0,undefined,false]);
const closing = player.whole();
player.dispose();
await closing;
assert.equal(clips.length,beforeHidden);
assert.equal(nextFrame,undefined);
console.log('会员样课的整首试听、暂停续播、单句边界、快速切换、原句重试和后台取消通过');
