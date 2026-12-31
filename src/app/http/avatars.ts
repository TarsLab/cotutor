/**
 * 老师的头像:有哪些可挑、图在哪、换一张往 cotutor.json 写什么。家长端「样子与声音」(parent-look.ts)和孩子首页点老师「换个样子」(kid-mine.ts)挑的是同一份。
 *
 * - 出厂头像:三门主科各一个木钉娃娃(包根 avatars/<学科>.webp,出处与重渲见 scripts/avatars/peg.py)。cotutor.json 里没写 avatar 的主科老师用它,
 *   不拷进 workspace:图跟着包走,换了包就换了图。下发的是一个带后缀的名字(FACTORY_PREFIX 打头),页面按后缀判定是不是图。
 * - figshot 搭的:workspace 的 avatars/<老师>.png,存盘时 figshot 直接把 avatar 指过来。
 * - 学科首字和几个 emoji。
 * - 家长自己填的别的 emoji、别的图。换走时记在 avatarOwn,不然选不回来。
 *
 * 图都从 /api/kid/avatar/<老师> 取:不带参数是现在用的那张,?a=<下发的 avatar> 是指定的那张(地址跟着图变,同一页里换了头像不会拿到上一张)。
 * 再加 &turn=1 取木钉娃娃的转身图(avatars/<学科>-turn.webp,两面都在里面,见 ../../ui/shared/teacher-stand.ts);别的头像没有两面,404。
 */
import { existsSync, statSync } from 'node:fs';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { privateCoursePath } from '../../memory/courseware.ts';
import { canonicalSubject } from '../../schema/index.ts';
import type { Workspace } from '../workspace.ts';
import { IMAGE_EXT, IMAGE_TYPES } from './image-types.ts';

/** 本包自带的头像目录(仓库检出与 npm 安装都在包根 avatars/) */
export const PACKAGE_AVATARS_DIR = fileURLToPath(new URL('../../../avatars/', import.meta.url));
const SUBJECT_AVATARS: Readonly<Record<string, string>> = { 语文: 'chinese.webp', 数学: 'math.webp', 英语: 'english.webp' };
/** 下发给页面的出厂头像名的前缀(不是 workspace 里的路径) */
export const FACTORY_PREFIX = 'factory:';
const EMOJI = ['📖', '✏️', '🌱', '🦉', '🐼', '⭐'];

type AvatarOf = { avatar?: string; subject?: string };

const subjectAvatarName = (subject?: string): string | null => SUBJECT_AVATARS[canonicalSubject(subject) ?? ''] ?? null;
const initial = (t: { subject?: string; display: string }): string => (t.subject || t.display || '?').slice(0, 1);

/** 下发给页面的 avatar:出厂的给「factory:<文件名>」,家长写的原样,都没有 null(页面显示学科首字) */
export function shownAvatar(t: AvatarOf): string | null {
  if (t.avatar) return t.avatar;
  const f = subjectAvatarName(t.subject);
  return f ? FACTORY_PREFIX + f : null;
}

/** 可挑的一张。value 写进 cotutor.json(null = 不写,用出厂的);shown 是下发给页面的 avatar;own = 家长自己填的 */
export interface AvatarChoice { value: string | null; shown: string; label: string; image: boolean; own?: true }

/** workspace 根以内、真在的一张图 */
function imageIn(ws: Workspace, rel: string): string | null {
  if (!IMAGE_EXT.test(rel) || isAbsolute(rel)) return null;
  const file = resolve(ws.root, rel);
  return file.startsWith(ws.root + sep) && statSync(file, { throwIfNoEntry: false })?.isFile() ? file : null;
}

export function avatarChoices(ws: Workspace, name: string): AvatarChoice[] {
  const t = ws.config.tutors[name];
  const factory = subjectAvatarName(t.subject);
  const built = ['png', 'webp', 'jpg'].map((ext) => `avatars/${name}.${ext}`).find((rel) => existsSync(join(ws.root, rel)));
  const ch = initial(t);
  const out: AvatarChoice[] = [
    ...(factory ? [{ value: null, shown: FACTORY_PREFIX + factory, label: '木钉娃娃', image: true }] : []),
    ...(built ? [{ value: built, shown: built, label: 'figshot 画的', image: true }] : []),
    { value: ch, shown: ch, label: '学科字', image: false },
    ...EMOJI.map((e) => ({ value: e, shown: e, label: '', image: false })),
  ];
  const own = [t.avatar, t.avatarOwn].find((v) => v && !out.some((o) => o.value === v) && (!IMAGE_EXT.test(v) || imageIn(ws, v)));
  return own ? [{ value: own, shown: own, label: '自己填的', image: IMAGE_EXT.test(own), own: true }, ...out] : out;
}

/** 现在用的是哪一张:没写、也没有出厂图的,页面上显示的就是学科首字 */
export const currentAvatar = (t: AvatarOf & { display: string }): string => shownAvatar(t) ?? initial(t);

/** 要换掉头像时先记下家长自己填的那张。用着的不是自己填的、或早就记过 → 空的 */
export function keepOwnAvatar(ws: Workspace, name: string): { avatarOwn?: string } {
  const now = ws.config.tutors[name].avatar;
  return now && now !== ws.config.tutors[name].avatarOwn && avatarChoices(ws, name).some((o) => o.own && o.value === now) ? { avatarOwn: now } : {};
}

/** 换成 value 要往 tutors.<老师> 写的几项;不在可挑的里面 → null(不让页面往 cotutor.json 写任意路径) */
export function avatarPatch(ws: Workspace, name: string, value: unknown): { avatar: string | null; avatarOwn?: string } | null {
  const one = avatarChoices(ws, name).find((o) => o.value === value);
  return one ? { avatar: one.value, ...(one.own ? {} : keepOwnAvatar(ws, name)) } : null;
}

/** 头像的图。shown = null 取现在用的那张;指定的只认可挑的和现在用的。emoji、越界、不是图、不在 → null */
export async function avatarFile(ws: Workspace, name: string, shown: string | null, turn = false): Promise<{ file: string; contentType: string } | null> {
  const t = ws.config.tutors[name];
  if (!t) return null;
  const now = shownAvatar(t);
  const want = shown ?? now;
  if (!want || (want !== now && !avatarChoices(ws, name).some((o) => o.shown === want))) return null;
  const factory = want.startsWith(FACTORY_PREFIX) ? want.slice(FACTORY_PREFIX.length) : null;
  if (turn && !factory) return null;
  const file = factory ? join(PACKAGE_AVATARS_DIR, turn ? factory.replace('.webp', '-turn.webp') : factory) : imageIn(ws, want);
  if (!file || await privateCoursePath(ws, file)) return null;
  return { file, contentType: IMAGE_TYPES[IMAGE_EXT.exec(file)![1].toLowerCase()] };
}
