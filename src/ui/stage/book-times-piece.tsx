/** 乘法实物教具。每件按 52 见方绘制，按排看和按列看都能逐个点数。 */
import type { TimesItem } from '../../schema/book-times-groups.ts';
import { Bear } from './book-sharing-picture.tsx';
import { SharingPiece } from './book-sharing-piece.tsx';

const colors = ['#458cc9', '#f37764', '#54ad8a', '#f6b73f', '#957aca'];
export function TimesPiece({ item, group, index }: { item: TimesItem; group: number; index: number }) {
  const color = colors[index % colors.length];
  switch (item) {
    case '乘客': return <>
      <path d="M-21 23Q-21 7 0 5Q21 7 21 23Z" fill={color}/>
      <circle cy="-6" r="16" fill="#ffd8ab" stroke="#995d38" strokeWidth="1.5"/>
      <path d="M-17-4Q-19-24 0-24Q19-24 17-4L6-14Q0-8-17-4" fill="#503834"/>
      <path d="M-6-6v2M6-6v2M-3 2q3 3 6 0" fill="none" stroke="#503834" strokeWidth="2.5" strokeLinecap="round"/>
    </>;
    case '小熊': return <Bear/>;
    case '空心圆': case '红点': case '紫点': return <circle r="17" strokeWidth="2" stroke={item === '红点' ? '#c53132' : '#763982'}
      fill={item === '空心圆' ? 'white' : item === '紫点' ? '#844896' : '#ff8f7b'}/>;
    case '书本': return <g stroke="#3d6573" strokeWidth="2"><rect x="-24" y="-8" width="48" height="18" rx="3" fill={color}/>
      <path d="M-21 5H19" stroke="#fff" strokeWidth="5"/></g>;
    case '盒子': return <g fill="#fb9b97" stroke="#a3485e" strokeWidth="2"><path d="M-16-19H13L21-11V22H-16Z"/>
      <path d="M-16-11H21M13-19V22"/><path d="M-11 2H7" stroke="#fff" strokeWidth="6"/></g>;
    case '蛋糕': return <g stroke="#a25a37" strokeWidth="1.7"><rect x="-20" y="-13" width="40" height="33" rx="4" fill="#f5c77c"/>
      <path d="M-20 6H20" stroke="white" strokeWidth="5"/><rect x="-20" y="-16" width="40" height="13" rx="4" fill={color}/>
      <circle cy="-17" r="7" fill="#ed5554"/></g>;
    case '西瓜': return <g><path d="M-24-8A24 24 0 0 0 24-8Z" fill="#43a663"/>
      <path d="M-20-8A20 20 0 0 0 20-8Z" fill="#fc6167"/><path d="M-8-3v4M0 1v4M8-3v4" stroke="#55332f" strokeWidth="3"/></g>;
    case '樱桃': case '苹果': return <g strokeWidth="2"><path d="M0 0Q-3-16 7-24" stroke="#665937" fill="none"/>
      <path d="M2-16Q-3-26-16-22Q-11-13 2-16" fill="#4e9e4e"/><circle cy="5" r={item === '樱桃' ? 15 : 19} fill="#ed4658" stroke="#a02836"/>
      <path d="M-10 2Q-10-2-5-4" fill="none" stroke="#ffc3c5" strokeWidth="3" strokeLinecap="round"/></g>;
    case '香蕉': return <path d="M8-22L14-22Q14-11 17-7Q21 18-21 16L-22 11Q8 8 8-22Z" fill="#ffdc48" stroke="#b78114" strokeWidth="2"/>;
    case '汤圆': return <g><circle r="20" fill="#fff9dd" stroke="#b99855" strokeWidth="2"/><circle cx="-6" cy="-7" r="6" fill="white"/></g>;
    case '灯': return <g stroke="#356376" strokeWidth="2"><path d="M-26-22H26M0-22V4"/><circle cy="14" r="8" fill="#ffe482"/>
      <path d="M-19 12L-7-3H7L19 12Z" fill="#56b5c5"/></g>;
    case '铅笔': return <g stroke="#535b62" strokeWidth="1.5"><rect x="-6" y="-11" width="12" height="33" fill={colors[group % 3]}/>
      <path d="M-6-11L0-24L6-11Z" fill="#f5d597"/><path d="M-6 17H6"/></g>;
    case '地砖': return <rect x="-24" y="-24" width="48" height="48" fill="#ffedc3" stroke="#d4884b" strokeWidth="2"/>;
    case '桌子': return <rect x="-23" y="-12" width="46" height="24" rx="9" fill="#93b7ed" stroke="#345e9a" strokeWidth="2"/>;
    case '电池': return <g><rect x="-6" y="-24" width="12" height="4" fill="#708393"/>
      <rect x="-12" y="-20" width="24" height="44" rx="4" fill="#465870"/><path d="M-12-11H12" stroke="#ffb344" strokeWidth="14"/>
      <path d="M-5-11H5M0-16V-6" stroke="#65332b" strokeWidth="2"/></g>;
    case '玩具车': return <g fill="#34475c"><path d="M-23 11V-6L-15-7L-8-17H9L16-6L23-4V11Z" fill={colors[group % 5]}/>
      <path d="M-10-7L-5-13H6L10-7Z" fill="white"/><circle cx="-12" cy="10" r="6"/><circle cx="12" cy="10" r="6"/></g>;
    case '糖葫芦': return <g><path d="M0-27V27" stroke="#915628" strokeWidth="4"/>
      <circle r="19" fill="#dc4646" stroke="#a12b2a" strokeWidth="2"/><circle cx="-6" cy="-6" r="5" fill="#ffc3ad"/></g>;
    case '蚂蚁': case '数卡': return null;
    default: return <SharingPiece item={item} index={index}/>;
  }
}
