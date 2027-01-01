/**
 * 随书跟做的手势图标。起点、路线和箭头都在教具自己的 SVG 里，转屏时只需把指尖和
 * 箭头的大小换回屏幕像素。位置始终跟着当前一格、琴键或数轴刻度，图标不参与命中。
 */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cueAboveLabel, cueOnText } from './book-guide-gesture.ts';
import './book-touch-cue.css';

type Point = [number, number];
type Gesture = { from: Point } & (
  { gesture: 'tap' } | { gesture: 'drag' | 'swipe'; to: Point; rise?: number }
);

/** 指尖在原点的小手，跟学里各种手势共用 */
export const TouchHand = () => <g className="bk-touch-finger">
  <path d="M-5 22V4a5 5 0 0 1 10 0v10a4.6 4.6 0 0 1 9 1v2a4.5 4.5 0 0 1 9 1v2a4.5 4.5 0 0 1 9 1v7c0 8-5 12-7 16H2C0 40-4 38-7 34L-17 22c-3-5 2-10 7-6Z"
    fill="#fffdf8" stroke="#183e51" strokeWidth="2.8" />
  <path d="M5 13v7m9-5v6m9-4v6" stroke="#183e51" strokeWidth="2.4"/>
  <rect x="0" y="42" width="28" height="9" rx="3.5" fill="#ffbc42" stroke="#183e51" strokeWidth="2.8"/>
</g>;

export function TouchCue(props: Gesture & { ring?: boolean; clearText?: boolean }) {
  const { gesture, from: [x, y] } = props;
  const [end, bottom] = gesture === 'tap' ? [x, y] : props.to;
  const rise = gesture === 'tap' ? 0 : props.rise ?? 0;
  const dx = end - x, dy = bottom - y;
  const ref = useRef<SVGGElement>(null);
  const [unit, setUnit] = useState(1);
  const [mark, setMark] = useState<ReturnType<typeof cueOnText>>();
  const clear = props.clearText && !props.ring && !rise && (gesture !== 'drag' || dy !== 0);
  const upward = gesture === 'swipe' && dx === 0 && dy < 0 && !rise;
  useLayoutEffect(() => {
    const svg = ref.current!.ownerSVGElement!;
    const resize = () => {
      const matrix = svg.getScreenCTM();
      if (!matrix?.a) return;
      const size = Math.min(1, Math.max(.76, window.innerWidth / 760), Math.max(.7, window.innerHeight / 580));
      setUnit(size / Math.abs(matrix.a));
      // 只在起手和转屏时量印字。弧线和指定区域的指示必须紧贴教具。
      if (clear || upward) {
        const at = (left: number, top: number) => new DOMPoint(left, top).matrixTransform(matrix);
        const text = Array.from(svg.querySelectorAll('[data-instrument-art] text'), el => el.getBoundingClientRect());
        const start = at(x, y);
        const mark = clear ? cueOnText(start, gesture === 'tap' ? undefined : at(end, bottom), matrix.a, text) : undefined;
        setMark(mark ?? (upward ? cueAboveLabel(start, size, text) : undefined));
      } else setMark(undefined);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [clear, upward, gesture, x, y, end, bottom]);
  const cut = typeof mark === 'object' ? mark : undefined;
  const start = cut?.start ?? 0, finish = cut?.end ?? 1;
  const ax = x + start * dx, ay = y + start * dy, bx = x + finish * dx, by = y + finish * dy;
  const d = rise ? `M${x} ${y} Q${x + dx / 2} ${y - rise * 2} ${end} ${bottom}` : `M${ax} ${ay} L${bx} ${by}`;
  const angle = Math.atan2(dy + 4 * rise, dx) * 180 / Math.PI;
  // 折算成当前 SVG 坐标。短距离也要让孩子看得出起点和箭尖分开。
  const u = gesture === 'tap' ? unit : Math.min(unit, Math.hypot(bx - ax, by - ay) / 32);
  // 动景里孩子要先看清手指下面的数和运算符号。空心圈跟随卡片缩放，只改变提示，不改变命中区。
  if (gesture === 'tap' && (props.ring || mark === 'ring')) {
    return <g ref={ref} className="bk-touch-cue" data-gesture={gesture} aria-hidden="true" fill="none">
      <circle cx={x} cy={y} r="23" stroke="white" strokeWidth="8"/>
      <circle className="bk-touch-origin" cx={x} cy={y} r="23" stroke="#e45b0b" strokeWidth="4.5"/>
      <g transform={`translate(${x} ${y})`}>
        <circle className="bk-touch-pulse" r="25" stroke="#e45b0b" strokeWidth="3"/>
      </g>
    </g>;
  }
  // 数轴的相邻刻度在小屏上只隔三十多像素。掌心留在已经走过的一侧，空出下一跳和刻度数。
  const mirror = rise ? dx > 0 : dx < 0;
  const motion = { '--touch-dx': dx + 'px', '--touch-dy': dy + 'px', '--touch-rise': rise + 'px' } as CSSProperties;
  return <g ref={ref} className="bk-touch-cue" data-gesture={gesture} aria-hidden="true" style={motion}
    transform={typeof mark === 'number' ? `translate(0 ${mark})` : undefined}
    strokeLinecap="round" strokeLinejoin="round" fill="none">
    {gesture !== 'tap' && <>
      <path d={d} stroke="white" strokeWidth={9 * u} />
      <path className="bk-touch-route" d={d} stroke="#e45b0b" strokeWidth={4.6 * u} />
      <g transform={`translate(${bx} ${by}) rotate(${angle}) scale(${u})`}>
        <path d="M-14 -10 L0 0 -14 10" stroke="white" strokeWidth="10" />
        <path d="M-14 -10 L0 0 -14 10" stroke="#e45b0b" strokeWidth="5.2" />
      </g>
    </>}
    {cut?.ring ? <circle className="bk-touch-origin" cx={x} cy={y} r="23" stroke="#e45b0b" strokeWidth="4.5"/>
      : <circle className="bk-touch-origin" cx={ax} cy={ay} r={(cut ? 7 : 10) * u} fill="#e45b0b" stroke="white" strokeWidth={3 * u} />}
    {!cut && <g transform={`translate(${x} ${y})`}>
      <g transform={`scale(${u})`}>
        <circle className="bk-touch-pulse" r="13" stroke="#e45b0b" strokeWidth="2.5" />
      </g>
      <g className="bk-touch-motion">
        <g transform={`scale(${(mirror ? -1 : 1) * unit} ${unit}) rotate(${rise ? -58 : -16})`}>
          <TouchHand/>
        </g>
      </g>
    </g>}
  </g>;
}
