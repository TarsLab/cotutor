/**
 * 老师的出厂头像:三门主科各一张木钉娃娃(包根 avatars/<学科>.webp,出处与重渲见 scripts/avatars/peg.py)。
 * cotutor.json 里没写 avatar 的主科老师用出厂图，填写的字、emoji 和图片路径原样下发。
 * 不拷进 workspace:图跟着包走,换了包就换了图。页面按 avatar 的后缀判定是不是图,所以下发的是一个带后缀的名字(FACTORY_PREFIX 打头),
 * 图本身和 figshot 的一样从 /api/kid/avatar/<老师> 取。
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalSubject } from '../../schema/index.ts';

/** 本包自带的头像目录(仓库检出与 npm 安装都在包根 avatars/) */
export const PACKAGE_AVATARS_DIR = fileURLToPath(new URL('../../../avatars/', import.meta.url));
const SUBJECT_AVATARS: Readonly<Record<string, string>> = { 语文: 'chinese.webp', 数学: 'math.webp', 英语: 'english.webp' };
/** 下发给页面的出厂头像名的前缀(不是 workspace 里的路径) */
export const FACTORY_PREFIX = 'factory:';

type AvatarOf = { avatar?: string; subject?: string };

const subjectAvatarName = (subject?: string): string | null => SUBJECT_AVATARS[canonicalSubject(subject) ?? ''] ?? null;

/** 这门学科的出厂头像在包里的文件(不管这位老师现在用不用);不是三门主科 → null */
export function subjectAvatarFile(subject: string | undefined): string | null {
  const f = subjectAvatarName(subject);
  return f ? join(PACKAGE_AVATARS_DIR, f) : null;
}

/** 出厂头像在包里的文件;不用出厂的 → null */
export function factoryAvatarFile(t: AvatarOf): string | null {
  return t.avatar ? null : subjectAvatarFile(t.subject);
}

/** 下发给页面的 avatar:出厂的给「factory:<文件名>」,家长写的原样,都没有 null(页面显示学科首字) */
export function shownAvatar(t: AvatarOf): string | null {
  if (t.avatar) return t.avatar;
  const f = subjectAvatarName(t.subject);
  return f ? FACTORY_PREFIX + f : null;
}
