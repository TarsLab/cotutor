/** 首页学科字形与真实首页下发的学科标记。 */
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-board-mark-home-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { boardMarkOf, BOARD_MARK_PLACE, BOARD_MARK_JS } = await import('../src/ui/kid/board-mark.ts');
const { BOARD_MARK_ART } = await import('../src/ui/kid/board-mark-art.ts');
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');

// ---- 哪位老师写什么 ----
const want: [string | null, string | null][] = [['语文', 'yuwen'], ['中文', 'yuwen'], ['Chinese', 'yuwen'], ['数学', 'shuxue'], ['math', 'shuxue'], ['英语', 'english'], ['English', 'english'], ['英文', 'english'], ['口播', null], ['科学', null], ['', null], [null, null]];
for (const [subject, id] of want) check(`学科 ${JSON.stringify(subject)} → ${id}`, boardMarkOf(subject) === id, String(boardMarkOf(subject)));

// ---- 烤好的轮廓 ----
const ids = Object.keys(BOARD_MARK_ART).sort();
check('三个字都烤了', JSON.stringify(ids) === JSON.stringify(['english', 'shuxue', 'yuwen']), ids.join());
check('每个字都有摆法', ids.every((id) => id in BOARD_MARK_PLACE));
for (const id of ids) {
  const a = BOARD_MARK_ART[id as keyof typeof BOARD_MARK_ART];
  check(`${id} 竖着:高比宽长得多`, a.w > 0 && a.h > a.w * 1.8, `${a.w} × ${a.h}`);
  check(`${id} 路径只有命令与数(插进模板字符串不出事)`, /^[MLHVQCZ0-9 .-]+$/.test(a.d) && a.d.length > 500, a.d.slice(0, 40));
  const nums = a.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  // 外框是贴着曲线算的,控制点可以略出一点
  check(`${id} 路径坐标都在外框里`, Math.min(...nums) >= -30 && Math.max(...nums) <= Math.max(a.w, a.h) * 1000 + 30, `${Math.min(...nums)}..${Math.max(...nums)}`);
  check(`${id} 很淡`, BOARD_MARK_PLACE[id as keyof typeof BOARD_MARK_PLACE].o <= 0.08);
}

const markArt = new Function(`${BOARD_MARK_JS}; return markArt;`)() as (t: { mark: string | null }) => string;
check('首页语文页签画出字形', markArt({ mark: 'yuwen' }).includes(BOARD_MARK_ART.yuwen.d));
check('没有学科字形的页签留空', markArt({ mark: null }) === '');

// ---- 真页面与首页数据 ----
const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const ctx = createContext(loadWorkspace(root));
const kh = (await route('GET', '/api/kid/home', ctx)).json as { tutors: { name: string; mark: string | null }[] };
const marks = Object.fromEntries(kh.tutors.map((t) => [t.name, t.mark]));
check('首页数据:三门主科带 mark', marks['chinese-tutor'] === 'yuwen' && marks['math-tutor'] === 'shuxue' && marks['english-tutor'] === 'english', JSON.stringify(marks));

done();
