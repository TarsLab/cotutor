/**
 * 校园略图按大门、操场、教学楼这条轴线排布。作答时留空的地名不画，
 * 人物绕自身转动，朝前的箭头、左右臂跟着本人一起转，校园图始终不动。
 */
import { campusMap } from '../../schema/book-campus-material.ts';
import { campusAt } from '../../schema/book-campus-points.ts';

const ink = '#284765', teal = '#0c7c70', ochre = '#c76b24';
const roofs = ['#e39c39', '#d67557', '#8f7ac4', '#4195bb', '#ea6947', '#abc13c', '#9286c9', '#6dabb7', '#df8346'];
function Building({ id }: { id: number }) {
  if (id === 3) return <g stroke={ink} strokeWidth="2">
    <path d="M-32 21V0A32 24 0 0 1 32 0V21Z" fill="#e6f5ff"/>
    <path d="M-33-2A33 24 0 0 1 33-2Z" fill={roofs[id]}/>
    <path d="M-18-2Q0-43 18-2M-31 8H31M-21-2V20M21-2V20" fill="none"/>
    <rect x="-9" y="7" width="18" height="14" fill="#549bbd"/>
  </g>;
  if (id === 7) return <g stroke={ink} strokeWidth="2.3">
    {[-30, 19].map(x => <rect key={x} x={x} y="-16" width="11" height="40" rx="2" fill="#f3b490"/>)}
    <path d="M-34-24H34V-15H-34ZM-19-3H19V4H-19Z" fill={roofs[id]}/>
    <path d="M-12 0V24M-4 0V24M4 0V24M12 0V24" strokeWidth="3"/>
  </g>;
  if (id === 8) return <g stroke={ink} strokeWidth="2.5" fill="none">
    <path d="M-36-8L-27-23H27L36-8Z" fill={roofs[id]}/>
    <path d="M-31-8V24M31-8V24M-14 10H14L6-3H-11L-14 10M14 10L11-5H16"/>
    <circle cx="-15" cy="11" r="10"/><circle cx="15" cy="11" r="10"/>
  </g>;
  return <g stroke={ink} strokeWidth="2">
    <rect x="-29" y="-14" width="58" height="38" rx="2" fill="#fff5d8"/>
    <path d="M-34-14L-28-24H28L34-14Z" fill={roofs[id]}/>
    {[-22, -7, 8].map(x => <rect key={x} x={x} y="-8" width="12" height="10" fill="#a5dcee"/>)}
    {id === 5 ? <path d="M0 11L-15 7V17L0 21L15 17V7ZM0 11V21" fill="#d8ec73"/> :
      <path d="M-9 24V9H9V24ZM-25 9H-17V16H-25ZM17 9H25V16H17Z" fill="#7cb4d2"/>}
  </g>;
}

export function CampusMap({ hidden = [], focus = [] }: { hidden?: number[]; focus?: number[] }) {
  return <>
    <rect x="4" y="3" width="792" height="334" rx="20" fill="#e5f3e7"/>
    <path d="M146 52H654V288H146ZM146 170H654M400 52V288" stroke="#fff8df" strokeWidth="36" fill="none"/>
    {campusMap.map((name, i) => {
      const [x, y] = campusAt(i), empty = hidden.includes(i), active = focus.includes(i);
      return <g key={name} transform={'translate(' + x + ' ' + y + ')'}>
        <rect x="-105" y="-39" width="210" height="78" rx={i === 4 ? 39 : 13} fill={active ? '#fff2cd' : i === 4 ? '#a6e0c2' : '#fafdfb'}
          stroke={active ? ochre : '#87b19d'} strokeWidth={active ? 4 : 2}/>
        {i === 4 && <rect x="-98" y="-32" width="196" height="64" rx="32" stroke="#ee8366" strokeWidth="7" fill="none"/>}
        {!empty && <>
          {i !== 4 && <g transform="translate(-60 0)"><Building id={i}/></g>}
          <text x={i === 4 ? 0 : 36} y="11" fontSize={name.length === 4 ? 29 : 33} fill={active ? '#924711' : ink}>{name}</text>
        </>}
      </g>;
    })}
    <g transform="translate(23 45)" fill="#aa363e">
      <text y="-9" fontSize="24">北</text><path d="M0 0L-11 27L0 21L11 27Z"/>
    </g>
  </>;
}

// 头顶视图，以四分之一圈为 1。画面左臂跟着身体转到上方时，人已经面向东。
export function Observer({ angle, hand }: { angle: number; hand?: number }) {
  return <g transform={'rotate(' + angle * 90 + ')'}>
    <path d="M0-75L-16-47L0-53L16-47Z" fill={teal} stroke="white" strokeWidth="2"/>
    {[-1, 1].map((side, i) => <g key={side} transform={'scale(' + side + ' 1)'}>
      <path d="M20 0H60" stroke="#fff" strokeWidth="26" strokeLinecap="round"/>
      <path d="M20 0H60" stroke={hand === i ? '#ef9e2f' : '#3595c5'} strokeWidth="21" strokeLinecap="round"/>
      <circle cx="64" r="10" fill="#ffdbad" stroke={hand === i ? '#b85a19' : ink} strokeWidth="2.5"/>
    </g>)}
    <rect x="-33" y="-14" width="66" height="37" rx="16" fill="#297db8" stroke={ink} strokeWidth="2"/>
    <circle cy="-6" r="26" fill="#ffdbad" stroke="#613e32" strokeWidth="2"/>
    <path d="M-26-7Q-30 22 0 24Q31 22 26-7Q17-2 12-16Q0-5-26-7" fill="#483631"/>
    <path d="M-9-20V-18M9-20V-18M0-28V-30" stroke="#4e372d" strokeLinecap="round" strokeWidth="3.5"/>
  </g>;
}
