/**
 * 单元编排只在制作时拆分。会员从指定提交重建相同题稿，安装端再次核对画面与题面，
 * 不让交互数据把教师材料或别题的揭晓记录带进课页。坐标和节奏由编排决定。
 */
import { marksProblem } from '../schema/book-page-marks.ts';
import { guidanceFor, sheetSceneHash } from '../schema/book-guidance.ts';
import { BookGuidanceSchema } from '../schema/zones.ts';
import type { PackedZone } from '../schema/zone-pack.ts';
import { publicData } from '../schema/book-sheet.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { CompiledActivity } from '../schema/book-activity.ts';
import { BookFollowSchema, type BookFollow } from '../schema/book-explanation.ts';
import { pageProblem } from '../schema/book-page-steps.ts';
import { gridWidth } from '../schema/book-grid-series.ts';
import { pageParts } from '../schema/book-squares.ts';
import { withBookActivities } from './textbook-activity-context.ts';

export { sheetSceneHash };

const Entries = z.array(z.record(z.string(), z.unknown())).min(1).max(160);
const Unit = z.strictObject({
  v: z.literal(1), source: z.string(), questions: z.array(z.strictObject({
    guidance: BookGuidanceSchema.optional(), alternativeGuidance: z.array(BookGuidanceSchema).min(1).max(8).optional(),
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
      if ((row.alternatives?.length ?? 0) !== (row.alternativeGuidance?.length ?? 0))
        throw Error(zone + ' 备选编排与凭据数量不符');
      const variants = [row.entries, ...row.alternatives ?? []];
      const matches = variants.filter(list => list.length === follow.entries.length &&
        list.every((e, i) => e.kind === follow.entries[i].kind && e.hit === follow.entries[i].hit));
      if (matches.length !== 1) throw Error(zone + ' 教具编排重复或小问不符');
      const entries = follow.entries.map((entry, i) => {
        const { kind, hit, ...stage } = matches[0][i];
        if (entry.stage || kind !== entry.kind || hit !== entry.hit) throw Error(zone + ' 教具编排重复或小问不符');
        return { ...entry, stage };
      });
      const guidance = [row.guidance, ...row.alternativeGuidance ?? []][variants.indexOf(matches[0])];
      return { follow: BookFollowSchema.parse({ ...follow, entries }), guidance };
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

// 示范画面中的 answer 只能是公开的演示短句，不允许嵌套教师表。其他字段与普通公开参数同限。
function publicPicture(picture: Record<string, unknown>) {
  if (publicData(picture)) return true;
  // 两种已公开的示范分别给出一条短句和一列短句，不能泛化到任意画面。
  if (picture.kind === 'sharingLesson') {
    const { answer, ...rest } = picture;
    return typeof answer === 'string' && publicData({ picture: rest, text: answer });
  }
  if (picture.kind !== 'array' || !Array.isArray(picture.lines)) return false;
  const { lines, ...rest } = picture;
  const rows = lines.map(line => {
    if (!line || typeof line !== 'object' || Array.isArray(line) || typeof line.answer !== 'string') return line;
    const { answer, ...other } = line;
    return [answer, other];
  });
  return publicData({ picture: rest, rows });
}

export function checkStage(q: PackedZone, plan: CompiledActivity, follow: BookFollow, source: string) {
  const zone = q.id, guidance = q.teacher?.guidance;
  // 原始制稿允许先核对题面再绑定编排。安装时要求所有小问都有完整编排。
  if (!follow.entries.some(e => e.stage)) return;
  const fail = () => { throw Error(zone + ' 教具编排与题面、动作或示范不符'); };
  if (follow.entries.some(e => !e.stage)) return fail();
  const marks = follow.entries[0]?.stage?.marks;
  if (marks && (marksProblem(marks, plan.groups, plan.starts, q.box) ||
    marks.paints?.some(item => plan.layout !== 'explore' || !plan.notes?.[item.index]))) return fail();
  if (plan.layout === 'mathLesson' ? !!guidance : !guidance ||
      guidance.sha256 !== guidanceFor(q, guidance.diagram).sha256) return fail();
  withBookActivities({ [zone]: plan }, () => {
    const parts = pageParts(zone);
    // 某些步骤会用到本题另一问的得数。允许范围取原题所有小问的格，具体时机由编排凭据固定。
    const owned = new Set(parts.flatMap(part => part.cells));
    follow.entries.forEach((entry, i) => {
      const panels = entry.stage?.panels;
      if (!!entry.stage?.views?.example !== !!panels || panels && (i !== 0 ||
        panels.length !== q.explanation!.methods.length ||
        panels.some((list, m) => list.length !== q.explanation!.methods[m].steps.length))) return fail();
      if (entry.kind === 'lesson') {
        const { stage, frames } = entry;
        if (!stage || stage.beats.length !== frames.length) return fail();
        const part = plan.layout === 'mathLesson' && plan.parts[i];
        if (part) {
          if (stage.marks || stage.instrument || stage.presentation || stage.views || stage.panels) return fail();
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
        if (plan.player || !stage.instrument || typeof stage.picture.kind !== 'string' || !publicPicture(stage.picture)) return fail();
        let previous: string[] = [];
        for (const [index, beat] of stage.beats.entries()) {
          const shown = beat.revealed ?? [];
          if (beat.step >= frames.length || beat.action?.gesture !== frames[index].gesture ||
              new Set(shown).size !== shown.length || shown.some(cell => !owned.has(cell)) ||
              previous.some(cell => !shown.includes(cell))) return fail();
          previous = shown;
        }
      } else if (entry.kind === 'page') {
        if (!entry.stage?.views?.page || plan.player !== entry.kind || plan.layout !== 'illustration' ||
            entry.stage.picture.kind !== plan.task || !publicData(entry.stage.picture) ||
            pageProblem({ frames: entry.stage.beats }, entry)) return fail();
      } else {
        if (!entry.stage?.views?.page || plan.player !== entry.kind || plan.layout !== 'illustration') return fail();
        const { motions, review, tool } = entry.stage;
        const width = gridWidth(tool), height = tool.rows.length;
        for (const { action, areas } of motions) {
          const [x, y] = action.from.map(n => n / 100);
          if (areas.some(a => a.right > width || a.bottom > height) ||
            !areas.some(a => x >= a.left && x <= a.right && y >= a.top && y <= a.bottom)) fail();
          if (action.gesture !== 'tap' && (action.to[0] > width * 100 || action.to[1] > height * 100)) fail();
        }
        if (review.some(r => !entry.cues.includes(r.speech))) fail();
      }
    });
  }, source);
}
