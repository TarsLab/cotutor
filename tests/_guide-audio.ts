/** 第 76 页出厂讲稿配合成的 MPEG 帧。每句用独立标记，测试可辨认错句，不使用真实配音和家庭文件。 */
import { readFileSync } from 'node:fs';
import type { BookExplanation, PackedZone, ZonePack } from '../src/schema/index.ts';
import { guideAudioTexts } from '../src/schema/book-voice-cues.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';

const sample = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);

export function guideAudioSample() {
  const pack: ZonePack = parseZonePack(readFileSync(sample, 'utf8'));
  let script!: BookExplanation;
  function visit(zone: PackedZone) {
    if (zone.id === '76-1.3') script = zone.explanation!;
    zone.children?.forEach(visit);
  }
  pack.content.pages.forEach(p => p.zones.forEach(visit));
  const objects = new Map<string, Buffer>();
  const clips = guideAudioTexts(script).map((text, i) => {
    const data = Buffer.alloc(144);
    data.set([0xff, 0xf3, 0x64, 0xc0]);
    data[143] = i + 1;
    const sha256 = hash(data);
    objects.set(sha256, data);
    return { textSha256: hash(text), sha256, bytes: data.length, durationMs: 24 };
  });
  script.audio = { v: 1, voice: '测试', clips };
  pack.audio = Object.fromEntries([...objects].map(([id, data]) => [id, data.toString('base64')]));
  pack.sha256 = jsonDigest(pack.content);
  return { pack, script, objects };
}
