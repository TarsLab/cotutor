/** 数学作业核对手写、找同类讲法共用题目定位。位置有歧义时由老师请孩子指题。 */
import type { Box, Lesson, PageSource } from '../schema/index.ts';
import { lineInQuestion, photoQuestionId } from '../shared/photo-box.ts';
import { homeworkLabels, type LessonSource } from './lesson-fit.ts';
import { dayTitle, homeworkPaper } from './lesson.ts';

type PhotoPage = Extract<PageSource, { kind: 'photo' }>;

function ordinal(s: string): number {
  if (/^\d+$/.test(s)) return Number(s);
  const digit = (v: string): number => '零一二三四五六七八九'.indexOf(v === '两' ? '二' : v);
  const [tens, units] = s.split('十');
  return units === undefined ? digit(tens) : (tens ? digit(tens) : 1) * 10 + (units ? digit(units) : 0);
}

function target(p: PhotoPage, words: LessonSource['photos'], speech: string, view: Box | null, look: Lesson['look'], fresh?: readonly string[]) {
  if (!p.day) return null;
  const named = [...speech.matchAll(/第\s*([\d一二两三四五六七八九十]+)\s*([张题])/g)];
  const nums = (unit: string): number[] => [...new Set(named.filter(m => m[2] === unit).map(m => ordinal(m[1])))];
  const sheets = nums('张'), nos = nums('题');
  if (sheets.length > 1 || nos.length > 1) return null;
  const labels = homeworkLabels(p), positions = homeworkPaper(p.photos, p.day, p.origin, p.cardRuns).boxes;
  const center = (b: Box, lo: number): number => (b[lo] + b[lo + 2]) / 2;
  const inside = (outer: Box, x: number, y: number): boolean => x >= outer[0] && x <= outer[2] && y >= outer[1] && y <= outer[3];
  const focus = view ?? look?.box;
  const date = speech.replace(/\s/g, '').match(/\d{1,2}月\d{1,2}日/)?.[0];
  const index = sheets.length ? labels.findIndex(l => l.k === sheets[0] && (date ? dayTitle(l.day) === date : l.day === p.day)) :
    fresh?.length ? (fresh.length === 1 ? p.photos.findIndex(ph => ph.src === fresh[0]) : -1) :
    focus ? positions.findIndex(b => inside(b, center(focus, 0), center(focus, 1))) : -1;
  if (index < 0) return null;
  if (date && dayTitle(labels[index].day) !== date) return null;
  const ph = p.photos[index], bounds = positions[index], questions = words?.[ph.src]?.questions ?? [];
  const seen = (q: (typeof questions)[number]): boolean => {
    if (!view) return true;
    const y = bounds[1] + (q.box[1] + q.box[3]) / 2000 * (bounds[3] - bounds[1]);
    return inside(view, (q.box[0] + q.box[2]) / 2, y);
  };
  const section = speech.match(/([a-z])\s*(?:部分|区|栏|组)/i)?.[1].toUpperCase();
  const short = speech.match(/\b([A-Za-z])\s*(\d{1,3})\b/);
  const number = nos[0] ?? (short ? Number(short[2]) : undefined);
  const head = section ?? short?.[1].toUpperCase();
  let matches = number ? questions.filter(q => Number(q.no) === number && (!head || q.section === head)) : [];
  if (!number) {
    const looked = look && photoQuestionId(look.label.split('张').at(-1) ?? '');
    if (look && looked && inside(bounds, center(look.box, 0), center(look.box, 1))) matches = questions.filter(q => q.no === looked.no && (!looked.section || q.section === looked.section) && seen(q));
    if (!matches.length && view && view[3] > view[1] && view[3] - view[1] < (bounds[3] - bounds[1]) * 0.8) {
      const x = center(view, 0), y = (center(view, 1) - bounds[1]) * 1000 / (bounds[3] - bounds[1]);
      matches = questions.filter(({ box: b }) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]);
    }
  }
  const q = matches.length === 1 ? matches[0] : null;
  if (q) return { src: ph.src, label: labels[index].label + (q.section ? q.section + '部分' : '') + '第' + q.no + '题', box: [...q.box] as Box };
  if (number || head) return null;
  return { src: ph.src, label: labels[index].label, box: null };
}

export function homeworkQuestion(p: PhotoPage, words: LessonSource['photos'], speech: string, view: Box | null, look: Lesson['look']) {
  const q = target(p, words, speech, view, look);
  return q?.box ? { ...q, box: q.box } : null;
}

/** 只查这次指向的题或新交的照片。每道题单独检索，不能把两题的条件和问题拼到一起。 */
export function homeworkClues(p: PhotoPage, words: LessonSource['photos'], speech: string, view: Box | null, look: Lesson['look'], fresh: readonly string[]) {
  const named = /第\s*[\d一二两三四五六七八九十]+\s*[张题]|\b[A-Za-z]\s*\d{1,3}\b|\d+月\d+日/.test(speech);
  const targets = fresh.length && !named ? p.photos.flatMap((ph, i) => fresh.includes(ph.src)
    ? [{ src: ph.src, label: homeworkLabels(p)[i].label, box: null }] : [])
    : [target(p, words, speech, fresh.length ? null : view, fresh.length ? null : look, fresh)];
  return targets.flatMap(t => {
    const w = t && words?.[t.src];
    if (!t || !w || !w.lines.length) return [];
    const clue = (label: string, box: readonly number[] | null) => {
      const text = w.lines.filter(l => !box || lineInQuestion(l.box, box)).map(l => l.text).join('，');
      return text ? [{ label, text }] : [];
    };
    if (t.box) return clue(t.label, t.box);
    if (!fresh.length && !named && w.questions.length > 1) return [];
    return w.questions.length ? w.questions.flatMap(q => clue(t.label + (q.section ?? '') + '第' + q.no + '题', q.box)) : clue(t.label, null);
  });
}
