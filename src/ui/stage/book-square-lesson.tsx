/**
 * 点击原图题才取播放器和专用样式。按本次进入的小问建立回看范围，答卷直接求助时只保留亲手做过的板书。
 * 原书勋章按完成空数绘制，与本次示范的临时进度相互独立。
 */
import { useMemo, useState, type ComponentProps } from 'react';
import { questionName } from '../../schema/book-division.ts';
import { bookPlan } from '../../schema/book-activity.ts';
import { questionAnchor } from '../../schema/book-squares.ts';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import { moduleLoader } from './book-module.ts';
import { Waiting } from './book-lesson-waiting.tsx';
import './book-paper.css';

const usePageGuide = moduleLoader(() => import('./book-page-guide.tsx'));
type PageProps = ComponentProps<typeof import('./book-page-guide.tsx').PageGuide>;
export function PageGuide(props: PageProps) {
  const guide = usePageGuide();
  if (!guide) return <Waiting failed={guide === null} onClose={props.onClose}/>;
  return <guide.PageGuide {...props}/>;
}

export function SquareLesson({ index, onNext, onReview, ...props }: PageProps & { index: number }) {
  const [first] = useState(index);
  const starts = bookPlan(props.zone)?.starts;
  const past = useMemo(() => starts?.slice(first, index), [first, index, starts]);
  if (!starts) return null;
  return <PageGuide {...props} past={past} onNext={onNext && (at => onNext(starts.indexOf(at)))}
    onReview={at => onReview(at === undefined ? undefined : starts.indexOf(at))}/>;
}

/** 金色弧线逐空增加，题号一直可读。完成后仍在原位置，不挡下一题。 */
export function SquareMedal({ area, count, earned, total = 3 }: { area: BookGuideArea; count: number; earned: boolean; total?: number }) {
  const plan = bookPlan(area.id);
  const n = plan && 'badge' in plan ? plan.badge : undefined;
  if (!count || !total) return null;
  const [x, top] = questionAnchor(area.id, area.box), y = area.top + area.sy * top;
  return <svg className="bk-square-medal" role="img" data-zone={area.id} aria-label={questionName(area.id) + (earned ? '已通关' : '已完成 ' + count + ' 空')}
    data-earned={earned} data-count={count} viewBox="0 0 60 72" style={{ left: x - 23, top: y - 23 }}>
    {earned && <path fill="#df7940" d="M15 44L9 69L20 64L25 71L30 51L36 71L41 64L52 69L45 44Z" />}
    <circle cx="30" cy="30" r="23" fill="#087fa9" stroke="#d6e5e7" strokeWidth="5" />
    {/* 一空占一个路径单位。大表一空的弧长小于笔宽，不能逐段扣掉圆头。 */}
    <circle cx="30" cy="30" r="23" transform="rotate(-90 30 30)" pathLength={total}
      fill="none" stroke="#f8b933" strokeWidth="6" strokeDasharray={count + ' ' + total} />
    {earned && <><circle cx="30" cy="30" r="23" fill="#ffce52" stroke="#dd8b17" strokeWidth="3" />
      <circle cx="30" cy="30" r="18.5" fill="none" stroke="#fff0a7" strokeWidth="2" /></>}
    <text x="30" y="40" fontWeight="750" fontSize="29" textAnchor="middle" fill={earned ? '#784202' : 'white'}>{n}</text>
  </svg>;
}
