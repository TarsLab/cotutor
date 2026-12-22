/**
 * GET /api/kid/textbook/grid-voice?tutor&zone&start&cue 取当前小问的第 cue 句配音，从零编号。
 * GET /api/kid/textbook/grid-voice?tutor&feedback 取刚刚交卷时老师选中的一句，不能按题号遍历讲评。
 * 与课本点读共用老师的配音和家庭缓存，不让孩子端另传文本、音色。
 * 缓存键包含音色，页面地址不含音色，换老师声音后浏览器必须回家庭服务重取。
 */
import { randomUUID } from 'node:crypto';
import { synthesize } from '../../media/tts.ts';
import { pageCues } from '../../schema/book-grid-voice.ts';
import type { PaperFeedback } from '../../schema/book-squares.ts';
import { canonicalSubject, cardVoice } from '../../schema/config.ts';
import type { Workspace } from '../../schema/workspace.ts';
import type { RouteResult } from './app.ts';

// 家庭内短时保留选中的讲稿原句，不留笔迹和识图原文。只在孩子端来取声音时合成。
const comments = new Map<string, { root: string; tutor: string; text: string; until: number }>();
export function gridFeedback(ws: Workspace, tutor: string, text: string): PaperFeedback {
  if (!cardVoice(ws.config.tutors, tutor)) return { text };
  const voice = randomUUID();
  if (comments.size >= 128) comments.delete(comments.keys().next().value!);
  comments.set(voice, { root: ws.root, tutor, text, until: Date.now() + 120000 });
  return { text, voice };
}

function voiceText(ws: Workspace, tutor: string, q: URLSearchParams) {
  if (q.has('feedback')) {
    const line = comments.get(q.get('feedback')!);
    if (q.size === 2 && line && line.tutor === tutor && line.root === ws.root && line.until > Date.now()) return line.text;
    return;
  }
  const start = q.get('start') ?? '', cue = q.get('cue') ?? '';
  if (/^\d+$/.test(start) && /^\d+$/.test(cue)) return pageCues(q.get('zone') ?? '', Number(start))[Number(cue)];
}

export async function gridVoice(ws: Workspace, q: URLSearchParams): Promise<RouteResult> {
  const id = q.get('tutor') ?? '', tutor = ws.config.tutors[id];
  const text = voiceText(ws, id, q);
  if (!text || !tutor?.enabled || canonicalSubject(tutor.subject) !== '数学') return { status: 404, json: { error: 'not_found' } };
  const voice = cardVoice(ws.config.tutors, id);
  const result = voice && await synthesize({ text, voice }, { cacheDir: ws.dirs.tts, timeoutMs: 8000 });
  return result && result.file
    ? { status: 200, file: result.file, contentType: 'audio/mpeg', cacheControl: 'no-store' }
    : { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
}
