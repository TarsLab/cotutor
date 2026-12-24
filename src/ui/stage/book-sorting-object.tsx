/**
 * 分类教具中的单件物品。角度、颜色、孔数与分类用的数据都来自同一个原图编号。
 * 看卡片要能分清外框和水果，看标志要能分清外形和图案。
 */
import { animals, bagItems, balloons, buttons, cards, clothes, differences, leafNames, leaves, people, shapes, signs, vegetables, withWater } from '../../schema/book-sorting-material.ts';
import type { SortItem } from '../../schema/book-sorting-scenes.ts';
import { ButtonPiece, LeafPiece, VehiclePiece } from './book-sorting-piece.tsx';
import { SharingPiece } from './book-sharing-piece.tsx';
import { TimesPiece } from './book-times-piece.tsx';

const ink = '#243c59', blue = '#3e66bc', red = '#ef5545', gold = '#ffd354', green = '#508c49';
const tone = { 红: red, 黄: gold, 蓝: '#62bae5' };
function Balloon({ id }: { id: number }) {
  const { color, shape } = balloons[id];
  return <g fill={tone[color]} stroke={ink} strokeWidth="1.4">
    <path d="M0 10L-3 17H3ZM0 17Q-4 22 0 25" fill="none"/>
    {shape === '椭圆形' ? <ellipse cy="-5" rx="15" ry="18"/> : shape === '心形'
      ? <path d="M0 14C-43-10-10-34 0-14C13-34 39-11 0 14Z"/>
      : <><path d="M-9-15Q0-33 9-15Q28-11 15 1Q19 18 0 12Q-17 19-15 1Q-29-11-9-15Z"/><circle cy="-4" r="8"/></>}
    <path d="M-10-8L-8-11" stroke="#fffcdf" strokeLinecap="round" strokeWidth="3"/>
  </g>;
}

function Vegetable({ id }: { id: number }) {
  const type = vegetables[id];
  if (type === '胡萝卜' || type === '黄瓜') return <g transform={id === 12 ? 'rotate(50)' : undefined}>
    <SharingPiece item={type} index={id}/>
  </g>;
  if (type === '洋葱') return <g transform={'rotate(' + (id === 6 ? 0 : 90) + ')'}>
    <path d="M-3-22C-4-12-20-11-20 5C-20 28 20 28 20 5C20-10 5-12 3-22Z" fill="#99476c" stroke="#672245" strokeWidth="2"/>
    <path d="M-3-13Q-18 6-5 17" fill="none" stroke="#e795b7" strokeWidth="3"/>
  </g>;
  if (type === '番茄') return <>
    <ellipse cy="3" rx="21" ry="18" fill={red} stroke="#bb3524" strokeWidth="2"/>
    <path d="M0-10L-13-16L-3-15V-22L3-16L13-18L6-12L9-8Z" fill={green}/>
    <circle cx="-9" cy="-4" r="3.5" fill="#ffc7ab"/>
  </>;
  return <g strokeWidth="2" transform={'rotate(' + (id % 2 ? -18 : 27) + ')'}>
    <path d="M-4-12Q-4-21 6-22" stroke={green} strokeWidth="5" fill="none"/>
    <path d="M0-13C-26-25-22 5-15 18Q-8 24 0 19Q9 24 16 16C24-1 22-24 0-13Z"
      stroke={id === 7 || id === 11 ? '#bb3524' : '#276334'} fill={id === 7 || id === 11 ? red : '#46984a'}/>
    <path d="M-8-7Q-10 3-6 13M6-7Q10 3 6 13" fill="none" stroke="#fff" opacity=".5"/>
  </g>;
}

function Card({ id }: { id: number }) {
  const { shape, fruit } = cards[id];
  return <>
    <g transform={'rotate(' + (id === 2 ? 26 : id === 13 ? -14 : 0) + ')'} fill="white" stroke={ink} strokeWidth="2">
      {shape === '正方形' ? <rect x="-19" y="-19" width="38" height="38"/> : shape === '圆形' ? <circle r="23"/> : <path d="M0-25L24 20H-24Z"/>}
    </g>
    <g transform={'translate(0 ' + (shape === '三角形' ? 6 : 0) + ') scale(.54)'}>
      {fruit === '桃' ? <SharingPiece item="桃" index={id}/> : fruit === '苹果' ? <TimesPiece item="苹果" group={0} index={id}/>
        : <><path d="M0-12L-5-22" stroke={green} strokeWidth="4"/><path d="M-7-10C-9-2-20 2-17 13C-12 24 12 24 17 13C21 1 10-4 6-10Q0-20-7-10Z" fill={gold} stroke="#9b651a" strokeWidth="2"/></>}
    </g>
  </>;
}

function Sign({ id }: { id: number }) {
  const { shape, color } = signs[id];
  if (shape === '三角形') return <>
    <path d="M0-22L24 20H-24Z" fill={gold} stroke="#332f29" strokeWidth="3" strokeLinejoin="round"/>
    {id === 3 ? <><rect x="-6" y="-8" width="12" height="25" rx="5" fill={ink}/>
      {[red, gold, '#32cf91'].map((fill, i) => <circle key={fill} cy={-3 + i * 7.5} r="3" fill={fill}/>)}</> :
      <g fill={ink} stroke={ink} strokeWidth="2.5"><circle cy="-5" r="3"/><path d="M0 0L-4 7L-1 12L-8 16M-3 7L7 15M-9 6L-2 0L6 6" fill="none"/></g>}
  </>;
  const forbid = color === '红圈';
  return <>
    {shape === '圆形' ? <circle r="21" fill={forbid ? 'white' : blue} stroke={forbid ? red : blue} strokeWidth="4"/>
      : <rect x="-24" y="-17" width="48" height="34" rx="3" fill={blue}/>}
    {id === 1 || id === 5 ? <g transform="scale(.61)"><VehiclePiece index={id === 1 ? 1 : 0}/></g>
      : <path transform={id === 2 ? 'scale(-1 1)' : undefined}
        d={id === 8 ? 'M0 13V-13M-8-4L0-13L8-4' : id === 0 || id === 2 ? 'M12 11V2Q12-6 4-6H-12M-6-12L-12-6L-6 0'
          : 'M9 10V-4A9 8 0 0 0-9-4V10M-15 4L-9 10L-3 4'}
        stroke={forbid ? ink : 'white'} strokeWidth="4.5" fill="none" strokeLinejoin="round"/>}
    {forbid && <path d="M-15-15L15 15" stroke={red} strokeWidth="4"/>}
  </>;
}

function Figure({ id }: { id: number }) {
  const name = shapes[id];
  if (name === '正方体') return <SharingPiece item="方块" index={id}/>;
  if (name === '长方体') return <g transform={id === 18 || id === 21 ? 'rotate(-90)' : undefined} stroke="#654277" strokeWidth="1.5">
    <path d="M-22-5L-9-14H23L10-5Z" fill="#f9e9fb"/><path d="M10-5L23-14V5L10 14Z" fill="#aa82bd"/>
    <rect x="-22" y="-5" width="32" height="19" fill="#dbbeea"/>
  </g>;
  if (name === '圆柱') return <g stroke="#654277" strokeWidth="1.6">
    <path d="M-13-15V16A13 6 0 0 0 13 16V-15" fill="#f7cfac"/><ellipse cy="-15" rx="13" ry="6" fill="#fff3de"/>
  </g>;
  return <g fill="white" stroke="#705298" strokeWidth="2.4" transform={'rotate(' + (id === 8 ? 45 : id % 3 * 12) + ')'}>
    {name === '三角形' ? <path d="M-19 17L16-19V17Z"/> : name === '圆' ? <circle r="17"/>
      : name === '长方形' ? <rect x="-19" y="-9" width="38" height="18"/> : <rect x="-15" y="-15" width="30" height="30"/>}
  </g>;
}

function Animal({ id }: { id: number }) {
  if (animals[id] === '蝴蝶') return <g fill="#e8954a" stroke="#664439" strokeWidth="2">
    <path d="M0 5Q-27 0-21-19Q-4-18 0 5Q21-32 22-9Q24 3 0 5Q23-1 13 16Q5 20 0 5Q-8 23-15 13Q-18 3 0 5Z"/>
    <path d="M-5-13L0-7V17M0-7L5-13" fill="none"/>
  </g>;
  if (animals[id] === '海龟') return <g fill="#6fb99b" stroke="#306350" strokeWidth="2">
    <path d="M-6 0Q-24-7-13-16L5-6Q23-21 14-5V8Q18 20 3 12Q-20 21-14 10Z"/>
    <circle cx="17" cy="-3" r="6"/><ellipse rx="16" ry="12" fill="#91ae45"/>
  </g>;
  if ([0, 4, 8].includes(id)) return <g fill={id === 8 ? '#ffad43' : '#739fbc'} stroke={ink} strokeWidth="1.6">
    <path d="M8 0L23 11V-13ZM-8 0L4-17L8 0"/><ellipse cx="-5" rx="18" ry="10"/><circle cx="-13" cy="-2" r="2" fill={ink}/>
  </g>;
  const body = ['#ae855b', '#ac835b', '#b6c7de', '', '', '#344256', '#75857d'][id];
  return <g stroke={ink} strokeWidth="1.6" fill={body}>
    <path d="M-16 10L-22 18L-4 15M-17 6Q-20-2-2-8Q4-24 15-14Q20-9 14-3Q12 22-17 11Z"/>
    <path d="M17-10L24-6L16-4Z" fill={gold}/><circle cx="10" cy="-10" r="2" fill={ink}/>
    <path d="M2 4Q-17 5-23-18Q0-16 2 4Z" fill={id === 5 ? '#fff' : body}/>
  </g>;
}

function Person({ id, classmate }: { id: number; classmate: boolean }) {
  const { adult, male, ball } = people[id];
  return <g transform={classmate || !adult ? 'translate(0 6) scale(.72)' : undefined}>
    {!male && <path d="M-19-6Q-15-24 1-24Q22-20 19 14H-19Z" fill="#503834"/>}
    <TimesPiece item="乘客" index={id} group={0}/>
    {!classmate && <text y="21" fontSize="16" fill="#fff" stroke="#214659" strokeWidth="2" paintOrder="stroke">{male ? '男' : '女'}</text>}
    {ball && <g transform="translate(15 12)"><circle r="11" fill="white" stroke={ink}/><path d="M0-6L6-1L3 5H-4L-6-1Z" fill={ink}/></g>}
    {classmate && withWater[id] && (id === 3 ? [12, 24] : [19]).map(x => <g key={x}>
      <rect x={x - 5} y="5" width="11" height="20" rx="3" fill="#7ae2ef" stroke={ink}/><path d={'M' + (x - 4) + ' 4h9'} stroke={blue} strokeWidth="5"/>
    </g>)}
  </g>;
}

export function SortObject({ item, id }: { item: SortItem; id: number }) {
  switch (item) {
    case 'balloons': return <Balloon id={id}/>;
    case 'leaves': return <g transform={'rotate(' + [43, 5, -10, -12, 22, 28, -27, 90, 4, -47, 120, -62, 30, -30, 45, -97][id] + ')'}>
      <LeafPiece index={leafNames.indexOf(leaves[id])}/>
    </g>;
    case 'vegetables': return <Vegetable id={id}/>;
    case 'cards': return <Card id={id}/>;
    case 'signs': return <Sign id={id}/>;
    case 'shapes': return <Figure id={id}/>;
    case 'buttons': return <ButtonPiece button={buttons[id]}/>;
    case 'vehicles': return <VehiclePiece index={id}/>;
    case 'people': case 'classmates': return <Person id={id} classmate={item === 'classmates'}/>;
    case 'animals': return <Animal id={id}/>;
    case 'clothes': return <g stroke={ink} strokeWidth="1.5" fill={['white', '#f7e6af', '#72c591', '#71c3ed', '#75aad3', 'white', '#384254', '#efaa88', '#97d2e1'][id]}>
      {clothes[id] === '上衣' ? <path d="M-7-16L-15-14L-23 0L-16 4L-13-2V20H13V-2L16 4L23 0L15-14L7-16Q0-5-7-16Z"/> :
        <path transform={clothes[id] === '短裤' ? 'scale(1 .65)' : undefined} d="M-14-18H14L17 22H3L0-2L-3 22H-17Z"/>}
    </g>;
    case 'life': return id === 1 || id === 4 ? <g transform="rotate(25)">
      <rect x="-19" y="-12" width="38" height="24" rx="5" fill="#f49d92" stroke={ink} strokeWidth="2"/>
      <rect x="-4" y="-12" width="18" height="24" fill="#eee8db" stroke={ink}/>
    </g> : <TimesPiece item="铅笔" group={id === 2 ? 1 : 0} index={0}/>;
    case 'bag': return bagItems[id] === '本子' ? <g stroke={ink} strokeWidth="1.6">
      <rect x="-15" y="-20" width="30" height="40" rx="3" fill="#ffe6a9"/><path d="M-10-12H10M-10-5H10M-10 2H10"/>
    </g> : <TimesPiece item={bagItems[id] === '笔' ? '铅笔' : '书本'} group={id} index={id}/>;
    case 'dots': return <circle r="20" fill={id ? '#fbd3b9' : 'white'} stroke={ink} strokeWidth="1.6"/>;
    case 'differences': return <>
      <rect x="-55" y="-21" width="110" height="42" rx="8" stroke="#9b703b" strokeWidth="2" fill="#fff8e8"/>
      <text fontSize="29" y="10" fill={ink}>{differences[id].join('−')}</text>
    </>;
  }
}
