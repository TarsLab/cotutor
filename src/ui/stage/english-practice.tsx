/**
 * 英语随书纸卡里的独立口头练习。实物按数量、位置或收纳关系重新排，读数和拼写的正面保持平视。
 * 先只给题面。示例要孩子自己翻开，盖上就从画面和读屏文字里一起撤掉。
 */
import type { EnglishPractice, PracticePicture } from './english-kb2.ts';
import { Pupil } from './english-paper-art.tsx';

/** 笔尖朝上，中心在 (0, 0)。十支一排时缩到半高也要认得出笔尖和橡皮。 */
function Pencil() {
  return <g>
    <path d="M-11 70V-51L0-81L11-51V70Q10 78 0 78Q-10 78-11 70" fill="#9a6233" transform="translate(3 3)" opacity=".24"/>
    <path d="M-11-51L0-81L11-51V-36H-11" fill="#ffd497"/>
    <path d="M-4-70L0-81L4-70Z" fill="#263d4a"/>
    <path d="M-11-51L-3-46L4-51L11-48V51H-11" fill="#f5b637"/>
    <path d="M-11-51L-4-46V51H-11" fill="#ffdd66"/>
    <path d="M4-51L11-48V51H4" fill="#c47d28"/>
    <rect x="-11" y="52" width="22" height="25" rx="7" fill="#dd7465"/>
    <rect x="-11" y="49" width="22" height="13" rx="1" fill="#759391"/>
    <path d="M-10 53H5M-10 58H5" stroke="#d9ebdc" strokeWidth="2.5"/>
  </g>;
}

/** 尺子的刻线是识物特征，没有量度任务和数字刻度。 */
function Ruler() {
  return <g>
    <rect x="-124" y="-16" width="254" height="44" rx="7" fill="#653832" opacity=".18"/>
    <rect x="-127" y="-19" width="254" height="43" rx="6" fill="#b05467"/>
    <rect x="-127" y="-23" width="254" height="42" rx="6" fill="#ffacac"/>
    <path d="M-119 13H118" stroke="#ffd5ca" strokeWidth="5" strokeLinecap="round"/>
    {Array.from({length: 25}, (_, i) => <path key={i} d={`M${i*9 - 119} -22v${i%5 ? 9 : 19}`} stroke="#763d52" strokeWidth="2"/>)}
    <circle cx="109" cy="-1" r="8" fill="#c46d75"/><circle cx="109" cy="1" r="6" fill="#fff0cd"/>
  </g>;
}

function Book() {
  return <g>
    <rect x="-144" y="-83" width="288" height="186" rx="14" fill="#725d39" opacity=".19"/>
    <rect x="-148" y="-90" width="288" height="184" rx="11" fill="#295e69"/>
    <rect x="-138" y="-85" width="274" height="172" rx="9" fill="#fff7e1"/>
    <path d="M-131 79H134" stroke="#dccba9" strokeWidth="2"/>
    <rect x="-148" y="-100" width="288" height="174" rx="10" fill="#388d82"/>
    <path d="M-123-100V74" stroke="#276566" strokeWidth="5"/>
    <path d="M-138-91V63" stroke="#74bba7" strokeWidth="5" strokeLinecap="round"/>
    <rect x="-29" y="-78" width="143" height="57" rx="7" fill="#fff4d8"/>
    <path d="M-14-59H98M-14-44H58" stroke="#d8c89f" strokeWidth="4"/>
    <path d="M68 76H96V108L82 97L68 108" fill="#ecb54c"/>
  </g>;
}

function Backpack({ ruler, pencil }: { ruler: boolean; pencil: boolean }) {
  return <g>
    <ellipse cx="300" cy="285" rx="180" ry="16" fill="#725332" opacity=".17"/>
    <rect x="257" y="39" width="86" height="94" rx="36" stroke="#325d68" strokeWidth="15" fill="none"/>
    <rect x="168" y="67" width="264" height="217" rx="68" fill="#2c656d"/>
    <rect x="156" y="62" width="257" height="222" rx="62" fill="#418887"/>
    <rect x="144" y="92" width="257" height="190" rx="44" fill="#224955" stroke="#e2eee5" strokeWidth="6"/>
    {ruler && <g transform="translate(218 121) rotate(80) scale(.72)"><Ruler/></g>}
    {pencil && <g transform="translate(329 119) rotate(12) scale(1.11)"><Pencil/></g>}
    <path d="M139 129Q272 169 402 129V245Q402 291 356 291H185Q139 291 139 245Z" fill="#2e7275"/>
    <path d="M139 125Q272 165 402 125V241Q402 279 356 279H185Q139 279 139 241Z" fill="#62b6a6"/>
    <path d="M146 132Q275 166 395 132" fill="none" stroke="#a9dbbd" strokeWidth="5"/>
    <rect x="170" y="177" width="201" height="84" rx="21" fill="#387779"/>
    <rect x="170" y="172" width="201" height="81" rx="20" fill="#448f89"/>
    <path d="M178 194H362" stroke="#264a54" strokeWidth="6"/>
    <rect x="331" y="190" width="13" height="23" rx="4" fill="#ffcf68"/>
    <path d="M250 208H291V235H250Z" fill="#fff0c9"/>
  </g>;
}

function Crayon({ colour }: { colour: 'green' | 'blue' | 'purple' }) {
  const ink = { green: '#218d51', blue: '#2c6cd2', purple: '#8246b9' }[colour];
  return <g>
    <path d="M80 161L244 92 99 194 290 120 119 226 273 191 195 246" stroke={ink} fill="none"
      strokeWidth="21" strokeLinejoin="round" strokeLinecap="round" opacity=".8"/>
    <g transform="translate(220 232) rotate(-30)">
      <rect x="25" y="-15" width="290" height="56" rx="19" fill="#51423b" opacity=".18"/>
      <path d="M0-10L45-32H305Q320-32 320-18V18Q320 32 305 32H45L0 10Z" fill={ink}/>
      <path d="M2-6L47-27H303" fill="none" stroke="#fff" opacity=".38" strokeWidth="7"/>
      <path d="M0 8L45 18H320Q323 32 302 32H45Z" fill="#19294a" opacity=".3"/>
      <rect x="65" y="-32" width="203" height="64" fill="#fff8d5" opacity=".94"/>
      <path d="M78-32V32M255-32V32" stroke={ink} strokeWidth="8"/>
      <ellipse cx="166" cy="0" rx="47" ry="19" fill={ink}/>
      <path d="M65 19H268V32H65" fill="#786545" opacity=".16"/>
    </g>
  </g>;
}

function Material({ picture, reply }: { picture: PracticePicture; reply?: string }) {
  switch (picture.type) {
    case 'pupil':
      return <g>
        <g transform="translate(306 32) scale(1.12)"><Pupil mia={picture.mia}/></g>
        <rect x="192" y="221" width="221" height="73" rx="14" fill="#cba566"/>
        <rect x="192" y="215" width="221" height="73" rx="14" fill="#ffe1a4"/>
        <text x="302" y="270" fontSize="56" fontWeight="700" fill="#764418" textAnchor="middle">{picture.mia ? 'Mia' : 'Tim'}</text>
      </g>;
    case 'letters': {
      const w = Math.min(155, 546 / picture.tiles.length);
      // 字母题的示例只有一个字母。拼读题的示例是完整的词，按问号前已有的字母数取出缺的那个字母。
      const offset = picture.tiles.slice(0, picture.tiles.indexOf('?')).join('').length;
      const letter = reply?.length === 1 ? reply : reply?.[offset];
      return <g transform={`translate(${300 - picture.tiles.length * w / 2} 160)`}>
        {picture.tiles.map((part, i) => <g key={i} transform={`translate(${(i + .5) * w} 0)`}>
          <rect x={6 - w/2} y="-61" width={w-12} height="138" rx="15" fill={part === '?' ? '#d5a45c' : '#74a69e'}/>
          <rect x={6 - w/2} y="-71" width={w-12} height="138" rx="15" fill={part === '?' ? '#fff1c4' : '#fffefa'}/>
          <text x="0" y="28" textAnchor="middle" fontWeight="700" fontSize={Math.min(w*.76, part.length > 1 ? 76 : 93)}
            fill={part === '?' ? '#a4561c' : '#175e58'}>{part === '?' && letter ? letter : part}</text>
        </g>)}
      </g>;
    }
    case 'crayon':
      return <Crayon colour={picture.colour}/>;
    case 'pencils':
      return <g>{Array.from({ length: picture.count }, (_, i) =>
        <g key={i} transform={`translate(${63 + i%10*48 + (i%10 >= 5 ? 40 : 0)} ${i < 10 ? 91 : 231}) scale(.77)`}><Pencil/></g>)}</g>;
    case 'rulers':
      return <g>{Array.from({ length: picture.count }, (_, i) =>
        <g key={i} transform={`translate(300 ${160 + (i-(picture.count-1)/2) * 89}) scale(1.48)`}><Ruler/></g>)}</g>;
    case 'position':
      return <g>
        {picture.where === 'under' && <g transform="translate(205 184) rotate(-16)"><Ruler/></g>}
        <g transform={picture.where === 'next to' ? 'translate(227 154)' : 'translate(325 155)'}><Book/></g>
        {picture.where === 'on' && <g transform="translate(320 157) rotate(-12) scale(.86)"><Ruler/></g>}
        {picture.where === 'next to' && <g transform="translate(467 160) rotate(90) scale(.93)"><Ruler/></g>}
      </g>;
    case 'bag':
      return <Backpack ruler={picture.ruler} pencil={picture.pencil}/>;
  }
}

export function EnglishOral({ card, open, toggle }: { card: EnglishPractice; open: boolean; toggle(): void }) {
  return <div className="en-oral">
    <svg viewBox="0 0 600 320" lang="en">
      <rect x="2" y="10" width="596" height="308" rx="42" fill="#bed1be"/>
      <rect x="2" y="2" width="596" height="308" rx="42" fill={card.picture.type === 'crayon' ? '#f7ecd1' : '#e1efe6'}/>
      <path d="M4 102Q2 2 52 2H332L9 244Z" fill="white" opacity=".21"/>
      <Material picture={card.picture} reply={open ? card.reply : undefined}/>
    </svg>
    <button type="button" className="en-turn" aria-expanded={open} onClick={toggle}>
      {open ? <span lang="en">{card.reply}</span> : '翻开看看'}
    </button>
  </div>;
}
