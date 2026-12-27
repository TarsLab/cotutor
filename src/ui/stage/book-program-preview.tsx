/**
 * 制稿者的离线体验页。打包时只嵌入公开资源，也可以在同一页选择另一个本地样包。
 * 保留当前窗口内各玩法的记录，关页清空，不接触家庭服务。
 */
import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BookProgramSchema, type BookProgram } from '../../schema/book-program.ts';
import { ProgramPlayer } from './book-program-player.tsx';
import './book-program-preview.css';

interface Preview { title: string; page: number; label: string; program: BookProgram }
const demos: Preview[] = JSON.parse(document.getElementById('programs')!.textContent!);

// 试用页只读含一份程序的局部包。独立筛选公开字段，不能把教师稿传给播放器。
async function load(file: File): Promise<Preview> {
  if (file.size > 8 * 1024 * 1024) throw new Error();
  const { content } = JSON.parse(await file.text());
  const results: Preview[] = [];
  for (const p of content.pages) {
    const zones = [...p.zones];
    for (const zone of zones) {
      if (Array.isArray(zone.children)) zones.push(...zone.children);
      const a = zone.teacher?.activity;
      if (a?.layout !== 'explore') continue;
      for (const { work } of a.parts) if (work?.program) {
        const program = BookProgramSchema.parse(work.program);
        if (!program.bundle) throw new Error();
        results.push({ title: String(a.heading).slice(0, 32), label: String(work.pages[0]).slice(0, 32),
          page: Number(p.printed), program });
      }
    }
  }
  if (results.length !== 1) throw new Error();
  return results[0];
}

function PreviewPage() {
  const [options, change] = useState(demos);
  // 本地试课索引可直接指向某一版。锚点只在已内嵌的程序里选择，不从文件或网络加载。
  const [index, select] = useState(() => Math.max(0, demos.findIndex(d => d.program.id === location.hash.slice(1))));
  const [failed, fail] = useState(false);
  const [revision, reload] = useState(0);
  const [hint, notice] = useState('');
  const saved = useRef(new Map<string, string>());
  const { title, page, program: { id, bundle } } = options[index];
  const show = (at: number) => { fail(false); notice(''); select(at); };
  async function open(file: File) {
    try {
      const lesson = await load(file);
      const i = demos.findIndex(o => o.program.bundle?.source === lesson.program.bundle?.source);
      const at = i < 0 ? demos.length : i;
      const next = demos.slice();
      next[at] = lesson;
      change(next);
      show(at);
      reload(n => n + 1);
      notice('已打开 ' + file.name);
    } catch { notice('请选含一个互动程序的讲稿包'); }
  }
  return <main data-many={options.length > 3 || undefined}>
    <header>
      <div><small>随书互动　/　第 {page} 页</small><h1>{title}</h1></div>
      <nav aria-label="选互动题">{options.map((o, i) => {
        const same = options.some((other, n) => n !== i && other.program.label === o.program.label);
        return <button key={i} type="button" aria-pressed={i === index} title={'第 ' + o.page + ' 页 · ' + o.title}
          onClick={() => show(i)}>{same ? o.label : o.program.label}</button>;
      })}</nav>
    </header>
    {bundle && !failed ? <ProgramPlayer key={id + '-' + revision} bundle={bundle} saved={saved.current.get(bundle.source) ?? ''}
      save={s => saved.current.set(bundle.source, s)} fallback={() => fail(true)}/> :
      <p role="status">休息一下，也可以换一份讲稿试试。</p>}
    <footer><span>{hint || '录音随包 · 离线播放'}</span>
      <label>打开本地讲稿包<input type="file" accept=".json" onChange={e => {
        const file = e.target.files?.[0];
        if (file) void open(file);
        e.target.value = '';
      }}/></label>
    </footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<PreviewPage/>);
