/**
 * 量长教具中的实物按外接框排放。文具的两端、旗杆底和指尖是量尺基准，
 * 比较同种物件时可以沿一条边排放或旋转，颜色不参与判断。
 */
import { ink, red, teal, type Article, type Item } from '../../schema/book-distance-board.ts';

const skin = '#ffd2a1', gold = '#efb348', leaf = '#73b961', blue = '#459bc6';
type ObjectItem = Extract<Item, { type: 'piece' }>;

function drawing(name: Article, color?: string) {
  switch (name) {
    case '纸条': return <path d="M0 0H94L100 35V100H0ZM94 0V35H100" fill={color ?? '#f5dd78'}/>;
    case '橡皮': return <><rect width="100" height="100" rx="3" fill="#fffaf3"/>
      <path d="M25 0H97V100H25Z" fill="#9bdfc1"/><path d="M56 27H68M62 24V75M45 50H78" stroke={teal} strokeWidth="3"/></>;
    case '铅笔': return <><path d="M0 0H84L100 50L84 100H0Z" fill="#ffdfaf"/>
      <path d="M0 0H84L86 21L83 43L86 72L84 100H0Z" fill={color ?? '#e67b36'}/>
      <path d="M0 32H84V55H0Z" fill="white" stroke="none" opacity=".55"/><path d="M95 35L100 50L95 65Z" fill={ink}/></>;
    case '蜡笔': return <><path d="M0 28L17 0H92L100 23V76L92 100H17L0 72Z" fill="#b2a1df"/>
      <path d="M17 0H82V100H17Z" fill="#8888d2"/><path d="M34 50H69" stroke="white" strokeWidth="11"/></>;
    case '回形针': return <path d="M89 96H12C-1 96-1 5 12 5H90C102 5 102 80 90 80H30C19 80 19 24 30 24H80"
      stroke="#886d5d" strokeWidth="3.4" fill="none"/>;
    case '火柴': return <><rect x="9" y="23" width="91" height="54" fill="#ffdfb0"/><ellipse cx="6" cy="50" rx="6" ry="50" fill="#b43130"/></>;
    case '食指': return <><path d="M0 0V72C0 107 100 107 100 72V0" fill={skin}/>
      <rect x="18" y="45" width="64" height="38" rx="14" fill="#ffe6cc" stroke="#d79065"/></>;
    case '便利贴': return <path d="M0 0H100V100H0Z" fill="#f7e987"/>;
    case '脚印': return <g fill="#f2c67d"><path d="M0 52Q5 28 26 47Q41 62 50 32Q61-3 80 15C102 50 75 94 52 93Q-1 84 0 52Z"/>
      {[0,1,2,3,4].map(i => <circle key={i} r={7-i*.72} cx={93-i*i*1.6} cy={19+i*18}/>)}</g>;
    case '木棍': return <><path d="M0 55L100 60V91L68 82L40 93L0 86Z" fill="#9d6333"/>
      <path d="M57 59Q47 5 42 3Q58 4 57 59" fill={leaf}/></>;
    case '课桌': return <><path d="M8 17H92V100H84V43H16V100H8Z" fill="#ce9052"/>
      <path d="M0 0H100V17H0Z" fill="#ffce80"/></>;
    case '黑板': return <><rect width="100" height="100" fill="#34665e"/><path d="M0 93H100V100H0Z" fill={gold}/></>;
    case '课本': return <><rect width="100" height="100" rx="3" fill="#90d0db"/>
      <path d="M12 0V100" stroke={teal} strokeWidth="4"/><path d="M30 21H82M30 33H66" stroke="white" strokeWidth="6"/></>;
    case '书厚': return <><path d="M0 0H100V100H0Z" fill="white"/><path d="M100 8H2V92H100" stroke={blue} strokeWidth="12" fill="none"/></>;
    case '鞋': return <><path d="M0 95V14Q17 34 33 0Q50 59 84 54Q100 54 100 95Z" fill={blue}/>
      <path d="M0 90H100M45 13L39 30M55 23L48 42" stroke="white" strokeWidth="5"/></>;
    case '门': return <><rect width="100" height="100" fill="#e8b87b"/><rect x="19" y="13" width="62" height="31" fill="#ecfafa"/>
      <circle cx="87" cy="61" r="4" fill={ink}/></>;
    case '小朋友': case '平伸双臂': {
      const arms = name === '平伸双臂', w = arms ? 11 : 24;
      return <>
        <path d={arms ? 'M2 38H98' : 'M28 36L9 65M72 36L91 65'} stroke={skin} strokeWidth="6"/>
        <path d={arms ? 'M42 62V98M58 62V98' : 'M34 63V98M66 63V98'} stroke={ink} strokeWidth={arms ? 8 : 17}/>
        <rect x={50 - w} y="32" width={w * 2} height="36" rx="6" fill={teal}/>
        <ellipse cx="50" cy="15" rx={w} ry="15" fill={skin}/>
        <path d={'M' + (50-w) + ' 15 Q' + (50-w) + ' 0 50 0 Q' + (50+w) + ' 0 ' + (50+w) + ' 15L54 8L47 14L45 10Z'} fill="#553e33"/>
        {[-1,1].map(i => <circle key={i} fill={ink} cx={50 + w * .38 * i} cy="18" r="1.2"/>)}
      </>;
    }
    case '一拃': return <path d="M27 100L20 57L0 13Q0 8 6 10L29 42L64 4Q72 0 69 9L53 35L93 1Q100-1 100 6L59 45L91 24Q98 24 94 31L66 56L88 46Q95 46 91 54L63 82L65 100Z" fill={skin}/>;
    case '旗杆': case '小旗': return <><path d="M0 100V0" stroke={ink} strokeWidth="4"/>
      <path d={name === '小旗' ? 'M0 0L100 23H0Z' : 'M0 0Q25 5 48 2T100 4V24Q80 20 56 22T0 20Z'} fill="#e63c4c"/></>;
    case '绳子': return <><path d="M0 50H100" stroke="#d1793a" strokeWidth="36"/>
      <path d="M0 39H100" stroke="#ffdd84" strokeWidth="8" strokeDasharray="2 1"/></>;
    case '猫': return <><path d="M39 94Q0 80 10 37" stroke="#de954b" strokeWidth="14" fill="none"/>
      <path d="M28 99Q13 56 42 42Q27 33 36 0L49 10H68L85 0Q94 32 79 43Q99 55 93 99Z" fill="#ffd188"/>
      <path d="M47 26h3m18 0h3M55 35h7" stroke={ink} strokeWidth="4"/></>;
    case '长椅': return <><path d="M10 28V100M90 28V100" stroke={ink} strokeWidth="6"/>
      <path d="M3 0H97V18H3ZM3 24H97V42H3ZM0 57H100V73H0Z" fill="#c88047"/></>;
    case '篮球场': case '操场': return <><rect width="100" height="100" rx="5" fill={leaf}/>
      <rect x="4" y="8" width="92" height="84" rx={name === '操场' ? 40 : 1} fill="none" stroke={name === '操场' ? '#c55445' : 'white'} strokeWidth={name === '操场' ? 7 : 2}/>
      <ellipse cx="50" cy="50" rx="12" ry="22" fill="none" stroke="white"/><path d="M50 8V92" stroke="white"/></>;
    case '爪印': return <path d="M50 0V100M0 21L50 62L100 21" fill="none" stroke={ink} strokeWidth="7"/>;
    case '水瓶': return <><path d="M0 100V30L32 12V6H68V12L100 30V100Z" fill="#c9f2fc"/>
      <path d="M26 0H74V10H26ZM0 39H100V66H0Z" fill={blue}/></>;
    case '大象': return <><path d="M0 100V38Q1 0 49 10Q68-9 89 7Q100 13 99 89H91L85 55L68 62V100H53L49 69H23L16 100Z" fill="#9bbac9"/>
      <ellipse cx="59" cy="33" rx="17" ry="27" fill="#7e9bac"/><circle cx="83" cy="28" r="2" fill={ink}/></>;
    case '灯管': return <><rect width="100" height="100" rx="4" fill="#f9eeb7"/><path d="M5 0V100M95 0V100" stroke={ink} strokeWidth="5"/></>;
    case '教室': return <><rect width="100" height="100" fill="#fff0cf"/><rect x="13" y="10" width="74" height="38" fill="#457366"/>
      {[5,37,69].map(x => <path key={x} d={'M'+x+' 92V65h26v27m0-18h-26'} fill="none" stroke={red} strokeWidth="4"/>)}</>;
    case '大树': return <><path d="M50 100V49" stroke="#a36837" strokeWidth="8"/>
      <path d="M50 0C76 0 82 29 77 33C120 45 92 78 51 66C8 81-15 47 23 31C22 12 29 0 50 0Z" fill={leaf}/></>;
    case '筷子': return <path d="M0 14L100 0V100L0 86Z" fill="#bc7845"/>;
    case '软尺': return <path d="M8 22C85-21 125 27 47 43S6 118 92 73" stroke="#d67396" strokeWidth="15" fill="none"/>;
    case '卷尺': return <><path d="M0 83H68" stroke={gold} strokeWidth="17"/><rect x="47" y="4" width="53" height="87" rx="17" fill="#ea872f"/>
      <circle cx="73" cy="40" r="16" fill={ink}/></>;
    case '皮尺': return <><circle cx="46" cy="48" r="44" fill={leaf}/><circle cx="46" cy="48" r="15" fill="#eeeecc"/>
      <path d="M43 90H100" stroke={gold} strokeWidth="12"/></>;
    case '测量轮': return <><path d="M30 72L80 4H100" fill="none" stroke={ink} strokeWidth="7"/>
      <circle cx="30" cy="70" r="27" fill="#fff0cc" stroke={red} strokeWidth="5"/><path d="M30 44V96M4 70H56" stroke={red} strokeWidth="5"/></>;
    case '小船': return <path d="M0 0H100L90 94H10Z" fill="#7dceed"/>;
    case '乌龟': return <><path d="M14 87L79 33M70 89L18 29" stroke="#578646" strokeWidth="15"/>
      <ellipse cx="43" cy="50" rx="37" ry="35" fill={leaf}/><circle cx="87" cy="27" r="12" fill={leaf}/></>;
    case '小鱼': return <path d="M0 73Q23 16 73 27L100 0L96 63L76 49Q47 100 0 73Z" fill="#74bac6"/>;
    case '蚂蚁': return <g fill={ink}>{[20,52,83].map(cx => <ellipse key={cx} cx={cx} cy="48" rx="16" ry="20"/>)}
      <path d="M34 98L48 51L23 7M72 94L55 48L69 6" stroke={ink} strokeWidth="6" fill="none"/></g>;
    case '苹果': return <><path d="M49 25Q39 6 66 2" fill="none" stroke="#715538" strokeWidth="6"/>
      <path d="M50 22C102-1 113 81 64 98H36C-13 76-7 1 50 22Z" fill="#ef5045"/></>;
    case '花': return <><path d="M50 100V45M50 86L19 62M50 76L81 57" stroke="#51883a" strokeWidth="6"/>
      <path d="M50 6C70-5 83 11 80 19C105 19 98 39 80 39C82 56 61 56 50 47C30 58 15 52 19 39C-6 34 2 15 20 19C13 6 36-3 50 6Z" fill="#ee6287"/>
      <circle cx="50" cy="26" r="9" fill={gold}/></>;
    case '气球': return <><path d="M50 99Q66 79 50 61" fill="none" stroke={ink} strokeWidth="2.6"/>
      <ellipse cx="50" cy="32" rx="47" ry="32" fill="#e8526d"/><ellipse cx="32" cy="19" rx="7" ry="9" fill="white"/></>;
  }
}

export function ArticleDrawing({ item: { name, x, y, w, h, angle, color } }: { item: ObjectItem }) {
  return <g transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + w / 100 + ' ' + h / 100 + ')'}
    stroke={ink} strokeWidth="1.3" strokeLinejoin="round">{drawing(name, color)}</g>;
}
