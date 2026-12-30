/**
 * 单元编排只在制作时拆分。会员从指定提交重建相同题稿，安装端再次核对画面与题面，
 * 不让交互数据把教师材料或别题的揭晓记录带进课页。坐标和节奏由编排决定。
 */
import { createHash } from 'node:crypto';
import { publicData } from '../schema/book-sheet.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { CompiledActivity } from '../schema/book-activity.ts';
import { BookFollowSchema, type BookFollow } from '../schema/book-explanation.ts';
import { gridModes, gridWidth, seriesTool } from '../schema/book-grid-series.ts';
import { revealedAnswers } from '../schema/book-lesson-steps.ts';
import type { FollowLayouts } from '../schema/book-follow.ts';
import { pageParts } from '../schema/book-squares.ts';
import { withBookActivities } from './textbook-activity-context.ts';

const Entries = z.array(z.record(z.string(), z.unknown())).min(1).max(160);
const Unit = z.strictObject({
  v: z.literal(1), source: z.string(), questions: z.array(z.strictObject({
    zone: z.string(), anchor: z.string(), entries: Entries, alternatives: z.array(Entries).min(1).max(8).optional(),
  })),
});

/** 编排与单元内每道题、每个跟学入口一一匹配。 */
export function unitStage(source: string, text: string) {
  const file = Unit.parse(JSON.parse(text));
  if (file.source !== source) throw Error('教具编排与课本原件不符');
  const remaining = new Map(file.questions.map(q => [q.zone, q]));
  if (remaining.size !== file.questions.length) throw Error('教具编排重复登记题号');
  return {
    bind(zone: string, anchor: string, follow?: BookFollow) {
      const row = remaining.get(zone);
      if (!follow || !row || row.anchor !== anchor)
        throw Error(zone + ' 缺少教具编排或原题、入口数已改变');
      remaining.delete(zone);
      // 同一题的独立 JS 与原稿可有不同的演示入口。要求整组触点逐一匹配，不能混用两种稿。
      const matches = [row.entries, ...row.alternatives ?? []].filter(list => list.length === follow.entries.length &&
        list.every((e, i) => e.kind === follow.entries[i].kind && e.hit === follow.entries[i].hit));
      if (matches.length !== 1) throw Error(zone + ' 教具编排重复或小问不符');
      const entries = follow.entries.map((entry, i) => {
        const { kind, hit, ...stage } = matches[0][i];
        if (entry.stage || kind !== entry.kind || hit !== entry.hit) throw Error(zone + ' 教具编排重复或小问不符');
        return { ...entry, stage };
      });
      return BookFollowSchema.parse({ ...follow, entries });
    },
    finish() {
      if (remaining.size) throw Error('教具编排未匹配到题稿 ' + remaining.keys().next().value);
    },
  };
}

// 题面的可选属性在变成 JSON 时会去掉 undefined，编排文件的对象键序不影响语义。
function same(value: unknown, expected: unknown) {
  return expected === undefined ? value === undefined : isDeepStrictEqual(value, JSON.parse(JSON.stringify(expected)));
}

// 听数等题的图面只在跟学时交付，答卷和原页只持有摘要。字段次序不影响复建。
export function sheetSceneHash(data: unknown) {
  const text = JSON.stringify(data, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  return createHash('sha256').update(text).digest('hex');
}

export function checkStage(zone: string, plan: CompiledActivity, follow: BookFollow, source: string, layouts: FollowLayouts) {
  // 原始制稿允许先核对题面再绑定编排。安装时要求所有小问都有完整编排。
  if (!follow.entries.some(e => e.stage)) return;
  const fail = () => { throw Error(zone + ' 教具编排与题面、动作或示范不符'); };
  withBookActivities({ [zone]: plan }, () => {
    const parts = pageParts(zone);
    follow.entries.forEach((entry, i) => {
      if (entry.kind === 'lesson') {
        const { stage, frames } = entry;
        if (!stage || stage.beats.length !== frames.length) return fail();
        const part = plan.layout === 'mathLesson' && plan.parts[i];
        if (part) {
          if (stage.instrument) return fail();
          // 画面由脚本生成。宿主核对公开参数、动作和各步可以揭晓的格。
          if (part.sheet.scene) {
            const picture = stage.picture;
            if (picture.kind !== 'mathLesson' || !same(picture.instrument, part.tool.ref)) return fail();
            const { kind: _kind, instrument: _ref, ...scene } = picture;
            if (!scene.tool || !publicData(scene) || sheetSceneHash(scene) !== part.sheet.scene) return fail();
          } else if (!same(stage.picture, { kind: 'mathLesson', tool: part.tool })) return fail();
          const cells = parts[i].cells;
          for (const [index, beat] of stage.beats.entries()) {
            const revealed = index === frames.length - 1 ? cells : part.sheet.reveal?.[index]?.map(j => cells[j]) ?? [];
            if (beat.step !== index || beat.action?.gesture !== frames[index].gesture ||
                !isDeepStrictEqual(beat.revealed, revealed)) fail();
          }
          return;
        }
        if (!stage.instrument) return fail();
        const drawing = layouts[i]?.drawing;
        if (!drawing || !same(stage.picture, drawing.pictureFor?.(frames) ?? drawing.picture)) return fail();
        for (const [index, beat] of stage.beats.entries()) {
          const ref = drawing.frames[beat.step], line = frames[index];
          if (!ref || beat.note !== ref.note || beat.action?.gesture !== line.gesture) return fail();
          if (!isDeepStrictEqual(beat.revealed, revealedAnswers(parts[i], beat.step, drawing))) fail();
        }
      } else if (entry.kind === 'page') {
        const original = layouts[i]?.page;
        if (!entry.stage || !original) return fail();
        const { frames, ...picture } = original;
        // 方向、演示对象和揭晓顺序必须符合题意。提示文字和朗读停顿可以单独调。
        const beats = entry.stage.beats.map((beat, n) => {
          const ref = frames[n];
          if ('direction' in beat) return ref && 'direction' in ref ? { ...beat, cue: ref.cue } : beat;
          const { ms, ...read } = beat;
          return read;
        });
        if (!same(entry.stage.picture, picture) || !same(beats, frames)) fail();
      } else {
        if (!entry.stage || plan.layout !== 'illustration' || plan.task !== 'grid') return fail();
        const { motions, review, tool } = entry.stage;
        if (!same(tool, seriesTool(gridModes[i], plan.diagram))) fail();
        const slots = tool.mode === 'rows' ? tool.rows.flatMap(([, cols], row) =>
          Array.from({ length: cols }, (_, lit) => ['swipe', row + 1, lit, 'swipe']))
          : tool.mode === 'slide' ? [['slide', 1, 0, 'drag']] : [['turn', 1, 0, 'tap'], ['move', 1, 0, 'drag']];
        const width = gridWidth(tool), height = tool.rows.length;
        for (const { action, areas } of motions) {
          const [x, y] = action.from.map(n => n / 100);
          if (areas.some(a => a.right > width || a.bottom > height) ||
            !areas.some(a => x >= a.left && x <= a.right && y >= a.top && y <= a.bottom)) fail();
          if (action.gesture !== 'tap' && (action.to[0] > width * 100 || action.to[1] > height * 100 ||
            action.to[0] <= action.from[0])) fail();
        }
        const total = tool.rows.reduce((sum, [, n]) => sum + n, 0);
        const progress = tool.mode === 'rows' ? tool.rows.map((_, n) => ({ phase: 'count', row: n + 1 })) : [];
        if (!same(motions.map(m => [m.step, m.row, m.lit, m.action.gesture]), slots) ||
          !same(review.map(r => r.progress), [...progress, { phase: 'multiply' }, { phase: 'result' }, { phase: 'fill' }]) ||
          review.some(r => !entry.cues.includes(r.speech) ||
            r.result !== (r.progress.phase === 'fill' || r.progress.phase === 'result' ? total : undefined))) fail();
      }
    });
  }, source);
}
