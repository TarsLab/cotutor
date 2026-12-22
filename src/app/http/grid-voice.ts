/**
 * GET /api/kid/textbook/grid-voice?tutor&zone&start&cue 取当前小问的第 cue 句配音，从零编号。
 * 只从跟学脚本取原句。与课本点读共用老师的配音和家庭缓存，不让孩子端另传文本、音色。
 * 缓存键包含音色，页面地址不含音色，换老师声音后浏览器必须回家庭服务重取。
 */
import { synthesize } from '../../media/tts.ts';
import { pageCues } from '../../schema/book-grid-voice.ts';
import { canonicalSubject, cardVoice } from '../../schema/config.ts';
import type { Workspace } from '../../schema/workspace.ts';
import type { RouteResult } from './app.ts';

export async function gridVoice(ws: Workspace, q: URLSearchParams): Promise<RouteResult> {
  const id = q.get('tutor') ?? '', tutor = ws.config.tutors[id];
  const start = q.get('start') ?? '', cue = q.get('cue') ?? '';
  const text = /^\d+$/.test(start) && /^\d+$/.test(cue) && pageCues(q.get('zone') ?? '', Number(start))[Number(cue)];
  if (!text || !tutor?.enabled || canonicalSubject(tutor.subject) !== '数学') return { status: 404, json: { error: 'not_found' } };
  const voice = cardVoice(ws.config.tutors, id);
  const result = voice && await synthesize({ text, voice }, { cacheDir: ws.dirs.tts, timeoutMs: 8000 });
  return result && result.file
    ? { status: 200, file: result.file, contentType: 'audio/mpeg', cacheControl: 'no-store' }
    : { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
}
