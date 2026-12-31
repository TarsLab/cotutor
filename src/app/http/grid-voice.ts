/**
 * GET /api/kid/textbook/grid-voice?tutor&zone&start&cue&b&generation 取当前小问的第 cue 句配音，从零编号。
 * GET /api/kid/textbook/grid-voice?tutor&zone&start&peek=1&b&generation 只读本问观察句的随包录音。
 * GET /api/kid/textbook/grid-voice?tutor&feedback 取刚刚交卷时老师选中的一句，不能按题号遍历讲评。
 * 有逐句录音的题只读本机，旧题与课本点读共用老师的配音和家庭缓存，不让孩子端另传文本、音色。
 * 缓存键包含音色，页面地址不含音色，换老师声音后浏览器必须回家庭服务重取。加 cached=1 只查本机，缺音回 204。
 */
import { enabledBookFiles } from '../textbook-shelf.ts';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { readGuideClip } from '../../memory/textbook-guide-audio.ts';
import { checkGuideFiles } from './guide-recovery.ts';
import { bookIndex } from '../../memory/textbook-pdf.ts';
import { questionPage, questionText } from '../../memory/textbook-questions.ts';
import { synthesize } from '../../media/tts.ts';
import { guidePeek, type BookExplanation } from '../../schema/book-explanation.ts';
import { followCues } from '../../schema/book-voice-cues.ts';
import type { PaperFeedback } from '../../schema/book-squares.ts';
import { canonicalSubject, cardVoice } from '../../schema/config.ts';
import type { Workspace } from '../../schema/workspace.ts';
import type { AppContext, RouteResult } from './app.ts';
import { speechOptions } from '../machine/model-capabilities.ts';

// 家庭内短时保留选中的讲稿原句，不留笔迹和识图原文。语文跟学（./book-prose.ts）的交卷回应也存在这里。只在孩子端来取声音时合成。
const comments = new Map<string, { root: string; tutor: string; text: string; until: number }>();
export function gridFeedback(ws: Workspace, tutor: string, text: string): PaperFeedback {
  if (!cardVoice(ws.config.tutors, tutor)) return { text };
  const voice = randomUUID();
  if (comments.size >= 128) comments.delete(comments.keys().next().value!);
  comments.set(voice, { root: ws.root, tutor, text, until: Date.now() + 120000 });
  return { text, voice };
}

export function feedbackLine(ws: Workspace, tutor: string, id: string) {
  const line = comments.get(id);
  if (line && line.tutor === tutor && line.root === ws.root && line.until > Date.now()) return line.text;
}

async function voiceText(ws: Workspace, tutor: string, q: URLSearchParams) {
  if (q.has('feedback')) return q.size === (q.has('cached') ? 3 : 2) ? feedbackLine(ws, tutor, q.get('feedback')!) : undefined;
  const start = q.get('start') ?? '', cue = q.get('cue') ?? '';
  const peek = q.has('peek');
  if (!/^\d+$/.test(start)) return;
  if (peek ? q.get('peek') !== '1' || q.has('cue') || !q.has('b') : !/^\d+$/.test(cue)) return;
  const zone = q.get('zone') ?? '';
  // 与 /guide 绑定同一代。取不到时保留画面节拍，不能在换版后念到另一份讲词。
  const b = q.get('b'), generation = q.get('generation');
  if (!b || !generation || !zone || !ws.sandbox && !(await enabledBookFiles(ws)).has(b)) return;
  const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), b, 'installed', generation);
  if (index?.layout !== 'math' || !index.sha256) return;
  const page = await questionPage(index, zone);
  if (!page) return;
  const json = await questionText(ws.root, index, page, zone);
  if (!json) {
    void checkGuideFiles(ws, index.sha256);
    return;
  }
  const script = JSON.parse(json) as BookExplanation;
  const { methods, follow } = script;
  const starts = methods[0].steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  if (!follow) return;
  const text = peek ? guidePeek(script, Number(start)) : followCues(follow, starts, Number(start))[Number(cue)];
  if (peek && text && !script.audio) return { clip: undefined };
  if (text && script.audio) {
    const clip = await readGuideClip(ws.root, index.sha256, script, text);
    if (!clip) void checkGuideFiles(ws, index.sha256);
    return { clip };
  }
  return text;
}

export async function gridVoice(ws: Workspace, q: URLSearchParams, ctx?: AppContext): Promise<RouteResult> {
  const id = q.get('tutor') ?? '', tutor = ws.config.tutors[id];
  const text = tutor?.enabled && canonicalSubject(tutor.subject) === '数学' && await voiceText(ws, id, q);
  if (!text) return { status: 404, json: { error: 'not_found' } };
  if (typeof text === 'object') return text.clip
    ? { status: 200, body: text.clip.data, contentType: 'audio/mpeg', cacheControl: 'no-store' }
    : { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
  const voice = cardVoice(ws.config.tutors, id);
  const cached = q.get('cached') === '1';
  const result = voice && await synthesize({ text, voice }, {
    ...(ctx ? speechOptions(ctx, voice, cached) : { cacheDir: ws.dirs.tts, cacheOnly: cached }), timeoutMs: 8000,
  });
  return result && result.file
    ? { status: 200, file: result.file, contentType: 'audio/mpeg', cacheControl: 'no-store' }
    : { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
}
