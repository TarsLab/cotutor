/**
 * 平均分与求商的手写答卷。原图按纸面千分比裁出，每幅图旁的记号独立保存。
 * 同一个数在图、答句和等式里含义不同，原书留了两格就让孩子分别填写。
 */
import { itemRows } from '../../schema/book-exercise-slots.ts';
import type { SharingLessonPlan } from '../../schema/book-activity.ts';
import './book-sharing-paper.css';

type Props = {
  plan: SharingLessonPlan;
  field(group: number, index: number): React.ReactNode;
  illustrate(group: number): React.ReactNode;
};
export function SharingPaper({ plan, field, illustrate }: Props) {
  const { task, material: m } = plan;
  const blank = (g: number, i = 0) => <span className="bk-lesson-gap">（{field(g, i)}）</span>;
  const line = (text: string, g: number, unit: string, i = 0) =>
    <div className="bk-lesson-statement"><span>{text}</span><span className="bk-reason-line">{blank(g, i)}{unit}。</span></div>;
  const formula = (g: number, i = 0) => <div className="bk-relation-expr">{field(g, i)}</div>;
  const result = (text: string, g: number, unit: string) => <div className="bk-relation-work">
    {formula(g)}<div className="bk-reason-line">{text}{field(g, 1)}{unit}。</div>
  </div>;
  switch (task) {
    case 'biscuits': return <>{m.rows.map(([n, each], i) => <div key={i}>
      {illustrate(i)}{line(n + ' 袋饼干，每 ' + each + ' 袋一份，分了', i, '份')}
    </div>)}</>;
    case 'leaves': return <>
      {illustrate(0)}
      <div className="bk-lesson-statement">一共有{blank(0)}片枫叶，每{blank(0, 1)}片一份，平均分成了{blank(0, 2)}份。</div>
    </>;
    case 'packs': return <>
      {illustrate(0)}{m.sticks.sizes.map((n, i) => <div key={n}>{line(m.sticks.total + ' 根小棒，每 ' + n + ' 根一份，能分成', 0, '份', i)}</div>)}
      {illustrate(1)}{m.cups.sizes.map((n, i) => <div key={n}>{line(m.cups.total + ' 个杯子，每 ' + n + ' 个装一盒，可以装', 1, '盒', i)}</div>)}
    </>;
    case 'corn': return <>{illustrate(0)}{line(m.total + ' 根玉米，可以装', 0, '袋')}{line('如果有 ' + m.moreTotal + ' 根玉米，可以装', 0, '袋', 1)}</>;
    case 'wheels': return <>{illustrate(0)}{line('每份', 0, '个')}</>;
    case 'cubes': return <>
      {illustrate(0)}
      {line('每 ' + m.each + ' 个正方体拼一个长方体，可以拼', 0, '个')}
      {line('用上面的正方体拼成 ' + m.parts + ' 个相同的长方体，每个用', 1, '个正方体')}
    </>;
    case 'peaches': return <>
      {illustrate(0)}{line(m.total + ' 个桃，每 ' + m.each + ' 个装一盘，可以装', 0, '盘')}
      {illustrate(1)}{line(m.total + ' 个桃，平均装在 ' + m.parts + ' 个盘子里，每盘装', 1, '个')}
      <div>再想一想，{m.example[0]} 个桃还可以怎样分？</div>
    </>;
    case 'lanterns': return <>
      {illustrate(0)}{line('一共有', 0, '个小灯笼')}{line('把 ' + m.each + ' 个小灯笼挂一串，可以挂', 1, '串')}
    </>;
    case 'dots': return <>
      {illustrate(0)}
      {m.sizes.map((n, i) => <div className="bk-division-row" key={n}>
        {line('每份 ' + n + ' 个，可以分成', i, '份')}
        <div className="bk-lesson-equation">{i ? field(i, 1) : m.total}÷{field(i, i ? 2 : 1)}＝{field(i, i ? 3 : 2)}</div>
      </div>)}
    </>;
    case 'fish': return <>{illustrate(0)}{line('每个鱼缸里有', 0, '条')}<div className="bk-lesson-equation">{m.total} ÷ {m.parts} ＝ {field(0, 1)}</div></>;
    case 'stools': return <>{illustrate(0)}
      <div className="bk-lesson-equation bk-relation-split">{field(0, 0)}{field(0, 1)}{field(0, 2)}＝{field(0, 3)}</div>
    </>;
    case 'carrots': return <>{illustrate(0)}一道乘法{formula(0)}两道不同的除法{formula(1)}{formula(1, 1)}</>;
    case 'divideDots': return <div className="bk-division-dots">
      {[0, 1].map(i => <div key={i}>{illustrate(i)}{formula(i)}</div>)}
    </div>;
    case 'monkeys': return <>
      {illustrate(0)}
      <div className="bk-lesson-equation">{m.total} ÷ {m.each} ＝ {field(0, 0)}</div>
      <div>想一想，{m.total} ÷ {m.other} 的商是几？</div>
      <div className="bk-lesson-equation">{m.total} ÷ {m.other} ＝ {field(1, 0)}</div>
    </>;
    case 'balloons': return <>{illustrate(0)}<div className="bk-lesson-equation">{m.total} ÷ {m.parts} ＝ {field(0, 0)}</div></>;
    case 'translate': return <>{m.rows.map(([a, b], i) => <div key={i} className="bk-division-row">
      {i === 0 ? a + ' 个三角形，每 ' + b + ' 个一份，可以分成几份？'
        : i === 1 ? '被除数是 ' + a + '，除数是 ' + b + '，商是几？' : a + ' 里面有几个 ' + b + '？'}
      {formula(i)}
    </div>)}</>;
    case 'operators': case 'covered': return <>{itemRows(plan).map(row =>
      <div className="bk-division-matrix" key={row[0].cell}>
        {row.map(({ cell, item, group, column }) => {
          const [left, right] = task === 'operators'
            ? [m.rows[item][0], m.rows[item][1] + ' ＝ ' + m.rows[item][2]]
            : m.expressions[item].split('□');
          return <div className="bk-reason-line" key={cell}>{left}{field(group, column)}{right}</div>;
        })}
      </div>)}</>;
    case 'rabbits': return result('需要', 0, '个笼子');
    case 'flowers': return <>{[
      '每个花瓶插 ' + m.each + ' 枝' + m.name + '，' + m.vases + ' 个花瓶插多少枝？',
      m.total + ' 枝' + m.name + '平均插在 ' + m.parts + ' 个花瓶里，每个花瓶插几枝？',
      m.total + ' 枝' + m.name + '插在 ' + m.parts + ' 个花瓶里，一个花瓶插 ' + m.first + ' 枝，另一个花瓶插几枝？',
    ].map((q, i) => <div key={i}>
      <p>（{i + 1}）{q}</p>{result(['一共插', '每个花瓶插', '另一个花瓶插'][i], i, '枝')}
    </div>)}</>;
    case 'stories': return <>
      <div>用同一句口诀，写一道乘法和一道除法。{m.limit < 9 && '两个乘数都不超过 ' + m.limit + '。'}</div>
      <div className="bk-division-row">乘法{formula(0)}</div>
      <div className="bk-division-row">除法{formula(0, 1)}</div>
      <div>把两个算式编成故事，说给老师听。</div>
    </>;
    default: return null;
  }
}
