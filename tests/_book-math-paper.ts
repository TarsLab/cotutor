/**
 * 用临时课本保存、交卷、再打开。模拟识图只需提供转写结果，操作题不传图片。
 * 同一道题的重试共享原笔和凭据，连同实际存储路径一起验证。
 */
import { activities, guides } from './_book-current.ts';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import type { ConnectionPlan } from '../src/schema/book-connections.ts';
import type { ReviewQuestion } from '../src/schema/book-review.ts';
import { practicePlan } from '../src/schema/book-activity.ts';
import type { PracticePlan, MultiplesPlan, WordPlan, StudyPlan, LengthLessonPlan, CampusPlan, RelationPlan, SharingLessonPlan, SortingPlan, TimesLessonPlan } from '../src/schema/book-activity.ts';
import type { IllustrationPlan } from '../src/schema/book-illustration.ts';
import { pageCellNames } from '../src/schema/book-reasoning.ts';
import { isSortingMark, operationPaper } from '../src/schema/book-operations.ts';
import { pageNumber, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission, type Zone } from '../src/schema/index.ts';
import { gradingRows, type SquareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import type { Look } from '../src/scenes/look.ts';

export const noLook: Look = async () => { throw Error('不应请求识图'); };

/** 从公开格序合成讲稿，核对整页规则和孩子提问时老师读到的内容。 */
export function mathLesson(zone: string, plan: PracticePlan | ReviewQuestion | WordPlan | StudyPlan | ConnectionPlan | LengthLessonPlan | CampusPlan | SharingLessonPlan | RelationPlan | SortingPlan | TimesLessonPlan | IllustrationPlan | MultiplesPlan, writes: { at: string; text: string }[]) {
  const { page, kind, method, starts, paper, ...activity } = structuredClone(plan);
  const guide = plan === activities[zone] ? structuredClone(guides[zone]) : undefined;
  const ids = activity.groups.flat(), original = pageCellNames(activity);
  const parts = starts.map(start => ({
    hit: guide?.entries[starts.indexOf(start)].hit ?? '入口' + start, focus: '分清总数', facts: ['数量'], needs: '认识单位', difficulty: '列式',
    misconception: '单位混用', evidence: '说清含义',
    approaches: [{ name: '看图', when: '有疑问', check: '指一组', hint: '看单位', stop: '等孩子说' }],
  }));
  const q: Zone = {
    id: zone, kind, label: zone, box: [10, 10, 980, 980],
    teacher: { activity, paper, prep: [{ method, goal: '列式', when: '有疑问', needs: '读题', hint: '看单位', stop: '等孩子说' }],
      teaching: { intent: '分清数量', parts },
      ...(ids.length && { feedback: { complete: '这道题完成了。', retry: '再看题里的条件。' } }) },
    regions: original.map(id => ({ id, kind: 'write', cell: 'blank', label: id, box: [100, 100, 200, 200] })),
    explanation: { follow: guide, methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 }, (_, i) => {
      const j = starts.indexOf(i);
      if (j < 0) return { say: '看一看' };
      const write = activity.layout === 'study' ? writes.filter(w => activity.fields[j].includes(ids.indexOf(w.at)))
        : writes.filter(w => activity.fields.findIndex(f => f.includes(ids.indexOf(w.at))) === j);
      return { say: '看看题目', hit: parts[j].hit, ...(write.length && { write }) };
    }) }] },
  };
  return { page, zones: [q] };
}

export function mathPaper(root: string, rule: SquareRule) {
  const { zone } = rule, n = pageNumber(zone);
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '模拟.pdf#' + n, src: '模拟.pdf', title: zone, layout: 'math', pages: [n], cut: 0, pick: false,
    notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const ids = gradingRows(zone).flat();
  assert.deepEqual([...rule.answers.keys()], ids);
  const step = Math.min(80, Math.floor(1000 / ids.length));
  const written = practicePlan(zone)?.task === 'matchFacts' ? gradingRows(zone).map(row => row[0])
    : ids.filter(id => !isSortingMark(zone, id));
  const fields: HandInPaper['fields'] = written.map((cell, i) => ({ cell, box: [20, i * step, 880, (i + 1) * step - 4] }));
  const paper = { fields, image: 'data:image/jpeg;base64,' + createCanvas(720, 960).toBuffer('image/jpeg').toString('base64') };
  const items: SquareSubmission[] = ids.map((cell, i) => ({ cell, strokes: [[[120 + i, 20], [150, 280]]] }));
  assert.ok(SquareGradeSchema.safeParse({ submissions: items, paper }).success);
  const image = operationPaper(zone) ? undefined : answerSheet(rule, items, paper);
  assert.ok(operationPaper(zone) || image);
  const save = (changes = items) => updateSheet(root, SQUARES_SOURCE, n, stored => {
    for (const { cell, strokes } of changes) {
      if (strokes.length) stored.cells[cell] = strokes;
      else delete stored.cells[cell];
    }
    return true;
  });
  const submit = (look: Look, rows = items) => gradeSquares(root, page, '模拟', look, rows, rule, undefined, undefined, image);
  const status = () => gradeSquares(root, page, '模拟', noLook, undefined, rule);
  return { ids, items, save, submit, status, rule, paper };
}
