/** 家长选书和会员资源共用首页的课本入口。按实际活动、老师开关、学期和书架选出本机 PDF，册名不发给会员服务。 */
import { join } from 'node:path';
import { HOME_TILES, tutorTiles, canonicalSubject, type Workspace } from '../schema/index.ts';
import { cachedPdfIdentity } from '../memory/textbook-pdf.ts';
import { bookShelf } from '../memory/textbook-shelf.ts';
import { listActivities } from '../runtime/activities.ts';
import { tutorOrder, usableActivity } from '../runtime/home/store.ts';

export async function bookTeachers(ws: Workspace, homeOnly = false) {
  const tutors = [];
  for (const [tutor, config] of Object.entries(ws.config.tutors)) {
    if (homeOnly && (!config.enabled || config.hidden)) continue;
    const activities: string[] = [];
    const names = homeOnly ? HOME_TILES.filter(t => tutorTiles(config).includes(t.id)).map(t => t.activity)
      : (await listActivities(join(ws.root, 'agents'), tutor)).map(ref => ref.name);
    for (const name of names) {
      if ((await usableActivity(ws, tutor, name))?.base !== 'textbook') continue;
      activities.push(name);
    }
    if (!activities.length) continue;
    const tiles = HOME_TILES.filter(t => activities.includes(t.activity));
    const onHome = config.enabled && !config.hidden && tiles.some(t => tutorTiles(config).includes(t.id));
    const optionalBook = tiles.length > 0 && tiles.every(t => 'optionalBook' in t && t.optionalBook);
    const order = tutorOrder(ws).indexOf(tutor);
    tutors.push({ tutor, display: config.display, subject: canonicalSubject(config.subject), activities, onHome, optionalBook, order });
  }
  return tutors.sort((a, b) => (a.order < 0 ? Infinity : a.order) - (b.order < 0 ? Infinity : b.order));
}

export async function bookNeeds(ws: Workspace, now = new Date(), homeOnly = false) {
  const [shelf, teachers] = await Promise.all([bookShelf(ws, now), bookTeachers(ws, homeOnly)]);
  return teachers.map(t => ({ ...t, ...shelf(t.tutor) }));
}

export async function enabledBookFiles(ws: Workspace, now = new Date()) {
  const needs = await bookNeeds(ws, now, true);
  return new Set(needs.filter(t => t.onHome).flatMap(t => t.choices.map(c => c.file)));
}

/** 本地副本可改名，多位老师也可能共用一册。只有上架的文件参与指纹匹配。 */
export async function enabledBooks(ws: Workspace) {
  const books = new Map<string, Awaited<ReturnType<typeof cachedPdfIdentity>>>();
  for (const file of await enabledBookFiles(ws)) {
    const pdf = await cachedPdfIdentity(join(ws.paths.textbooks, file)).catch(() => undefined);
    if (pdf) books.set(pdf.sha256, pdf);
  }
  return books;
}

/** 家长手动获取时还要核对当时点选的文件。配置重载或同名换书后，旧请求不能安装到新书架。 */
export function bookSelection(ws: Workspace, file: string, source: string, workspace = () => ws) {
  const proceed = () => workspace().config === ws.config;
  const current = async () => proceed() && (await enabledBookFiles(ws)).has(file) &&
    (await cachedPdfIdentity(join(ws.paths.textbooks, file)).catch(() => null))?.sha256 === source;
  return { proceed, current };
}
