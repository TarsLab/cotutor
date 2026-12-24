/**
 * 校园小导游的逐题材料。制包和安装时核对地点、朝向、纸牌、选项与主讲和跟学是否相符。
 * 自然线索的判断依据不能从裁图自动读出，选项答案留在教师稿，不放进公开课页。
 */
import { z } from 'zod';
import type { GuideActivity } from './book-activity-source.ts';
import { campusBoards, campusDemos } from './book-campus-demos.ts';
import { bearing, directions, floorLabels, siteAt } from './book-campus-material.ts';
import type { CampusTask } from './book-campus-tasks.ts';
import { picture } from './book-exercise-material.ts';
import type { BookExplanation } from './book-explanation.ts';

const unique = (values: unknown[]) => new Set(values).size === values.length;
const text = (n: number) => z.string().min(1).max(n).regex(/^\S(?:[^\r\n]*\S)?$/u);
const name = text(4);
const direction = z.enum(['北', '东', '南', '西']);
const spin = z.literal([-1, 1]);
const site = z.strictObject({
  name, icon: z.enum(['楼房', '体育馆', '操场', '图书馆', '大门', '车棚']),
  roof: z.string().regex(/^#[a-f0-9]{6}$/i).optional(),
});
export type CampusSite = z.infer<typeof site>;
const sites = z.array(site).length(9).refine(values => unique(values.map(s => s.name)));
const path = (n: number) => z.array(name).length(n).refine(unique);
function connected(sites: CampusSite[], names: string[]) {
  return names.every((s, i) => i ? bearing(sites, names[i - 1], s) >= 0 : siteAt(sites, s) >= 0);
}
const three = z.array(text(6)).length(3);
const question = z.strictObject({ ask: text(48), options: z.array(text(14)).length(2).refine(unique) });
const clue = question.extend({
  kind: z.enum(['star', 'tree', 'snow', 'moss']), name, picture, notes: z.array(text(6)).max(2),
}).refine(c => c.notes.length === { star: 0, tree: 1, snow: 2, moss: 1 }[c.kind]);

const schemas = {
  facing: z.strictObject({ sites, start: name, at: name, aim: name, toward: path(2) }).refine(m => {
    // 人站在九宫格中间，两个朝向相反，参照物应在侧面，两次都能伸手指向它。
    const aim = bearing(m.sites, m.at, m.aim);
    return siteAt(m.sites, m.at) === 4 && aim >= 0 && unique([m.start, m.aim, ...m.toward]) &&
      [m.start, ...m.toward].every(s => bearing(m.sites, m.at, s) >= 0) &&
      m.toward.every(s => bearing(m.sites, m.at, s) % 2 !== aim % 2);
  }),
  sunrise: z.strictObject({ name, event: z.enum(['日出', '日落']), needle: z.enum(['红', '蓝']), pictures: z.array(picture).length(2) }),
  record: z.strictObject({ facing: direction, pairStarts: z.tuple([direction, direction]) })
    .refine(({ pairStarts: [a, b] }) => directions.indexOf(a) % 2 !== directions.indexOf(b) % 2),
  makeCard: z.strictObject({ facing: direction, spin }),
  rotate: z.strictObject({
    tops: z.array(direction).length(4).refine(unique), given: direction, target: direction, spin,
    fill: z.strictObject({ side: z.enum(['上', '右', '下', '左']), direction }),
  }).refine(m => directions.indexOf(m.given) % 2 !== directions.indexOf(m.target) % 2),
  map: z.strictObject({ top: direction, spin }),
  plan: z.strictObject({ sites, places: path(5), routes: z.tuple([path(3), path(2)]) }).refine(m =>
    m.places.every(s => siteAt(m.sites, s) >= 0) && m.routes.every(route => !route.includes(m.places[0]) &&
      route.every(s => m.places.includes(s)) && connected(m.sites, [m.places[0], ...route]))),
  host: z.strictObject({ sites, paths: z.tuple([path(1), path(2), path(3), path(3), path(3)]) })
    .refine(m => m.paths.every(route => connected(m.sites, route))),
  research: z.strictObject({ landmarks: z.array(text(3)).length(2).refine(unique), sign: name, turn: spin,
    mapLabels: z.array(text(6)).length(2), topics: three, sources: three, review: three }),
  clues: z.strictObject({ intro: text(48), items: z.array(clue).length(4).refine(items => unique(items.map(c => c.kind))) }),
  floor: z.strictObject({
    upper: z.array(text(6)).length(8), lower: z.array(text(6)).length(5), room: text(6), arrow: z.enum(['左', '右']),
    sideExit: text(2), lowerExit: name, outside: text(7), marker: z.enum(['红', '蓝']),
    items: z.array(question).length(6), pictures: z.array(picture).length(1),
  }).refine(m => m.sideExit !== m.lowerExit && [...m.upper, ...m.lower].filter(s => s === m.room).length === 1),
} satisfies Record<CampusTask, z.ZodType>;

export type CampusMaterial = { [K in CampusTask]: z.infer<typeof schemas[K]> };
export type CampusData = { [K in CampusTask]: { task: K; material: CampusMaterial[K] } }[CampusTask];
type Source = Extract<GuideActivity, { layout: 'campus' }>;

export function validCampusMaterial(task: CampusTask, value: unknown, clueAnswers?: string[]) {
  if (!schemas[task].safeParse(value).success) return false;
  if (task === 'clues') {
    const { items } = value as CampusMaterial['clues'];
    return clueAnswers?.length === items.length && items.every((q, i) => q.options.includes(clueAnswers[i]));
  }
  if (clueAnswers !== undefined) return false;
  if (task !== 'floor') return true;
  const floor = value as CampusMaterial['floor'];
  return floorLabels(floor).every((s, i) => floor.items[i].options.includes(s));
}

export function publicCampus({ clueAnswers, ...a }: Source, script: Partial<Pick<BookExplanation, 'follow' | 'methods'>>) {
  if (!validCampusMaterial(a.task, a.material, clueAnswers)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & CampusData;
  const steps = script.methods?.[0]?.steps;
  if (steps && !campusBoards(p, steps)) return;
  if (script.follow && !campusDemos(p, script.follow)) return;
  return p;
}
