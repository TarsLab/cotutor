/**
 * 平均分的跟学画面。图形、手指和落点共用教具坐标，松手前只预演当前一轮，
 * 已分的物品留在原来位置，方便看清每份增加了多少。
 */
import { basketReveal, basketSlot, basketX, dealLayout, stickPlace, type SharingPicture } from '../../schema/book-sharing-steps.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const green = '#137d72', blue = '#2769a4', pale = '#ddf5ec', sky = '#e4f1fd', gold = '#ab511a';
type View<K extends SharingPicture['kind']> = Extract<SharingPicture, { kind: K }> & { step: number; fraction: number };

export function Bear() {
  return <g fill="#bf855c" stroke="#7e4e37" strokeWidth="1.7">
    <circle cx="-18" cy="-11" r="8"/><circle cx="18" cy="-11" r="8"/>
    <ellipse rx="23" ry="19"/>
    <ellipse cy="6" rx="12" ry="10" fill="#ffe0b8" stroke="none"/>
    <g stroke="none" fill="#4b3025"><circle cx="-10" cy="-4" r="2.4"/><circle cx="10" cy="-4" r="2.4"/><ellipse cy="3" rx="4" ry="3"/></g>
    <path d="M-5 9Q0 13 5 9" fill="none" strokeLinecap="round"/>
  </g>;
}

function Yogurt() {
  return <g stroke="#365a84" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M-21-18H21L16 21Q0 27-16 21Z" fill="#f4faff"/>
    <path d="M-18-14H3L1 22Q-7 23-15 20Z" fill="#5b87bf" stroke="none"/>
    <path d="M-23-21L8-26L25-21L20-15L-12-13L-25-15Z" fill="#a7d3f4"/>
    <path d="M-10-5Q-6-10-2-5M-10 1Q-6-4-2 1M-10 8H-3" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
  </g>;
}

function Honey() {
  return <g stroke="#9e541d" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M-11-10C-19-4-15 10-12 14Q0 18 12 14C16 10 18-5 11-10Z" fill="#ec9f16"/>
    <path d="M-11-5Q0 5 11-5L9 12Q0 15-9 12Z" fill="#df721d" stroke="none"/>
    <path d="M-13-14H13L16-6Q11-2 6-7Q0-1-6-7Q-11-2-16-6Z" fill="#fcdf83"/>
    <ellipse cy="-14" rx="13" ry="4" fill="#f5c857"/>
    <ellipse cx="-8" cy="5" rx="2" ry="4" fill="#fff6c1" stroke="none"/>
  </g>;
}

function Deal({ item, parts, total, step, fraction, intro }: View<'deal'>) {
  const { source, slot, each, pitch, spacing, tray } = dealLayout(total, parts);
  const round = step - Number(intro), counted = Math.ceil(fraction * each);
  const honey = item === 'honey', width = pitch - 11;
  return <>
    {range(parts).map(i => <g key={i} transform={at(tray(i), 228)}>
      {honey && <g transform="translate(0 -63)"><Bear/></g>}
      <rect x={-width / 2} y="-38" width={width} height="76" rx={honey ? 18 : 38}
        fill={round === each ? pale : '#fff7e7'} stroke={round === each ? green : '#db9959'} strokeWidth="2.5"/>
      {round >= 0 && round < each && <circle cx={slot(round * parts + i)[0] - tray(i)} r="7" fill="#e5c69c"/>}
      {round > 0 && <text y="83" fontSize="30" fill={green}>{round} {honey ? '罐' : '盒'}</text>}
    </g>)}
    {range(each).map(j => {
      const x = source(j * parts)[0] - spacing / 2 + 3;
      if (j < round) return null;
      const on = j === round || (round < 0 && j < counted);
      return <g key={j}>
        <rect x={x} y="33" width={spacing * parts - 6} height="70" rx="16"
          fill={on ? '#ffedc8' : '#f1f5f7'}/>
        {round < 0 && on && <text x={source(j * parts + (parts - 1) / 2)[0]} y="26" fill={gold} fontSize="25">{(j + 1) * parts}</text>}
      </g>;
    })}
    {range(total).map(i => {
      const turn = Math.floor(i / parts), t = turn < round ? 1 : turn === round ? fraction : 0;
      const [x, y] = source(i), [u, v] = slot(i);
      return <g key={i} transform={at(x + (u - x) * t, y + (v - y) * t)}>{honey ? <Honey/> : <Yogurt/>}</g>;
    })}
  </>;
}

function Banana() {
  return <g stroke="#9d6c22" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M6-23L13-25L14-20C29 4 11 26-16 20Q-25 19-21 13C-2 11 13-4 8-19Z" fill="#f7cb36"/>
    <path d="M-16 16Q10 16 14-8" stroke="#ffed82" fill="none" strokeWidth="3"/>
    <path d="M5-22L13-25" strokeWidth="4" strokeLinecap="round"/>
  </g>;
}

function Monkey() {
  return <g stroke="#824926" strokeWidth="1.8" fill="#aa6a3c">
    <circle cx="-18" r="9"/><circle cx="18" r="9"/><circle r="21"/>
    <path d="M0-8C-24-21-21 17 0 17C21 17 24-21 0-8Z" fill="#ffdfad" stroke="none"/>
    <circle cx="-7" r="2" fill="#392d23"/><circle cx="7" r="2" fill="#392d23"/>
    <path d="M-5 7Q0 12 5 7" fill="none" strokeLinecap="round"/>
  </g>;
}

function Sticks({ total, parts, step, fraction, intro }: View<'sticks'>) {
  const columns = total / 2, split = step - (intro ? 2 : 0);
  const paired = parts === 3, chunks = paired ? parts : parts / 2, length = columns / chunks;
  const pitch = 690 / columns;
  const lit = (row: number) => row < split ? chunks : row === split ? Math.round(chunks * fraction) : 0;
  return <>
    {range(chunks).map(j => {
      const x = stickPlace(j * length + (length - 1) / 2, 0, columns)[0];
      const w = pitch * length - 12;
      return <g key={j} transform={at(x, 0)}>
        {[0, 1].map(row => {
          const y = stickPlace(0, row, columns)[1], done = lit(row) > j;
          const color = row === 0 || paired ? green : blue;
          if (!done) return null;
          return <g key={row}>
            <rect x={-w / 2} y={y - 42} width={w} height="84" rx="20"
              fill={color === green ? pale : sky} stroke={color} strokeWidth="2.5"/>
            {!paired && <g transform={at(-33, y + (row ? 74 : -71))}><Monkey/>
              <text x="62" y="9" fontSize="28" fill={color}>{length} 根</text></g>}
          </g>;
        })}
        {paired && j < lit(0) && <>
          {j < lit(1) && <path d="M0 138V196" stroke={green} strokeWidth="3"/>}
          <g transform="translate(0 167)"><Monkey/></g>
          <text y="42" fontSize="28" fill={green}>{length} 根</text>
          {j < lit(1) && <text y="315" fontSize="28" fill={green}>{length} 根</text>}
        </>}
      </g>;
    })}
    {range(total).map(i => {
      const row = Math.floor(i / columns), col = i % columns;
      const stick = !intro || row < step || (row === step && col < Math.ceil(fraction * columns));
      const color = row === 0 || paired ? green : blue;
      return <g key={i} transform={at(...stickPlace(col, row, columns))}>
        {stick ? <rect x="-5" y="-30" width="10" height="60" rx="5" fill={color}/> : <Banana/>}
        {stick && split < 0 && <text y="59" fontSize="24" fill={color}>{col + 1}</text>}
      </g>;
    })}
  </>;
}

function Steamer({ each, selected }: { each: number; selected: boolean }) {
  const cols = Math.ceil(Math.sqrt(each)), rows = Math.ceil(each / cols);
  return <g strokeLinejoin="round">
    <path d="M-54 0V23C-54 69 54 69 54 23V0" fill="#e8ad64" stroke="#976134" strokeWidth="2"/>
    <path d="M-54 12C-54 58 54 58 54 12" fill="none" stroke="#ad703d" strokeWidth="2"/>
    <ellipse rx="54" ry="37" fill="#f5c381" stroke="#976134" strokeWidth="2"/>
    <ellipse rx="47" ry="32" fill="#986137"/>
    {range(each).map(i => <g key={i} transform={at((i % cols - (cols - 1) / 2) * 77 / cols,
      (Math.floor(i / cols) - (rows - 1) / 2) * 51 / rows) + ' scale(' + Math.min(2 / rows, 2 / cols) + ')'}>
      <ellipse rx="17" ry="13" fill={selected ? '#f7fffa' : '#fff9ed'} stroke={selected ? green : '#d3a875'} strokeWidth="1.7"/>
      <path d="M-8-8L-4-4M8-8L4-4M0-11V-5" fill="none" stroke="#d8b98e" strokeLinecap="round" strokeWidth="2"/>
    </g>)}
  </g>;
}

function Baskets({ each, groups, mode, step, fraction }: View<'baskets'>) {
  const total = each * groups, all = mode === 'all', byCount = mode === 'each';
  const seen = step > (byCount ? 1 : 0);
  const k = step - (byCount ? 0 : 1);
  const lit = k < 0 ? 0 : k > 0 ? groups : 1 + Math.round((groups - 1) * fraction);
  return <>
    {range(groups).map(i => <g key={i} transform={at(basketX(i, groups), 106)}>
      {i < lit && <rect x="-60" y="-49" width="120" height="112" rx="22" fill={sky}/>}
      <Steamer each={each} selected={seen && i === 0}/>
      {i < lit && <text y="93" fill={blue} fontSize="27">{i + 1}</text>}
      {seen && i === 0 && <text y="-62" fill={green} fontSize="30">{each} 个</text>}
    </g>)}
    {all && <text x="400" y="42" fill={gold} fontSize="35">
      {seen ? each : '□'} × {step >= 2 ? groups : '□'} = {step >= 2 ? total : '□'}
    </text>}
    {(!all || step >= 2) && (all ? [false, true] : [byCount]).map(per => {
      const reveal = step >= basketReveal(all, per);
      const color = per ? green : blue;
      const [x, y] = basketSlot(per, all);
      return <g key={String(per)} transform={at(x - 75, y)}>
        <rect x="-162" y="-37" width="324" height="74" rx="18" fill={per ? pale : sky}/>
        <text x="-40" y="13" fill={color} fontSize="38">{total} ÷ {per ? groups : each} =</text>
        <text x="75" y="13" fill={color} fontSize="38">{reveal ? per ? each : groups : '□'}</text>
        <text y="79" fontSize="27" fill={color}>{per ? '每屉几个包子' : '一共几屉'}</text>
      </g>;
    })}
  </>;
}

export function SharingIllustration({ picture, step, fraction }: { picture: SharingPicture; step: number; fraction: number }) {
  switch (picture.kind) {
    case 'deal': return <Deal {...picture} step={step} fraction={fraction}/>;
    case 'sticks': return <Sticks {...picture} step={step} fraction={fraction}/>;
    case 'baskets': return <Baskets {...picture} step={step} fraction={fraction}/>;
  }
}
