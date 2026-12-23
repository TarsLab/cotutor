/**
 * 平均分与求商的手写答卷。原图按纸面千分比裁出，每幅图旁的记号独立保存。
 * 同一个数在图、答句和等式里含义不同，原书留了两格就让孩子分别填写。
 */
import type { SharingTask } from '../../schema/book-sharing-tasks.ts';
import { translatePrompts, flowerPrompts, operatorRows, coveredExpressions } from '../../schema/book-sharing-material.ts';
import './book-sharing-paper.css';

type Crop = [string, number, number, number, number];
const pictures: Partial<Record<SharingTask, Crop[]>> = {
  biscuits: [['八袋饼干', 177, 448, 893, 554], ['两排饼干', 188, 716, 715, 904]],
  leaves: [['枫叶', 147, 288, 896, 400]],
  packs: [['小棒', 221, 512, 655, 573], ['杯子', 195, 648, 786, 749]],
  corn: [['玉米', 166, 362, 865, 449]], wheels: [['风车', 165, 535, 909, 616]],
  cubes: [['小正方体', 157, 704, 912, 743]],
  peaches: [['已经装好的一盘', 204, 91, 344, 153], ['空盘', 204, 215, 475, 267]],
  lanterns: [['小灯笼', 143, 472, 861, 693]], dots: [['一排圆点', 162, 647, 679, 687]],
  fish: [['小鱼', 144, 663, 660, 729]],
  stools: [['凳子', 141, 80, 559, 286]], carrots: [['胡萝卜', 157, 335, 865, 426]],
  divideDots: [['左图的点', 173, 539, 330, 601], ['右图的点', 500, 518, 716, 601]],
  monkeys: [['桃子', 190, 175, 891, 214]], balloons: [['气球', 176, 812, 588, 900]],
};
export const sharingPicture = (task: SharingTask, group: number) => pictures[task]?.[group];

type Props = {
  task: SharingTask;
  field(group: number, index: number): React.ReactNode;
  illustrate(group: number): React.ReactNode;
};
export function SharingPaper({ task, field, illustrate }: Props) {
  const blank = (g: number, i = 0) => <span className="bk-lesson-gap">（{field(g, i)}）</span>;
  const line = (text: string, g: number, unit: string, i = 0) =>
    <div className="bk-lesson-statement"><span>{text}</span><span className="bk-reason-line">{blank(g, i)}{unit}。</span></div>;
  const formula = (g: number, i = 0) => <div className="bk-relation-expr">{field(g, i)}</div>;
  const result = (text: string, g: number, unit: string) => <div className="bk-relation-work">
    {formula(g)}<div className="bk-reason-line">{text}{field(g, 1)}{unit}。</div>
  </div>;
  switch (task) {
    case 'biscuits': return <>
      {illustrate(0)}{line('8 袋饼干，每 2 袋一份，分了', 0, '份')}
      {illustrate(1)}{line('12 袋饼干，每 3 袋一份，分了', 1, '份')}
    </>;
    case 'leaves': return <>
      {illustrate(0)}
      <div className="bk-lesson-statement">一共有{blank(0)}片枫叶，每{blank(0, 1)}片一份，平均分成了{blank(0, 2)}份。</div>
    </>;
    case 'packs': return <>
      {illustrate(0)}{[2, 5].map((n, i) => <div key={n}>{line('10 根小棒，每 ' + n + ' 根一份，能分成', 0, '份', i)}</div>)}
      {illustrate(1)}{[2, 4, 8].map((n, i) => <div key={n}>{line('16 个杯子，每 ' + n + ' 个装一盒，可以装', 1, '盒', i)}</div>)}
    </>;
    case 'corn': return <>{illustrate(0)}{line('14 根玉米，可以装', 0, '袋')}{line('如果有 18 根玉米，可以装', 0, '袋', 1)}</>;
    case 'wheels': return <>{illustrate(0)}{line('每份', 0, '个')}</>;
    case 'cubes': return <>
      {illustrate(0)}
      {line('每 3 个正方体拼一个长方体，可以拼', 0, '个')}
      {line('用上面的正方体拼成 5 个相同的长方体，每个用', 1, '个正方体')}
    </>;
    case 'peaches': return <>
      {illustrate(0)}{line('6 个桃，每 3 个装一盘，可以装', 0, '盘')}
      {illustrate(1)}{line('6 个桃，平均装在 2 个盘子里，每盘装', 1, '个')}
      <div>再想一想，12 个桃还可以怎样分？</div>
    </>;
    case 'lanterns': return <>
      {illustrate(0)}{line('一共有', 0, '个小灯笼')}{line('把 6 个小灯笼挂一串，可以挂', 1, '串')}
    </>;
    case 'dots': return <>
      {illustrate(0)}
      {[2, 3, 6].map((n, i) => <div className="bk-division-row" key={n}>
        {line('每份 ' + n + ' 个，可以分成', i, '份')}
        <div className="bk-lesson-equation">{i ? field(i, 1) : 12}÷{field(i, i ? 2 : 1)}＝{field(i, i ? 3 : 2)}</div>
      </div>)}
    </>;
    case 'fish': return <>{illustrate(0)}{line('每个鱼缸里有', 0, '条')}<div className="bk-lesson-equation">15 ÷ 5 ＝ {field(0, 1)}</div></>;
    case 'stools': return <>{illustrate(0)}
      <div className="bk-lesson-equation bk-relation-split">{field(0, 0)}{field(0, 1)}{field(0, 2)}＝{field(0, 3)}</div>
    </>;
    case 'carrots': return <>{illustrate(0)}一道乘法{formula(0)}两道不同的除法{formula(1)}{formula(1, 1)}</>;
    case 'divideDots': return <div className="bk-division-dots">
      {[0, 1].map(i => <div key={i}>{illustrate(i)}{formula(i)}</div>)}
    </div>;
    case 'monkeys': return <>
      {illustrate(0)}
      <div className="bk-lesson-equation">12 ÷ 3 ＝ {field(0, 0)}</div>
      <div>想一想，12 ÷ 4 的商是几？</div>
      <div className="bk-lesson-equation">12 ÷ 4 ＝ {field(1, 0)}</div>
    </>;
    case 'balloons': return <>{illustrate(0)}<div className="bk-lesson-equation">6 ÷ 3 ＝ {field(0, 0)}</div></>;
    case 'translate': return <>{translatePrompts.map((text, i) => <div key={text} className="bk-division-row">{text}{formula(i)}</div>)}</>;
    case 'operators': return <div className="bk-division-matrix">
      {operatorRows.map(([a, b, c], i) => <div className="bk-reason-line" key={i}>{a}{field(Math.floor(i / 3), i % 3)}{b} ＝ {c}</div>)}
    </div>;
    case 'covered': return <div className="bk-division-matrix">
      {coveredExpressions.map((s, i) => {
        const [l, r] = s.split('□');
        return <div className="bk-reason-line" key={s}>{l}{field(Math.floor(i / 3), i % 3)}{r}</div>;
      })}
    </div>;
    case 'rabbits': return result('需要', 0, '个笼子');
    case 'flowers': return <>{flowerPrompts.map((q, i) => <div key={q}>
      <p>（{i + 1}）{q}</p>{result(['一共插', '每个花瓶插', '另一个花瓶插'][i], i, '枝')}
    </div>)}</>;
    case 'stories': return <>
      <div>用同一句口诀，写一道乘法和一道除法。</div>
      <div className="bk-division-row">乘法{formula(0)}</div>
      <div className="bk-division-row">除法{formula(0, 1)}</div>
      <div>把两个算式编成故事，说给老师听。</div>
    </>;
    default: return null;
  }
}
