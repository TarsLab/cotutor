/**
 * 分类课的纽扣、树叶和交通工具。跟学、答卷和交卷图都用这套图。
 * 图心是原点，宽高各 50。交卷按 path、rect 各自的填色描边转绘，不靠父级继承。
 */
import type { SortButton, SortingMaterial } from '../../schema/book-sorting-source.ts';

const edge = '#25465c';
export function ButtonPiece({ button }: { button: SortButton }) {
  const square = button.shape === '方', blue = button.color === '蓝';
  const rim = blue ? '#2d5c97' : '#a33031';
  return <>
    <rect x="-23" y="-23" width="46" height="46" rx={square ? 6 : 23}
      fill={blue ? '#6ba7e6' : '#ef4740'} stroke={rim} strokeWidth="2.2"/>
    <rect x="-19" y="-19" width="38" height="38" rx={square ? 4 : 19} fill="none"
      stroke={blue ? '#a4d6fb' : '#ff9b8a'} strokeWidth="2"/>
    {(button.holes === 4 ? [-8, 8] : [0]).map(y => [-8, 8].map(x => <rect key={y * 20 + x}
      x={x - 5.4} y={y - 5.4} width="10.8" height="10.8" rx="5.4" fill="#fff" stroke={rim} strokeWidth="1.3"/>))}
  </>;
}

export function LeafPiece({ name }: { name: SortingMaterial['leaves']['names'][number] }) {
  const green = '#39804a', vein = '#ade274';
  switch (name) {
    case '宽叶': return <g transform="rotate(25)">
      <path d="M0 21C-30 11 -12 -17 0 -24C11 -15 28 10 0 21Z" fill="#64aa40" stroke={green} strokeWidth="1.6"/>
      <path d="M0 24V-16M0-1L-7-9M0 8L-11-2M0-1L7-9M0 8L11-2" fill="none" stroke={green} strokeWidth="1.8"/>
    </g>;
    case '掌形叶': return <>
      <path d="M0-24L6-8L22-15L14-1L24 8L8 7L11 19L0 11L-11 19L-8 7L-24 8L-14-1L-22-15L-6-8Z"
        fill="#ca2737" stroke="#9a1227" strokeWidth="1.5"/>
      <path d="M0 24V-14M-12-7L0 4L12-7" fill="none" stroke="#f57656" strokeWidth="1.5"/>
    </>;
    case '扇形叶': return <g transform="rotate(-26)">
      <path d="M0 13Q-18 0-23-11Q-9-23-2-20L0-14L2-20Q12-23 23-11Q20 2 0 13Z" fill="#c0d936" stroke="#8eb325" strokeWidth="1.6"/>
      <path d="M0 24V-13M-14-12L0 12L14-12" fill="none" stroke="#8eb325" strokeWidth="1.8"/>
    </g>;
    default: return <g transform="rotate(47)">
      <path d="M0-25Q12 0 0 25Q-12 0 0-25Z" fill="#538628" stroke="#386d28" strokeWidth="1.3"/>
      <path d="M0-15V19" stroke={vein} strokeWidth="1.4"/>
    </g>;
  }
}

const glass = '#caeff7', body = '#f5b655';
export function VehiclePiece({ name }: { name: SortingMaterial['vehicles']['items'][number]['name'] }) {
  if (name === '直升机') return <>
    <path d="M0-9V-17M-22-17H20M-24-8V3M-15 14H11L15 11M-8 8V14M5 8V14" fill="none" stroke={edge} strokeWidth="2.6"/>
    <path d="M-22-5L-11-2Q-8-12 5-10Q18-9 20 4Q13 11-4 8Q-9 7-12 2H-22Z" fill="#ee765f" stroke={edge} strokeWidth="1.8"/>
    <path d="M3-8Q14-8 17 2H3Z" fill={glass} stroke={edge} strokeWidth="1.4"/>
  </>;
  if (name === '帆船') return <>
    <path d="M0-23V11M-22 20Q-17 15-12 20T-2 20T8 20T18 20" fill="none" stroke={edge} strokeWidth="2.1"/>
    <path d="M-21 7L-3-20V7Z" fill="#eb8061" stroke={edge} strokeWidth="1.5"/>
    <path d="M3-14L17 5H3Z" fill={glass} stroke={edge} strokeWidth="1.5"/>
    <path d="M-23 10H23L16 17H-16Z" fill={body} stroke={edge} strokeWidth="1.8"/>
  </>;
  if (name === '飞机') return <>
    <path d="M-23-13L-18-13L-11-4H-2L-9-19H-2L11-4Q24-3 24 1Q23 5 10 5L-2 20H-9L-2 5H-15L-23 1Z"
      fill={glass} stroke={edge} strokeWidth="1.8"/>
    <path d="M-12 0H12" stroke="#518bb5" strokeWidth="2"/>
  </>;
  if (name === '轮船') return <>
    <path d="M-14 7V-6H-9V-15H-2V-6H10V-2H17V7Z" fill="#ffe2a4" stroke={edge} strokeWidth="2"/>
    <path d="M-22 5H23L13 15H-19Z" fill="#63a9d9" stroke={edge} strokeWidth="2"/>
    <path d="M-11 0H10M-22 19H21" stroke={edge} strokeWidth="2.5" strokeDasharray="5 2"/>
  </>;
  const truck = name === '货车', car = name === '小汽车';
  return <>
    <path d={truck ? 'M-23 10V-13H5V-8H15L23 1V10Z'
      : car ? 'M-23 10V-2L-13-5L-7-13H6L14-5L23-2V10Z' : 'M-22 10V-11Q-22-16-17-16H13Q19-16 19-10L23 2V10Z'}
      fill={name === '面包车' ? '#8bcfbd' : car ? '#e87e65' : body} stroke={edge} strokeWidth="1.9"/>
    {truck ? <path d="M6-7V9M9-5H14L18 0H9Z" fill={glass} stroke={edge} strokeWidth="1.5"/> :
      <path d={car ? 'M-10-3L-6-10H6L11-3ZM0-10V-3' : 'M-19-12H15L18-2H-19ZM-8-12V-2M5-12V-2'}
        fill={glass} stroke={edge} strokeWidth="1.5"/>}
    {!car && !truck && <path d="M-22 3H21" fill="none" stroke="#fff5d8" strokeWidth="2.1"/>}
    {[-13, 13].map(x => <rect key={x} x={x - 5.5} y="5" width="11" height="11" rx="5.5" fill={edge} stroke="#fff" strokeWidth="1"/>)}
  </>;
}
