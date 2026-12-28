/** 数学讲稿试点与整册验收共享。Chromium 禁网，静音加速播放本地声音，逐段等真实结束事件。 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

export async function play(clips) {
  const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-mock-keychain'] });
  try {
    const tab = await browser.newPage({ offline: true, serviceWorkers: 'block' });
    const count = await tab.evaluate(async parts => {
      const ctx = new AudioContext();
      await ctx.resume();
      let count = 0;
      for (const part of parts) {
        const source = ctx.createBufferSource();
        source.buffer = await ctx.decodeAudioData(Uint8Array.from(atob(part), c => c.charCodeAt(0)).buffer);
        if (!source.buffer.getChannelData(0).some(v => Math.abs(v) > 0.001)) throw Error('无声');
        source.connect(ctx.destination);
        source.playbackRate.value = 8;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('超时')), 15000);
          source.onended = () => { clearTimeout(timer); resolve(); };
          source.start();
        });
        count++;
      }
      await ctx.close();
      return count;
    }, clips.map(data => data.toString('base64')));
    assert.equal(count, clips.length);
    return count;
  } finally { await browser.close(); }
}
