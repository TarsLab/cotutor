/**
 * node scripts/probe-book-math.mjs <整册.zones.json> [--browser chromium|webkit]
 * 编稿时逆查数学逐问教具的每个原格、触点和示范。浏览器模式用公开题面排版，
 * 不读家庭 PDF 或请求配音。窄屏、左右手和画面越界按实际舞台组件测量。
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { lawExample } from '../src/schema/book-math-operation-law.ts';
import { isNumberTable } from '../src/schema/book-math-number-workshop.ts';
import { bookGuideAreas, guideHit } from '../src/chalk/kit/book-guide.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkBookActivities, checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeMathBlank, gradeMathRow } from '../src/runtime/journal/book-math-lesson-grade.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { walkZones, zoneRegions } from '../src/schema/zones.ts';
import { practicePage } from '../src/ui/stage/book-practice-questions.ts';

const { positionals, values: { browser: engine } } = parseArgs({ allowPositionals:true, options: { browser: { type: 'string' } } });
if (positionals.length !== 1 || engine && !['webkit','chromium'].includes(engine))
  throw Error('请提供整册包路径，浏览器可选 chromium 或 webkit');
const pack = parseZonePack(await readFile(positionals[0], 'utf8'));
const { content } = pack, sha = content.source.sha256;
const min = checkGuideRelease(pack);
const { rows } = checkBookActivities(content, page => new Set(practicePage(bookGuideAreas(page)).map(q => q.zone)));
const { activities, blankSizes } = practiceSummary(content.pages, sha);
const stats = { pages: 0, questions: 0, papers: 0, starts: 0, frames: 0, actions: 0, targets: 0, printed: 0, notes: 0, answers: 0 };
const lessons = [], errors = [];
function checkPoint(areas, id, start, [l,t,r,b], name) {
  const hit = guideHit(areas,(l+r)/2,(t+b)/2);
  if (hit?.id !== id || hit.start !== start)
    errors.push(id + '/' + start + ' 的' + name + '点到了 ' + (hit ? hit.id + '/' + hit.start : '题外'));
}
withBookActivities(Object.fromEntries(rows), () => {
  for (const page of content.pages) {
    const areas = bookGuideAreas(page);
    const questions = [];
    walkZones(page.zones, q => {
      const id = q.id, plan = activities[id], activity = q.teacher?.activity;
      if (activity?.layout !== 'mathLesson' && !(activity?.layout === 'relations' && activity.model.kind === 'reflection')) return;
      assert.ok(plan && !('keys' in plan) && !('feedback' in plan) && !('prep' in plan), id + ' 题面或答案隔离');
      const { follow, targets, methods } = q.explanation;
      const parts = pageParts(id), regions = zoneRegions(q);
      const rule = squareRule(page,id);
      assert.equal(!!rule, !!plan.groups.length, id + ' 交卷入口');
      assert.equal(parts.length, follow.entries.length, id);
      if (rule) stats.papers++;
      stats.questions++;
      for (const [i,{start,cells}] of parts.entries()) {
        const { hit, frames } = follow.entries[i];
        const location = id + '/' + hit;
        assert.equal(methods[0].steps[start].hit, hit, location);
        for (const box of targets[hit]) {
          checkPoint(areas,id,start,box,hit);
          stats.targets++;
        }
        assert.ok(pageCues(id,start,follow).length, location);
        const rendered = followFrames(id,start,follow);
        assert.equal(rendered.length, frames.length, location);
        assert.deepEqual(rendered.at(-1).demo, frames.at(-1).demo, location);
        stats.starts++;
        stats.frames += frames.length;
        stats.actions += rendered.filter(f => f.action).length;
        if (!cells.length) continue;
        assert.ok(rule && plan.layout === 'mathLesson', location);
        const whole = isNumberTable(plan.parts[i]) || lawExample(plan.parts[i]);
        const keys = cells.map(cell => JSON.parse(rule.answers.get(cell)));
        for (const [k,cell] of cells.entries()) {
          const name = cell.slice(cell.indexOf('.')+1);
          if (plan.printed.includes(name)) {
            const region = regions.find(r => r.id === name);
            checkPoint(areas,id,start,region.box,name);
            stats.printed++;
          }
          for (const v of keys[k])
            assert.equal(gradeMathBlank(plan,cell,v,rule.answers.get(cell)), whole ? 'unclear' : 'correct', cell + ' 的' + v);
          stats.answers++;
        }
        if (plan.parts[i].coupled || whole) for (let j = 0; j < keys[0].length; j++)
          assert.equal(gradeMathRow(plan,cells,keys.map(variants => variants[j]),rule.answers).verdict,'correct',location);
      }
      stats.notes += plan.notes?.length ?? 0;
      questions.push({ id, box:q.box, follow, sizes:blankSizes[id] });
    });
    if (questions.length) {
      lessons.push({ page:page.page, questions });
      stats.pages++;
    }
  }
}, sha);
assert.ok(stats.questions, '没有逐问数学题');
console.log('最低播放器', min, stats);
assert.deepEqual(errors,[]);
if (engine) await browserCheck();

async function browserCheck() {
  if (!process.env.PLAYWRIGHT_CORE) throw Error('请指定环境变量 PLAYWRIGHT_CORE');
  const playwright = createRequire(import.meta.url)(resolve(process.env.PLAYWRIGHT_CORE));
  const bundle = await build({
    entryPoints:[fileURLToPath(new URL('./_book-math-screen.mjs',import.meta.url))],
    define:{ __COTUTOR_STAGE__:'true', 'process.env.NODE_ENV':'"production"' },
    bundle:true, jsx:'automatic', minify:true, write:false, outdir:'probe',
  });
  const source = ext => bundle.outputFiles.find(f => f.path.endsWith(ext)).text;
  const browser = await playwright[engine].launch(engine==='chromium' ? {args:['--use-mock-keychain']} : {});
  try {
    const page = await browser.newPage({ isMobile:true, hasTouch:true, reducedMotion:'reduce' });
    page.on('pageerror', e=>errors.push(e.message));
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}#book{position:absolute;inset:0;overflow:clip}</style><div id="book"></div>');
    await page.addStyleTag({ content:source('.css') });
    await page.addScriptTag({ content:source('.js') });
    await page.evaluate(data=>window.mathScreen.install(data),{ activities, lessons });
    for (const [width,height] of [[1133,712],[768,1024],[390,844],[320,640],[844,390]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>window.innerWidth===w,width);
      const result=await page.evaluate(handIn=>window.mathScreen.measure(handIn),width===768);
      console.log(engine,width+'×'+height,result.count,'个入口',result.papers,'份答卷');
      assert.equal(result.papers,stats.papers);
      errors.push(...result.errors);
      const watched=await page.evaluate(()=>window.mathScreen.follow());
      console.log(engine,width+'×'+height,watched.count,'帧',watched.actions,'次手势');
      assert.deepEqual(watched.errors,[]);
      assert.equal(watched.count,stats.frames);
      assert.equal(watched.actions,stats.actions);
    }
    const result=await page.evaluate(()=>window.mathScreen.pictures());
    assert.equal(result.count, stats.frames);
    errors.push(...result.errors);
    console.log(engine,result.count,'帧');
    assert.deepEqual([...new Set(errors)],[]);
  } finally { await browser.close(); }
}
