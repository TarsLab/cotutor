/**
 * 家长端「样子与声音」(家长端首页点一位老师的那一行):头像、说话的声音(嘴,全部 56 个)、点读的声音(配音,3.1 的 plus 与 flash,src/media/tts-voices.ts),点了就存。
 * 以前选的、不在表里的(3.0 的基础音色)排最前、标「以前选的」,照样能用。
 * 声音全给,页面上点「换一个」开弹窗挑:搜、按男女 / 口音 / 中英 / 年纪 / 场景筛;现在用的排最前、出厂的那个标出来。声音只在这里改,头像孩子在首页「我的」里也能换(kid-mine.ts);工作台都不重复。别的头像直接写 cotutor.json。
 *
 *   GET  /api/parent/tutors/<老师>/look                          现在用的与可选的(头像、嘴、配音)
 *   PUT  /api/parent/tutors/<老师>/look                          {avatar?: string | null, mouth?: string, voice?: string};回 GET 那份
 *   GET  /api/parent/tutors/<老师>/look/preview?kind=mouth|card&voice=…   试听,念的句子服务端定(./voice-preview.ts,有缓存)
 *
 * 头像有哪些可挑、怎么写见 avatars.ts;avatar null = 用出厂的(三门主科是木钉娃娃,别的显示学科首字)。
 * 挑回出厂的那个声音就删掉那一项,cotutor.json 里不留和缺省一样的值。
 */
import { REALTIME_VOICES, isRealtimeVoice } from '../../realtime/voices.ts';
import { TTS_VOICES } from '../../media/tts.ts';
import { SHIPPED_CARD_VOICES, SHIPPED_MOUTHS, canonicalSubject, cardVoice, mouthVoice, type CotutorConfig } from '../../schema/index.ts';
import { patchConfig } from '../workspace.ts';
import type { AppContext, RouteResult } from './app.ts';
import { avatarChoices, avatarPatch } from './avatars.ts';
import { cardPreview, mouthPreview } from './voice-preview.ts';

/** 试听念的句子:学科的口吻 */
const MOUTH_SAMPLE: Readonly<Record<string, string>> = { 语文: '你好呀,今天我们读哪一课?', 数学: '你好呀,今天想算点什么?', 英语: 'Hello! 今天我们学哪几个单词?' };
const CARD_SAMPLE: Readonly<Record<string, string>> = { 语文: '小蝌蚪找妈妈', 数学: '二十八加十五等于四十三', 英语: 'apple, banana, orange' };

/**
 * 一个声音:页面拿这些字段画男女(圆里一个字)、语言口音、年纪、场景的标签与筛选。
 * 嘴的 lang 是口音(普通话 / 粤语 / 四川话……),卡的配音的 lang 是中文 / 英文;age、scene 只有卡的配音有;
 * warn 是要提醒家长的一句(中英夹着说时中文带英文腔,英语老师的讲稿就是这样)。
 */
interface VoiceOption { voice: string; name: string; gender: string; lang: string; trait: string; age?: number; scene?: string; warn?: string; shipped: boolean }
interface AvatarOption { value: string | null; label: string; img?: string; text?: string }

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const bad = (message: string): RouteResult => ({ status: 400, json: { error: 'bad_request', message } });

/** 现在用的排最前,出厂的其次,别的照表里的先后 */
const ranked = <T extends { voice: string }>(all: readonly T[], current: string | undefined, shipped: string | undefined): T[] => {
  const rank = (v: T): number => (v.voice === current ? 0 : v.voice === shipped ? 1 : 2);
  return [...all].sort((a, b) => rank(a) - rank(b));
};

function mouthOptions(c: CotutorConfig, name: string): VoiceOption[] {
  const current = mouthVoice(c.live, name);
  const known = REALTIME_VOICES.some((v) => v.voice === current) ? [] : [{ voice: current, name: current, gender: '', trait: '', lang: '普通话' }];
  return ranked([...known, ...REALTIME_VOICES], current, SHIPPED_MOUTHS[name]).map((v) => {
    // 表里的「(缺省)」是说 realtime 模型自己的缺省,家长用不着;「;中英夹着说……」拆成 warn
    const [trait, extra = ''] = v.trait.replace(/\(缺省\)$/, '').split(';');
    return { voice: v.voice, name: v.name, gender: v.gender, lang: v.lang, trait, ...(extra.includes('英文腔') ? { warn: '中英夹着说带英文腔' } : {}), shipped: SHIPPED_MOUTHS[name] === v.voice };
  });
}

function cardOptions(c: CotutorConfig, name: string): VoiceOption[] {
  const current = cardVoice(c.tutors, name);
  const known = !current || TTS_VOICES.some((v) => v.voice === current) ? [] : [{ voice: current, model: '', name: current.replace(/^qwen-audio-[\d.]+-tts-[a-z]+-/, ''), gender: '', age: 0, trait: '以前选的,不在现在的音色表里;还能用,换了就选不回来', scene: '', lang: '中文' }];
  return ranked([...known, ...TTS_VOICES], current, SHIPPED_CARD_VOICES[name]).map((v) => ({
    voice: v.voice, name: v.name, gender: v.gender === '女' || v.gender === '男' ? v.gender : '', lang: v.lang, trait: v.trait,
    ...(v.age ? { age: v.age } : {}), ...(v.scene ? { scene: v.scene } : {}), shipped: SHIPPED_CARD_VOICES[name] === v.voice,
  }));
}

const avatarOptions = (ctx: AppContext, name: string): AvatarOption[] => avatarChoices(ctx.ws, name).map((o) => ({
  value: o.value, label: o.label, ...(o.image ? { img: `/api/kid/avatar/${name}?a=${encodeURIComponent(o.shown)}` } : { text: o.shown }),
}));

function look(ctx: AppContext, name: string): Record<string, unknown> {
  const c = ctx.ws.config;
  const t = c.tutors[name];
  return {
    tutor: { name, display: t.display },
    // 没写、也没有出厂图的给 null,页面哪格都不亮
    avatar: { current: t.avatar || null, options: avatarOptions(ctx, name) },
    mouth: { current: mouthVoice(c.live, name), options: mouthOptions(c, name) },
    card: { current: cardVoice(c.tutors, name) ?? null, options: cardOptions(c, name) },
  };
}

export async function parentLookRoute(method: string, p: string, url: URL, ctx: AppContext, body: unknown): Promise<RouteResult | null> {
  const m = /^\/api\/parent\/tutors\/([a-z0-9][a-z0-9-]*)\/look(?:\/(preview))?$/.exec(p);
  if (!m) return null;
  const [, name, sub] = m;
  const t = ctx.ws.config.tutors[name];
  if (!t) return { status: 404, json: { error: 'no_such_tutor' } };
  const subject = canonicalSubject(t.subject) ?? '';
  if (sub === 'preview') {
    if (method !== 'GET') return { status: 405, json: { error: 'method_not_allowed' } };
    const voice = url.searchParams.get('voice')?.trim() ?? '';
    return url.searchParams.get('kind') === 'card' ? cardPreview(ctx.ws, voice, CARD_SAMPLE[subject] ?? CARD_SAMPLE.语文, ctx) : mouthPreview(ctx, voice, MOUTH_SAMPLE[subject] ?? MOUTH_SAMPLE.语文);
  }
  if (method === 'GET') return { status: 200, json: look(ctx, name) };
  if (method !== 'PUT') return { status: 405, json: { error: 'method_not_allowed' } };
  if (!isObj(body)) return bad('要 {avatar?, mouth?, voice?}');
  const tutor: Record<string, unknown> = {};
  const patch: Record<string, unknown> = { tutors: { [name]: tutor } };
  if ('avatar' in body) {
    const face = avatarPatch(ctx.ws, name, body.avatar);
    if (!face) return bad('头像只能从给的几个里挑;别的(图片路径、别的 emoji)直接写 cotutor.json');
    Object.assign(tutor, face);
  }
  if (body.mouth !== undefined) {
    if (typeof body.mouth !== 'string' || !isRealtimeVoice(body.mouth)) return bad(`说话的声音不认「${String(body.mouth)}」`);
    patch.live = { voices: { [name]: body.mouth === SHIPPED_MOUTHS[name] ? null : body.mouth } };
  }
  if (body.voice !== undefined) {
    if (typeof body.voice !== 'string' || !TTS_VOICES.some((v) => v.voice === body.voice)) return bad(`点读的声音不认「${String(body.voice)}」`);
    tutor.voice = body.voice === SHIPPED_CARD_VOICES[name] ? null : body.voice;
  }
  try {
    await patchConfig(ctx.ws, patch);
  } catch (err) {
    return bad(err instanceof Error ? err.message : String(err));
  }
  await ctx.reload();
  return { status: 200, json: look(ctx, name) };
}
