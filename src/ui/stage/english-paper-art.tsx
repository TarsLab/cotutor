/**
 * 英语跟学纸偶。柜子的侧板、门和书架共用同一束光，方便孩子从结构辨认两个词。
 * 图上不嵌字，拼读、对话和教师提示在图外排版，窄屏上缩小画面也能读。
 */
const spines = ['#357d81', '#f4bf5d', '#e8845b', '#467797', '#80b69b', '#c56449', '#eee2b7'];
function Books({ n, shift = 0 }: { n: number; shift?: number }) {
  return <g>{Array.from({ length: n }, (_, i) => {
    const j = i + shift, h = [46, 43, 36, 42, 48, 45][j % 6];
    return <g key={i} transform={`translate(${12 * i} ${-h})`}>
      <rect width="11" height={h} rx="1.7" fill={spines[j % 7]}/>
      <path d={`M1 3v${h - 5}`} stroke="#fff8dc" opacity=".27" strokeWidth="2"/>
      <path d={`M2 6h7M2 ${h - 6}h7`} stroke="#fff2cb" strokeWidth="2"/>
      {j % 3 === 0 && <rect x="3" y="12" width="5" height="10" fill="#fff4da"/>}
    </g>;
  })}</g>;
}

function Plant() {
  return <g strokeLinejoin="round">
    <path d="M8 33C1 30 0 19 0 13c10 1 14 8 14 16C13 14 20 6 31 6c1 12-7 19-15 23C31 15 40 19 43 21C36 35 23 34 18 31Z" fill="#74a875"/>
    <path d="M14 35Q-1 19 8 5Q24 18 16 32Q19 14 35 14Q34 27 18 32" fill="#397e69"/>
    <path d="M6 33h25l-3 18H10Z" fill="#d96e45"/>
    <path d="M6 33h18l-2 18H10Z" fill="#ee9661"/>
    <path d="M6 35h24" stroke="#b45f41" strokeWidth="4"/>
    <rect x="4" y="30" width="29" height="5" fill="#f4b27b" rx="2"/>
  </g>;
}

export function Cabinet({ closed }: { closed: boolean }) {
  return <svg viewBox="0 0 280 236" role="img" aria-label={closed ? '双开门的绿柜子' : '摆着书的木架子'}>
    <rect x="9" y="18" width="262" height="209" rx="42" fill="#e3ded0"/>
    <rect x="9" y="14" width="262" height="209" rx="42" fill={closed ? '#dcece7' : '#f6e8c8'}/>
    <path d="M14 94Q42 9 130 18L44 169H14Z" fill="#fff" opacity=".27"/>
    <path d="M10 173H270v7H10Z" fill="#fff7de"/>
    <path d="M11 180h258q0 42-38 42H49q-38 0-38-42" fill={closed ? '#c1d8c9' : '#ebcd9e'}/>
    <path d="M29 206L65 189H231L259 206L226 215H63Z" fill="#715a43" opacity=".2"/>
    {closed ? <g>
      <path d="M65 181v24h13l6-24m106 0v24h13l5-24" fill="#2b665d"/>
      <path d="M52 43l18-10h134l-18 10" fill="#a1d9b4"/>
      <path d="M186 43l18-10v153l-18 10" fill="#316c63"/>
      <rect x="52" y="43" width="136" height="153" rx="3" fill="#44836c"/>
      <rect x="57" y="49" width="126" height="135" rx="2" fill="#25584f"/>
      {[59,121].map((x, i) => <g key={x} transform={`translate(${x} 50)`}>
        <rect width="60" height="133" rx="2" fill="#81bd92"/>
        <path d="M0 0h59v132H0Z" fill={i ? '#75b58c' : '#80c198'}/>
        <path d="M7 8H53V125H7Z" fill="#69a883"/>
        <path d="M7 125V8H53" fill="none" stroke="#58967b" strokeWidth="3"/>
        <path d="M7 127H54V9" fill="none" stroke="#b0dbab" strokeWidth="2"/>
        <path d="M22 8v118M37 8v118" stroke="#5f9e7e" strokeWidth="1.5"/>
        <circle cx={i ? 10 : 50} cy="70" r="6" fill="#346857"/>
        <circle cx={i ? 9 : 49} cy="67" r="5" fill="#ffcf65"/>
        <circle cx={i ? 8 : 48} cy="65" r="2" fill="#fff5b6"/>
      </g>)}
      <path d="M51 44H189L205 34V40L189 50H51Z" fill="#316c63"/>
      <path d="M50 45H190L207 33H68Z" fill="#9cd7ad"/>
      <path d="M50 45H190" stroke="#bce5b9" strokeWidth="3"/>
      <g transform="translate(209 157) scale(.91)"><Plant/></g>
    </g> : <g>
      <path d="M54 180v25h13l6-25m120 0v25h13l6-25" fill="#96542c"/>
      <path d="M210 78l18-11v117l-18 12" fill="#b36436"/>
      <rect x="46" y="78" width="165" height="118" fill="#e2964f"/>
      <rect x="54" y="83" width="149" height="104" fill="#975334"/>
      <path d="M54 132L68 120H203V132ZM54 186L68 174H203V186Z" fill="#f8c076"/>
      <g transform="translate(59 132)"><Books n={7}/></g>
      <g transform="translate(148 132) rotate(-15)"><Books n={1} shift={3}/></g>
      <path d="M167 126h32m-35-8h32" stroke="#5d9781" strokeWidth="8"/>
      <path d="M168 126h29m-32-8h29" stroke="#fff3d5" strokeWidth="5"/>
      <path d="M54 135H205" stroke="#773d21" strokeWidth="10" opacity=".4"/>
      <path d="M54 134H205" stroke="#f1ab5d" strokeWidth="6"/>
      <g transform="translate(155 186)"><Books n={4} shift={4}/></g>
      <g transform="translate(63 186)"><Books n={5} shift={7}/></g>
      <g transform="translate(123 186) rotate(14)"><Books n={1}/></g>
      <path d="M42 75L61 64H232L213 75Z" fill="#f7c17e"/>
      <path d="M42 75H213V82H42Z" fill="#e49950"/>
      <path d="M213 75L232 64V71L213 82Z" fill="#b06031"/>
      <path d="M42 75H213M48 188H209" stroke="#ffd496" strokeWidth="2"/>
      <g transform="translate(67 15) scale(1.12)"><Plant/></g>
    </g>}
  </svg>;
}

function Fish() {
  return <g>
    <path d="M45 56Q-5 18 2 44Q14 73 7 91Q2 115 48 79" fill="#b14f5d"/>
    <path d="M44 54Q-5 12 2 38Q15 66 7 86Q2 108 48 73" fill="#f59595"/>
    <path d="M54 44Q80-8 118 11L111 38M83 96Q98 131 128 111L110 92" fill="#cf5d75"/>
    <path d="M32 68Q95-3 150 46Q181 78 144 96Q80 128 32 68" fill="#b15060"/>
    <path d="M32 62Q95-9 150 40Q181 72 144 90Q80 122 32 62" fill="#ee7c87"/>
    <path d="M38 67Q84 92 158 77Q112 126 38 67" fill="#ffb2a1"/>
    <path d="M113 52Q95 75 117 93" fill="none" stroke="#c45866" strokeWidth="3"/>
    <path d="M75 48q11 16 22-1M54 56q9 16 17 2M62 77q8 10 17-2" stroke="#ffd0b3" fill="none" strokeWidth="4" strokeLinecap="round"/>
    <path d="M102 65Q52 53 85 83Q95 85 102 65" fill="#b85169"/>
    <path d="M101 62Q53 48 85 79Q95 82 101 62" fill="#ffc488"/>
    <circle cx="134" cy="51" r="13" fill="#fff6db"/><circle cx="137" cy="51" r="8" fill="#224054"/><circle cx="139" cy="47" r="2.5" fill="white"/>
    <path d="M147 68Q151 76 161 70" stroke="#954156" strokeWidth="3" strokeLinecap="round" fill="none"/>
  </g>;
}

export function FishPond({ six }: { six: boolean }) {
  return <svg viewBox="0 0 540 240" role="img" aria-label={six ? '六条粉红色的小鱼' : '粉红色的小鱼'}>
    <rect x="5" y="9" width="530" height="228" rx="54" fill="#accfc8"/>
    <rect x="5" y="4" width="530" height="228" rx="54" fill="#c6e9e7"/>
    <path d="M44 16L158 5 40 216 18 206ZM184 5H248L123 230H72Z" fill="#e1f6eb" opacity=".65"/>
    <path d="M8 171Q72 134 169 169T360 173T531 151V186Q526 230 475 230H64Q8 230 8 171" fill="#a0d8d5"/>
    <path d="M9 191Q89 145 216 197T529 180Q524 232 480 232H61Q19 232 9 191" fill="#7dbfc0"/>
    {[0,1].map(i => <g key={i} transform={i ? 'translate(536 0) scale(-1 1)' : 'translate(3 4)'}>
      <path d="M52 209Q1 174 20 150T25 106Q66 122 48 155T52 209" fill="#468e87"/>
      <path d="M51 213Q37 160 59 137Q77 164 51 213" fill="#6ba58b"/>
      <path d="M54 212Q57 184 81 178Q95 202 54 212" fill="#549987"/>
    </g>)}
    <path d="M25 210Q87 183 162 208Q225 230 366 204Q459 182 513 220Q505 232 479 232H64Q39 232 25 210" fill="#efcc98"/>
    {[[80,63,8],[70,34,5],[445,68,12],[465,36,7],[425,102,5],[144,127,4]].map(([x,y,r]) =>
      <circle key={x} cx={x} cy={y} r={r} fill="#deefec" stroke="#fff" strokeWidth="2"/>)}
    {six ? [74,211,351].flatMap(x => [35,115].map(y =>
      <g key={x + '-' + y} transform={`translate(${x} ${y}) scale(.65)`}><Fish/></g>))
      : <g transform="translate(140 25) scale(1.55)"><Fish/></g>}
  </svg>;
}

export function Pupil({ mia }: { mia: boolean }) {
  const hair = mia ? '#724735' : '#304254', skin = mia ? '#ffc99f' : '#f0b489';
  return <g>
    <ellipse cx="0" cy="185" rx="90" ry="12" fill="#77543b" opacity=".18"/>
    {mia && <>
      <circle cx="-48" cy="75" r="25" fill={hair}/><circle cx="48" cy="75" r="25" fill={hair}/>
      <path d="M-56 49l12 9m100-9-12 9" fill="none" stroke="#cd6158" strokeWidth="9"/>
    </>}
    <path d="M-45 144Q-31 128-60 128L-105 86L-123 100L-80 158Q-51 167-38 163" fill={mia ? '#e29745' : '#40887d'}/>
    <path d="M-99 100L-109 86l-3-21q-3-7-7 0l-1 13-12-18q-8-6-7 4l9 15-13-10q-9-2-6 6l13 13-10-3q-9 3 0 10l22 8 7 10" fill={skin}/>
    <path d="M-120 106L-99 87" stroke={mia ? '#fdd988' : '#9fd8c3'} strokeWidth="8"/>
    <path d="M-57 181Q-67 123 0 123Q63 124 71 181L42 185L-36 185Z" fill={mia ? '#dc8e3b' : '#346f6b'}/>
    <path d="M-59 175Q-67 118 1 118Q48 127 62 175Z" fill={mia ? '#f2b755' : '#56ab98'}/>
    <path d="M-32 122L0 145L30 122L13 114H-17Z" fill="#fff8da"/>
    <path d="M-13 109V126Q0 142 13 126V109" fill="#dc9470"/>
    <path d="M-32 155h22v15h-22Z" fill="#ffefd2" opacity=".75"/>
    <circle cx="-55" cy="79" r="14" fill={skin}/><circle cx="55" cy="79" r="14" fill={skin}/>
    <path d="M-57 63Q-53 9 0 12Q57 10 57 64Q65 129 0 130Q-56 130-57 63" fill="#d4866c"/>
    <path d="M-57 60Q-53 6 0 9Q57 7 57 61Q65 123 0 124Q-56 124-57 60" fill={skin}/>
    <path d={mia ? 'M-58 82Q-74 8-3 5Q70 3 58 78Q17 69-7 34Q-26 65-58 66' :
      'M-55 79Q-74 63-66 27Q-45 17-46 0Q-26 13-6 4Q40-9 43 18Q74 16 57 81L40 45Q22 61-10 50L-6 35Q-29 55-48 48Z'} fill={hair}/>
    <path d="M-40 31Q-29 17-9 18" stroke="#fff4d5" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".25"/>
    <ellipse cx="-34" cy="94" rx="10" ry="5" fill="#eb8e79"/><ellipse cx="34" cy="94" rx="10" ry="5" fill="#eb8e79"/>
    {[-23,23].map(x => <g key={x}>
      <ellipse cx={x + 4} cy="78" rx="5" ry="7.5" fill="#243947"/>
      <circle cx={x + 5} cy="75" r="1.8" fill="white"/>
    </g>)}
    <path d="M-10 98Q3 101 17 96Q12 111 2 111Q-6 111-10 98" fill="#9d4947"/>
    <path d="M-4 109Q1 102 10 108Q5 113-4 109" fill="#ff9786"/>
  </g>;
}

export function Conversation({ question, reply }: { question: string; reply?: string }) {
  return <svg viewBox="0 0 640 316" role="img" aria-label={[question, reply].filter(Boolean).join(' ')}>
    <rect x="10" y="30" width="620" height="280" rx="42" fill="#c1d1bf"/>
    <rect x="10" y="25" width="620" height="280" rx="42" fill="#d9eada"/>
    <rect x="220" y="50" width="200" height="159" rx="5" fill="#b6d8dc" stroke="#fffef4" strokeWidth="8"/>
    <path d="M223 148Q280 94 359 149Q393 155 417 102V205H223" fill="#98bf95"/>
    <path d="M223 169Q305 129 417 176V205H223" fill="#73a989"/>
    <path d="M320 48V204M220 128H420M209 207H430" stroke="#fffbee" strokeWidth="9"/>
    <path d="M209 214H430" stroke="#9ec3b4" strokeWidth="5"/>
    <path d="M10 243H630V269Q626 305 584 305H48Q10 299 10 261" fill="#ebd4ac"/>
    <path d="M10 241H630" stroke="#fff7d5" strokeWidth="8"/>
    <g transform="translate(156 86)"><Pupil mia={false}/></g>
    <g transform="translate(484 86) scale(-1 1)"><Pupil mia/></g>
    <path d="M47 275H593L614 297H26Z" fill="#f6c480"/>
    <path d="M26 297H614V306H26Z" fill="#c8874d"/>
    <path d="M246 267Q284 261 315 273Q340 260 387 267L401 290Q333 284 315 294Q299 284 229 290Z" fill="#478f87"/>
    <path d="M246 262Q280 255 315 268Q340 255 387 262L397 284Q340 278 315 289Q280 278 234 284Z" fill="#fff6dc"/>
    <path d="M315 268v21" stroke="#dabf8b" strokeWidth="3"/>
    <path d="M258 271l37 3m42 0 37-4" stroke="#c6d9d6" strokeWidth="3"/>
    <g transform="translate(535 232) scale(.99)"><Plant/></g>
    {[question, reply].map((line,i) => line && <g key={i} className="en-cloud" transform={`translate(${i ? 336 : 10} 3)`}>
      <path d="M22 0H271Q294 0 294 20V48Q294 70 271 70H185L169 86L165 70H22Q0 70 0 48V20Q0 0 22 0" transform="translate(0 5)" fill={i ? '#d3bc83' : '#a8c8ba'}/>
      <path d="M22 0H271Q294 0 294 20V48Q294 70 271 70H185L169 86L165 70H22Q0 70 0 48V20Q0 0 22 0" fill={i ? '#fff1c4' : '#fffefa'} stroke={i ? '#e3b760' : '#a9c6b9'} strokeWidth="2"/>
      <text x="147" y="46" fill="#173e4b" fontSize="28" fontWeight="650" textAnchor="middle">{line}</text>
    </g>)}
  </svg>;
}
