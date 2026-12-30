/** 探究课在试分物品时使用的图卡。讲解步骤和动画由本题随书程序绘制。 */
import type { DivisionTool } from '../../schema/book-explore-math.ts';
import { sea, ink, clay, sand, steps } from './book-explore-shapes.ts';

function Flower({ fill }: { fill: string }) {
  return <g>{steps(6).map(i => <ellipse key={i} cy="-11" rx="8.2" ry="10.5" fill={fill} stroke="#743f2f"
    strokeOpacity=".52" transform={'rotate(' + i * 60 + ')'}/>)}<circle r="7" fill="#fff8d3" stroke={clay}/></g>;
}

export function Piece({ item }: Pick<DivisionTool, 'item'>) {
  switch (item) {
    case 'cake': return <g><rect x="-19" y="-10" width="38" height="29" rx="4" fill="#f5ba70" stroke="#ab752f"/>
      <path d="M-18-8H18M-18 6H18" stroke="#fff9ea" strokeWidth="6"/>
      <circle r="7" cy="-15" fill="#e33856"/><path d="M0-20q2-5 7-5" stroke={sea} fill="none" strokeWidth="2"/></g>;
    case 'bread': return <g transform="rotate(-24)"><ellipse rx="23" ry="15" fill="#e8a14c" stroke="#ad6b25"/>
      <path d="M-13-10l4 10M-3-13L1-2M7-12L11-1" stroke="#ffedc9" strokeWidth="4" strokeLinecap="round"/></g>;
    case 'rose': return <Flower fill="#e84757"/>;
    case 'coin': return <g><circle r="20" stroke="#aa7023" strokeWidth="2" fill="#ffdb7a"/>
      <text y="9" fill="#8a5213" fontSize="24">1</text></g>;
    case 'chick': return <g><circle r="18" fill="#ffdd64" stroke="#bb742f"/>
      <path d="M-9-16Q-11-27-2-20Q6-27 7-17" fill="#ef5341"/>
      <circle cx="-7" cy="-3" r="2" fill={ink}/><circle cx="7" cy="-3" r="2" fill={ink}/>
      <path d="M-6 3H6L0 10Z" fill="#e76115"/></g>;
    case 'egg': return <path d="M0-21C-17-20-26 21 0 21S17-20 0-21" fill="#ffe3c1" stroke="#aa713b" strokeWidth="1.8"/>;
    case 'apple': case 'pear': case 'peach': return <g><path d="M0-10V-23Q13-24 14-17L0-17" stroke="#488b4a" fill="#73b65b" strokeWidth="2"/>
      <path d={item === 'pear' ? 'M-9-10Q0-23 9-10C9 1 30 19 0 20S-9 1-9-10' :
        'M0-12C28-24 20 23 0 18C-20 23-28-24 0-12'} stroke="#a66839" fill={item === 'apple' ? '#ed5960' : item === 'pear' ? '#c7df75' : '#ffadbb'}/></g>;
    case 'pencil': return <g transform="rotate(24)">
      <rect x="-5" y="-23" width="10" height="39" rx="2" fill="#efaa31" stroke="#924615" strokeWidth="1.3"/>
      <path d="M-5-16H5M-5-20H5" stroke="#d94753" strokeWidth="4"/>
      <path d="M-5 16H5L0 26Z" fill="#f9cd96" stroke="#924615"/><path d="M-2 22H2L0 26Z" fill={ink}/>
    </g>;
    case 'star': return <path d="M0-20L6-6 21-6 9 4 13 19 0 10-13 19-9 4-21-6-6-6Z" stroke="#b94b3a" strokeWidth="2" fill="#ff9d77"/>;
    case 'stick': return <rect x="-4" y="-23" width="8" height="46" rx="4" fill="#67c6a5" stroke={sea} strokeWidth="1.6"/>;
    case 'berry': return <g><path d="M0 21C-30-2-15-22 0-14C15-22 30-2 0 21Z" fill="#df545b"/>
      <path d="M-12-14L-4-15 0-23 4-15 12-14 0-7Z" fill="#428657"/><path d="M-8-5v2M7-5v2M0 3v2" stroke={sand} strokeWidth="3"/></g>;
    case 'book': return <g><rect x="-16" y="-20" width="32" height="40" rx="3" fill="#8ad7df" stroke={ink} strokeWidth="1.6"/>
      <path d="M-10-20V20M-5-9H10" stroke={ink} strokeWidth="1.4"/></g>;
    case 'sweet': return <g><path d="M0 0V24" stroke="#ae8062" strokeWidth="4"/><circle cy="-8" r="14" fill="#e0c948"/><circle cy="-8" r="8" fill="#f8f1bb"/></g>;
    case 'box': return <g><rect x="-15" y="-20" width="30" height="40" rx="4" fill="#c4deff" stroke={ink} strokeWidth="1.5"/><path d="M-14-11H14M-14 12H14" stroke="white" strokeWidth="5"/></g>;
    case 'triangle': return <path d="M0-19L21 17H-21Z" fill="#ffc28b" stroke={clay} strokeWidth="1.5"/>;
    case 'dot': return <circle r="17" fill="#63bbcd" stroke="#20768a" strokeWidth="1.8"/>;
  }
}
