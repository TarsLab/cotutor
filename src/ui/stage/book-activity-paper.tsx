/**
 * 从题目配置排独立答卷。按原书保留算式和口诀里的缺口，例题只显示题干与原图。
 * 同一批物品分给不同人数时，每个空保留自己的摆法，选空即可来回比较。
 */
import type { activityPlan } from '../../schema/book-activity.ts';
import { lessonExtras } from '../../schema/book-squares.ts';
import type { BookInk } from '../../schema/index.ts';
import { ShareObjects, type PaperImage } from './lesson-paper-tools.tsx';
import './book-activity-paper.css';

type Plan = NonNullable<ReturnType<typeof activityPlan>>;
type Field = (index: number) => React.ReactNode;
type Ink = BookInk['ink'];
const text = (value: string) => <span data-copy="">{value}</span>;

/** 上一行求商，下一行补口诀；也可同一行写出算式、口诀和商。 */
function Quotients({ plan, field }: { plan: Extract<Plan, { layout: 'quotient' }>; field: Field }) {
  const { facts, gaps, withResult } = plan;
  return <div className="bk-quotients" data-result={withResult}>
    {facts.map(([total, each], i) => {
      const first = i * (withResult ? 3 : 2);
      const [a, b] = gaps[i].split('_');
      const gap = (n: number) => <span className="bk-lesson-gap">（{field(n)}）</span>;
      return <div className="bk-quotient" key={first}>
        <div>{text(total + ' ÷ ' + each + ' =')}{field(first)}</div>
        <div>{withResult && text('想：')}{a && text(a)}{gap(first + 1)}{text(b + (withResult ? '，' : ''))}</div>
        {withResult && <div>{text('商是')}{gap(first + 2)}{text('。')}</div>}
      </div>;
    })}
  </div>;
}

export function ActivityPaper({ zone, plan, active, field, illustration, image, blocked, at, onSave }: {
  zone: string; plan: Plan; active: number; field: Field; illustration(): React.ReactNode;
  image: PaperImage; blocked: boolean; at(id: string): Ink; onSave(id: string, strokes: Ink): void;
}) {
  switch (plan.layout) {
    case 'share': {
      const { item, total, parts } = plan;
      const layout = lessonExtras(zone, active)[2];
      return <div className="bk-share-task" data-compare={parts.length > 1}>
        <ShareObjects key={layout} id={layout} item={item} total={total} parts={parts[active]} image={image}
          marks={at(layout)} blocked={blocked} onSave={onSave}/>
        <div className="bk-share-rows">{parts.map((count, i) =>
          <div key={i}>
            {text(item === 'banana' ? '平均分给 ' + count + ' 只小猴，每只分到' : item === 'honey' ? '每只小熊能分到' : '每份')}
            <span className="bk-lesson-gap">（{field(i)}）</span>
            {text(item === 'banana' ? '根。' : item === 'honey' ? '罐蜂蜜。' : '盒。')}
          </div>)}
        </div>
      </div>;
    }
    case 'quotient': return <Quotients plan={plan} field={field}/>;
    case 'baskets': {
      const { rows, cols } = plan;
      return <div className="bk-basket-task">
        {illustration()}
        {text(rows + ' × ' + cols + ' = ' + rows * cols)}
        <div>{[rows, cols].map((n, i) => <div key={i}>{text(rows * cols + ' ÷ ' + n + ' =')}{field(i)}</div>)}</div>
      </div>;
    }
    case 'dotFacts':
      return <div className="bk-division-model bk-dot-facts">
        {illustration()}
        <div className="bk-division-rows">
          {['乘法口诀', '乘法算式', '除法算式'].map((name, i) => <div key={name}>
            {text(name + '：')}<span className="bk-division-line">{field(i)}</span>
          </div>)}
        </div>
      </div>;
  }
}
