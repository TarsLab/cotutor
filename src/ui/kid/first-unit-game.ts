/**
 * 语文首课小挑战，内联给孩子课页。题面只带打乱的卡片，核对、保存和换课交给打开它的页面。
 * 配对和分组都用两列连线，排序用编号格。拖动和两次点按走同一套落点规则，手指不必一直按着。
 * 图卡用本地矢量图。读屏描述画上看得见的细节，不报目标或排序。
 */
const dots = (color: string, points: number[][]) => points.map(([x, y, r]) =>
  `<circle fill="${color}" cx="${x}" cy="${y}" r="${r}"/>`).join('');
const willow = `<path fill="none" stroke="#76613c" stroke-width="8" d="M-8 12Q64 22 148 -9"/>
  ${[[25, 12, .8], [56, 11, 1], [82, 7, .68], [110, -4, 1], [134, -8, .72]].map(([x, y, s], i) =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${i % 2 ? '#408455' : '#81ac40'}">
      <path d="M0 0Q-5 28 14 80Q-1 32 3 0"/>
      <path d="M1 4Q-17 20 -10 34Q-3 26 1 4M1 16Q19 27 18 46Q5 37 1 16M5 35Q-8 52 2 66Q7 54 5 35M10 52Q27 65 23 80Q11 68 10 52"/>
    </g>`).join('')}`;
// 蝌蚪的图居中留出尾尖和脚趾，长出前腿时仍保留后腿。
function pond(stage: 'tadpole' | 'hind' | 'legs' | 'tail' | 'frog') {
  const hind = stage !== 'tadpole', legs = hind && stage !== 'hind', short = stage === 'tail' || stage === 'frog';
  const body = short ? '#458c4b' : legs ? '#326253' : '#243f4b';
  return `<path fill="#d6f1ea" d="M0 0H160V100H0z"/><path fill="#b5e4dd" d="M0 88Q46 72 86 84T160 71V100H0Z"/>
    <path d="M0 15H36M118 90H143M132 8H150" fill="none" stroke="white" stroke-width="3"/>
    ${dots('#f7fffe', [[17, 38, 5], [24, 28, 2.6], [146, 50, 3.5]])}
    <g transform="translate(${short ? 61 : 50} 50)" fill="${body}">
    ${stage === 'frog' ? '' : short ? '<path d="M23 -9Q53 -13 60 11Q51 4 24 8Z"/>' :
      '<path d="M14 -12C44 -25 68 13 91 -17C80 22 45 3 12 10Z"/>'}
    ${hind ? `<path d="M24 -8L42 -25L62 -14L68 -20M24 8L42 25L62 14L68 20" stroke="${body}" stroke-width="7" fill="none"/>
      <path d="M66 -17L72 -25M66 -17L76 -19M66 17L72 25M66 17L76 19" fill="none" stroke="${body}" stroke-width="3"/>` : ''}
    ${legs ? `<path d="M6 -10L-4 -29L-20 -27M6 10L-4 29L-20 27" stroke="${body}" stroke-width="7" fill="none"/>
      <path d="M-17 -27L-24 -33M-17 -27L-26 -24M-17 27L-24 33M-17 27L-26 24" fill="none" stroke="${body}" stroke-width="3"/>` : ''}
    <ellipse cx="5" rx="${legs ? 31 : 27}" ry="20"/>
    ${short ? '<path fill="#85ba57" d="M-4 0Q2 -17 29 0Q2 17 -4 0"/>' : ''}
    ${dots('white', [[-12, -10, 6], [-12, 10, 6]])}${dots('#1a3143', [[-14, -10, 3.4], [-14, 10, 3.4]])}
    </g>`;
}
const art = {
  sky: ['白云和太阳', `<path fill="#91d4f0" d="M0 0H160V100H0Z"/>
    <circle cx="111" cy="32" r="24" fill="#ffe08a"/>
    <path fill="#d3f0ff" d="M160 49H82Q69 32 95 33Q116 12 128 34Q147 24 160 38Z"/>
    <path fill="white" d="M20 80C2 79 6 52 26 54C23 22 63 15 74 45C88 39 99 49 99 61C116 60 117 80 99 80Z"/>
    <path fill="none" stroke="#40758f" stroke-width="3" d="M110 65q7 -2 11 5q2 -7 9 -8M14 22q6 -3 9 3q2 -6 7 -7"/>`],
  earth: ['田野和泥土', `<path fill="#f9ebbf" d="M0 0H160V100H0Z"/>
    <path fill="#9bb966" d="M0 26Q17 12 50 26T122 21Q146 19 160 25V100H0Z"/>
    <path fill="#e7bc6b" d="M0 44Q55 34 160 42V100H0Z"/><path fill="#b96c37" d="M0 54L62 42L0 68ZM0 85L73 42L39 100H0ZM63 100L81 42L99 100ZM124 100L90 42L160 85V100ZM160 67L102 42L160 54Z"/>
    <path fill="#488547" d="M74 80Q51 81 48 60Q68 59 74 80Q79 54 99 52Q98 75 74 80M118 69Q104 69 101 55Q117 54 118 69Q122 50 133 52Q132 66 118 69"/>
    <path stroke="#486933" stroke-width="3" d="M74 79V88M118 68V73"/>`],
  person: ['扎着小辫的小朋友', `<path fill="#ffeed0" d="M0 0H160V100H0Z"/>
    <ellipse cx="81" cy="92" rx="42" ry="4" fill="#f3d59d"/>
    <path stroke="#293f58" stroke-width="8" fill="none" d="M72 70V89H65M88 70V89H95"/>
    <path stroke="#f4a46d" stroke-width="8" fill="none" d="M67 51L51 63L38 48M92 52L115 62"/>
    <path fill="#df5d40" d="M67 47Q80 42 93 47L102 74H58Z"/>
    ${dots('#4e372d', [[80, 26, 23], [56, 18, 9], [104, 18, 9]])}
    <ellipse cx="80" cy="31" rx="20" ry="17" fill="#ffca92"/><path fill="#4e372d" d="M59 32Q73 24 74 18Q86 28 101 26L93 12H65Z"/>
    ${dots('#452f2b', [[73, 32, 2], [88, 32, 2]])}${dots('#ed8b67', [[68, 36, 3], [92, 36, 3]])}
    <path stroke="#9d483c" stroke-width="2.5" d="M76 38Q80 43 84 38" fill="none"/>`],
  breeze: ['新绿的枝条随风飘动', `<path fill="#e5f2cd" d="M0 0H160V100H0Z"/>
    <g transform="skewX(25) translate(-18 0)">${willow}</g>
    <path fill="none" stroke="white" stroke-width="5" d="M0 51H73Q92 50 87 38Q82 30 73 39M0 64H132Q151 64 147 79Q143 90 131 81M22 77H80"/>`],
  rain: ['荷花池里落着大雨', `<path fill="#b1d9ea" d="M0 0H160V100H0Z"/>
    <path fill="none" stroke="white" stroke-width="4" d="M30 6L9 39M15 61L3 80M57 3L21 60M81 6L67 28M111 0L97 23M142 0L104 60M167 8L134 61M62 42L40 77"/>
    <path fill="#6cbcbf" d="M0 73H160V100H0Z"/>
    <path fill="#368258" d="M0 100Q8 30 72 89L30 93H82V100ZM160 100V63Q129 57 97 89L137 84L100 97Z"/>
    <path stroke="#367c58" stroke-width="4" d="M84 54V100"/>
    <path fill="#d4547d" d="M84 72Q53 71 49 43Q72 41 84 64Q99 37 119 44Q114 72 84 72Z"/><path fill="#ffafbd" d="M84 68Q61 48 85 20Q109 52 84 68Z"/>`],
  frost: ['红枫叶上结着白霜', `<path fill="#ffe4b2" d="M0 0H160V100H0Z"/>
    <path fill="#dc6140" d="M23 42L46 47L46 36L65 55L56 13L73 24L83 3L94 25L110 11L101 54L121 29L120 46L145 42L131 59L138 64L100 74L103 84L83 79L58 86L63 74L25 66L35 57Z"/>
    <path fill="none" stroke="#a04d32" stroke-width="3" d="M83 22L80 99M52 38L81 71L118 37M44 56L81 71L125 56"/>
    <path fill="none" stroke="white" stroke-width="5" d="M23 42L46 47L46 36L65 55L56 13L73 24L83 3L94 25L110 11L101 54L121 29L120 46L145 42"/>
    ${dots('white', [[78, 31, 3], [89, 39, 2.5], [92, 31, 2], [48, 56, 3], [56, 57, 2], [118, 53, 3], [128, 51, 2]])}`],
  snow: ['松树上积着雪，雪花还在飘', `<path fill="#84b7d1" d="M0 0H160V100H0Z"/>
    ${[[45, 11, 1], [117, 32, .7]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})">
      <path fill="#357775" d="M0 0L22 32H14L31 53H20L36 73H-36L-19 53H-30L-14 32H-21Z"/>
      <path fill="white" d="M0 0L19 28L1 23L-19 28ZM0 36L12 33L25 45L7 43L-1 47L-26 45L-12 31Z"/></g>`).join('')}
    <path fill="white" d="M0 79Q32 68 87 82T160 78V100H0Z"/>
    ${dots('white', [[10, 16, 3], [77, 8, 4], [93, 28, 3], [112, 14, 3], [143, 21, 4], [152, 52, 3], [78, 56, 4], [17, 44, 3]])}`],
  willow: ['一束束向下垂的枝条', `<path fill="#f4f6d9" d="M0 0H160V100H0Z"/>${willow}`],
  leaf: ['一片细长的绿叶', `<path fill="#f4f6d9" d="M0 0H160V100H0Z"/>
    <path fill="#89b342" d="M23 79Q46 9 146 12Q101 76 23 79Z"/><path fill="#4b8843" d="M23 79Q90 30 146 12Q101 76 23 79Z"/>
    <path stroke="#c4db74" stroke-width="2" fill="none" d="M24 78Q75 38 138 15M57 55L65 40M77 43L104 45M87 37L95 24"/>
    <path stroke="#537737" stroke-width="4" d="M9 89L29 75"/>`],
  scissors: ['一把剪刀', `<path fill="#fff0cd" d="M0 0H160V100H0Z"/>
    <path fill="#829ca8" d="M39 63L143 9Q144 25 55 72Z"/><path fill="#527586" d="M39 36L143 91Q144 75 55 28Z"/>
    ${dots('#fffbdd', [[78, 50, 4]])}
    <path fill="none" stroke="#da593a" stroke-width="10" d="M54 33C56 9 14 5 19 28Q27 46 54 33ZM54 67C56 91 14 95 19 72Q27 54 54 67Z"/>`],
  kite: ['拖着彩带的风筝', `<path fill="#d6effb" d="M0 0H160V100H0Z"/>
    <path fill="none" stroke="#385365" stroke-width="2" d="M87 64Q93 87 58 79T12 99"/>
    <path fill="#177f8a" d="M112 6L145 39L87 67L53 20Z"/>
    <path fill="#e75935" d="M112 6L145 39L102 31L87 67L53 20L102 31Z"/>
    <path fill="none" stroke="white" stroke-width="2" d="M112 6L87 67M53 20L145 39"/>
    <path fill="#f2aa2d" d="M70 71L84 86L80 70L70 87ZM29 70L47 85L44 69L32 87Z"/>
    <path fill="none" stroke="#e75935" stroke-width="4" d="M53 20Q37 17 34 32T11 44M145 39Q137 64 153 66"/>`],
  hind: ['圆圆的身子，后面伸出两条腿，拖着长尾巴', pond('hind')],
  frog: ['四条腿，身后没有尾巴', pond('frog')],
  tadpole: ['圆圆的身子，拖着长尾巴', pond('tadpole')],
  tail: ['四条腿，拖着短尾巴', pond('tail')],
  legs: ['四条腿，拖着长尾巴', pond('legs')],
};

export const UNIT_GAME_HTML = `
  <dialog id="unit-game" aria-labelledby="ug-title" aria-describedby="ug-prompt">
    <header>
      <svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
        <rect x="3" y="6" width="26" height="31" rx="5" fill="#efb24b" transform="rotate(-12 14 24)"/>
        <g transform="rotate(9 26 22)"><rect x="12" y="6" width="28" height="33" rx="5" fill="#29715e" stroke="#fffaf1" stroke-width="2"/>
        <path fill="#ffe9b2" d="M26 11Q27 21 36 21Q27 23 26 33Q24 23 16 21Q24 21 26 11"/></g>
      </svg>
      <strong id="ug-title" tabindex="-1" autofocus></strong>
      <button type="button" id="ug-back">回课本</button>
    </header>
    <p id="ug-prompt"></p>
    <div id="ug-board">
      <svg id="ug-pond" viewBox="0 0 164 265" aria-hidden="true">
        <g fill="none" stroke="#84bca7" stroke-width="3">
          <ellipse cx="29" cy="94" rx="87" ry="31"/><ellipse cx="29" cy="94" rx="103" ry="42"/>
          <ellipse cx="66" cy="191" rx="54" ry="21"/>
        </g>
        <path fill="#72ae83" d="M4 90L84 77C71 49-57 57-48 89C-59 122 65 135 85 98Z"/>
        <path fill="#94bd67" d="M76 192L45 178C88 154 143 199 93 209C40 216 5 188 30 182Z"/>
        <path fill="#e78a6d" d="M14 89C-10 89-31 67-43 35Q-3 39 15 61Q34 36 69 38Q59 84 14 89"/>
        <path fill="#edb79e" d="M14 89Q-19 56 14 12Q49 58 14 89"/>
      </svg>
      <svg id="ug-lines" aria-hidden="true"></svg>
      <div id="ug-cards" class="ug-row"></div>
      <div id="ug-targets" class="ug-row"></div>
    </div>
    <footer>
      <button type="button" id="ug-undo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M8 4L3 9L8 14M4 9H14A5.5 5.5 0 0 1 14 20H9"/>
        </svg>退一步
      </button>
      <div id="ug-tip" role="status"></div>
      <button type="button" id="ug-submit"></button>
    </footer>
  </dialog>
`;

export const UNIT_GAME_CSS = String.raw`
  #unit-game {
    --ug-green:#21634f; --ug-ink:#263d35; --ug-gap:clamp(8px,1.8dvh,18px); --ug-pad:clamp(16px,3vw,30px);
    position:fixed; inset:0; margin:auto; padding:20px var(--ug-pad);
    width:min(860px,95vw); height:min(790px,94dvh); max-width:none; max-height:none;
    border:0; border-radius:26px; box-shadow:0 18px 72px #222b2452;
    background:#fffdf7; color:var(--ug-ink); font:550 18px/1.42 system-ui,sans-serif;
    overflow:hidden; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none;
  }
  #unit-game, #unit-game * { box-sizing:border-box; }
  #unit-game::backdrop { background:#192d285c; }
  #unit-game[open] { display:flex; flex-direction:column; }
  #unit-game [hidden] { display:none !important; }
  #unit-game header, #unit-game footer { display:flex; align-items:center; gap:12px; }
  #unit-game button {
    appearance:none; display:flex; align-items:center; justify-content:center; gap:5px; cursor:pointer;
    min-height:46px; padding:0 16px; border:none; border-radius:30px; background:#edf2eb;
    color:var(--ug-green); font:650 17px/1.35 system-ui,sans-serif; -webkit-tap-highlight-color:transparent; touch-action:manipulation;
  }
  #unit-game button:focus-visible { outline:3px solid #1f5780; outline-offset:3px; }
  /* 核对后仍能清楚回看自己排的图和连的线，覆盖课页的灰键。 */
  #unit-game button:disabled { cursor:default; opacity:1; -webkit-text-fill-color:currentColor; }
  #unit-game :is(header,footer) button { flex:none; }
  #unit-game :is(header,footer) button:disabled { background:#f2f1e9; color:#858880; }
  #unit-game :is(header,footer) button:enabled:active { scale:.96; }
  #ug-title { flex:1; font-size:clamp(20px,3.5vw,27px); line-height:1.25; text-wrap:balance; outline:none; }
  #ug-prompt { margin:10px 0 16px; font-size:clamp(17px,2.8vw,21px); text-wrap:balance; }
  #ug-board {
    --ug-between:24%; --ug-width:calc((100% - var(--ug-between))/2); --ug-height:104px;
    flex:1; min-height:0; position:relative; display:flex; align-items:center; justify-content:center;
    gap:var(--ug-between); border-radius:22px; padding:clamp(10px,2.4dvh,20px) clamp(12px,4vw,38px);
    background:radial-gradient(#5272651c 1px,transparent 1.3px) 0 0/17px 17px,#eef3e9;
    touch-action:none;
  }
  #ug-board.ug-images { --ug-height:146px; --ug-between:25%; }
  #ug-board.ug-order { --ug-between:14%; }
  #ug-pond { display:none; }
  @media (min-width:760px) and (min-height:520px) {
    .ug-images.ug-order #ug-pond { display:block; position:absolute; left:0; bottom:0; width:18%; opacity:.53; pointer-events:none; }
  }
  .ug-row {
    position:relative; width:var(--ug-width); height:100%; display:grid; align-items:center; gap:var(--ug-gap);
    max-height:calc((var(--ug-height) + var(--ug-gap))*var(--ug-count) - var(--ug-gap));
    grid-template-rows:repeat(var(--ug-count),minmax(0,1fr)); grid-template-columns:minmax(0,1fr);
  }
  #ug-cards { justify-items:end; }
  #ug-targets { justify-items:start; }
  #unit-game .ug-row button {
    --ug-line:#9baf9e;
    position:relative; justify-content:center; width:100%; height:100%; min-width:0; min-height:0;
    padding:3px 10px; border:2px solid transparent; border-radius:16px; background:white;
    box-shadow:0 3px 0 #31583120,0 5px 12px #2948240c; color:var(--ug-ink);
    font-size:clamp(16px,2.9vw,22px); text-wrap:balance; touch-action:none;
  }
  #unit-game .ug-row button.ug-art { padding:3px; width:auto; max-width:100%; aspect-ratio:8/5; }
  #unit-game .ug-art svg { width:100%; height:auto; max-height:100%; border-radius:10px; pointer-events:none; }
  #unit-game .ug-row button.ug-word { aspect-ratio:1; max-width:100%; width:auto; font-size:clamp(36px,7.8vw,64px); font-family:Kaiti SC,STKaiti,serif; }
  #unit-game .ug-row button[data-line] { border-color:var(--ug-line); }
  #unit-game .ug-row button[aria-pressed=true], #unit-game .ug-row button.ug-over {
    border-color:#c0801f; box-shadow:0 0 0 4px #f5c04e59; background:#fff7da;
  }
  #unit-game .ug-row button:enabled:active { background-color:#fff7da; }
  #ug-board:not(.ug-order) button::after {
    content:""; position:absolute; width:13px; height:13px; border-radius:50%; border:3px solid white;
    background:var(--ug-line); left:calc(100% - 8px); top:calc(50% - 9px);
  }
  #ug-board:not(.ug-order) #ug-targets button::after { left:-11px; }
  #ug-lines { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
  #unit-game .ug-order #ug-targets button::before {
    content:attr(data-step); position:absolute; right:calc(100% + 9px);
    display:grid; place-items:center; width:31px; height:31px; border-radius:50%;
    background:var(--ug-green); color:white; font:650 18px/1 system-ui,sans-serif;
  }
  #unit-game .ug-order #ug-targets button:empty { border:2px dashed #91ab97; background:#fffdf767; box-shadow:none; }
  #unit-game .ug-order #ug-targets button.ug-over { border-color:#c0801f; background:#fff7da; }
  #unit-game .ug-row button.ug-away { opacity:.19; box-shadow:none; }
  #unit-game .ug-ghost {
    position:fixed; display:grid; place-items:center; pointer-events:none; transform:translate(-50%,-70%) rotate(-4deg);
    z-index:2; background:white; border:2px solid #c0801f; padding:4px; border-radius:14px;
    box-shadow:0 8px 24px #192d2840; text-align:center; font-size:clamp(16px,2.9vw,22px);
  }
  #unit-game .ug-ghost svg { max-width:100%; max-height:100%; }
  #unit-game footer { padding-top:16px; }
  #ug-tip { flex:1; text-align:center; font-size:clamp(15px,2.4vw,18px); color:#55655d; text-wrap:balance; }
  #unit-game #ug-submit:enabled { background:var(--ug-green); color:white; padding-inline:22px; }
  #unit-game.ug-done #ug-tip { color:var(--ug-green); font-weight:700; }
  #unit-game.ug-done #ug-submit { flex:0 1 auto; max-width:52%; }
  #unit-game.ug-done .ug-order #ug-cards { display:none; }
  #unit-game.ug-done .ug-order #ug-targets { width:80%; justify-items:center; }
  @media (prefers-reduced-motion:no-preference) {
    @keyframes ug-place { from { scale:.95; } 60% { scale:1.03; } }
    #unit-game .ug-row [data-line]::after, #unit-game.ug-done #ug-tip { animation:ug-place .2s ease-out; }
    #unit-game .ug-order #ug-targets button:not(:empty) { animation:ug-place .2s ease-out; }
  }
  @media (max-width:590px), (max-height:520px) {
    #unit-game {
      width:100vw; height:100dvh; border-radius:0;
      padding:calc(env(safe-area-inset-top) + 12px) calc(env(safe-area-inset-right) + 12px)
        calc(env(safe-area-inset-bottom) + 12px) calc(env(safe-area-inset-left) + 12px);
    }
    #unit-game header, #unit-game footer { gap:8px; }
    #unit-game header svg { width:31px; height:31px; }
    #unit-game :is(header,footer) button { min-height:44px; padding-inline:11px; font-size:16px; }
    #unit-game #ug-submit:enabled { padding-inline:15px; }
    #unit-game .ug-row button { padding:2px 6px; border-radius:12px; }
    #unit-game .ug-row button.ug-art { padding:1px; }
    #ug-board { --ug-between:19%; padding-inline:12px; }
    #ug-board.ug-images { --ug-between:20%; }
    #ug-board.ug-order { --ug-between:14%; }
    #unit-game .ug-order #ug-targets button::before { width:25px; height:25px; font-size:16px; right:calc(100% + 7px); }
    #ug-prompt { margin:8px 0 12px; }
    #unit-game footer { padding-top:10px; }
  }
  @media (max-width:590px) {
    #unit-game footer { display:grid; grid-template-columns:1fr 1fr; }
    #ug-tip { grid-area:1 / 1 / 2 / 3; }
    #unit-game.ug-done #ug-submit { max-width:none; }
    #unit-game.ug-done footer:has(#ug-submit[hidden]) #ug-undo { grid-column:1 / -1; }
  }
  @media (max-width:590px) and (orientation:portrait) {
    #ug-board.ug-images { --ug-height:clamp(90px,26vw,134px); --ug-gap:clamp(10px,3.5dvh,30px); }
    #ug-board.ug-group #ug-cards { width:47%; }
    #ug-board.ug-group #ug-targets { width:34%; }
  }
  @media (max-width:350px) {
    #unit-game .ug-row button { font-size:15px; line-height:1.2; }
    #ug-board { --ug-gap:7px; padding-block:9px; }
  }
  /* 手机横拿时从上往下连，两排卡片仍能容下五个排队位置。 */
  @media (max-height:490px) and (orientation:landscape) {
    #unit-game { padding-block:calc(4px + env(safe-area-inset-top)) calc(4px + env(safe-area-inset-bottom)); }
    #ug-title { font-size:18px; }
    #ug-prompt { margin:2px 0 6px; font-size:16px; }
    #unit-game footer { display:flex; padding-top:5px; }
    #ug-board { flex-direction:column; padding:8px 12px; }
    #ug-board.ug-order { --ug-between:22%; }
    #unit-game.ug-done .ug-order #ug-targets { width:100%; }
    .ug-row {
      width:100%; height:var(--ug-width); max-height:none;
      grid-template-columns:repeat(var(--ug-count),minmax(0,1fr)); grid-template-rows:minmax(0,1fr);
    }
    #ug-cards, #ug-targets { justify-items:center; }
    #unit-game .ug-row button { font-size:15px; }
    #ug-board:not(.ug-order) button::after { left:calc(50% - 10px); top:calc(100% - 8px); }
    #ug-board:not(.ug-order) #ug-targets button::after { left:calc(50% - 10px); top:-11px; }
    #unit-game .ug-order #ug-targets button::before { right:calc(50% - 12px); bottom:calc(100% + 6px); }
  }
`;

export const UNIT_GAME_JS = String.raw`
  const { unitGameOpen, unitGameActive, unitGameClose } = (() => {
    const el = id => document.getElementById(id);
    const panel = el('unit-game'), board = el('ug-board'), lines = el('ug-lines');
    const tip = el('ug-tip'), undo = el('ug-undo'), submit = el('ug-submit');
    const pictures = ${JSON.stringify(art)};
    const colors = ['#287c78','#b95a35','#5676af','#9564a3','#8e7625','#46782e'];
    let stop;
    const unitGameClose = () => {
      stop?.();
      stop = null;
      if (panel.open) panel.close();
    };
    const unitGameOpen = (game, { check, next, close, nextTitle, saved, replay, save = () => {} }) => {
      unitGameClose();
      const { cards, targets = [], kind } = game;
      const order = kind === 'order', images = cards.every(card => card.art);
      const ids = cards.map(card => card.id), choices = order ? ids : targets;
      let picks = ids.map((_, i) => choices.includes(saved?.[i]) ? saved[i] : '');
      if (kind !== 'group') picks = picks.map((v, i) => picks.indexOf(v) === i ? v : '');
      let active = null, drag = null, moved = false, busy = false, done = false, hint = '';
      const history = [];
      const control = new AbortController();
      const listen = (node, name, fn) => node.addEventListener(name, fn, { signal:control.signal });
      const leave = callback => { unitGameClose(); callback?.(); };
      el('ug-title').textContent = game.title;
      el('ug-prompt').textContent = game.prompt;
      board.className = 'ug-' + kind + (images ? ' ug-images' : '');
      const label = card => card.text || pictures[card.art]?.[0] || '图卡';
      const fill = (button, card) => {
        if (!card) { button.replaceChildren(); return; }
        const picture = Object.hasOwn(pictures, card.art) && pictures[card.art];
        if (picture) {
          // 只有本文件自绘的图形用标记，所有题面文字只走 textContent。
          button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 160 100" stroke-linecap="round" stroke-linejoin="round">' + picture[1] + '</svg>';
        } else button.textContent = card.text;
      };
      const row = (name, items, init) => {
        const root = el(name);
        root.replaceChildren();
        root.style.setProperty('--ug-count', items.length);
        return items.map((item, i) => {
          const button = document.createElement('button');
          button.type = 'button';
          if (images && (order || name === 'ug-cards')) button.className = 'ug-art';
          init(button, item, i);
          root.append(button);
          return button;
        });
      };
      const left = row('ug-cards', cards, fill);
      const right = row('ug-targets', order ? ids : targets, (button, text, i) => {
        if (order) button.dataset.step = i + 1;
        else {
          button.textContent = text;
          if (text.length === 1) button.className = 'ug-word';
        }
      });
      const both = left.concat(right);
      // 每一笔描一层纸色的边，交叉时能看清从哪里来。转屏以后重新量端点。
      const draw = () => {
        if (order) { lines.replaceChildren(); return; }
        const area = board.getBoundingClientRect(), vertical = getComputedStyle(board).flexDirection === 'column';
        const end = button => {
          const r = button.getBoundingClientRect(), from = left.includes(button);
          return vertical ? [r.left + r.width/2 - area.left, (from ? r.bottom : r.top) - area.top]
            : [(from ? r.right : r.left) - area.left, r.top + r.height/2 - area.top];
        };
        const wire = ([x, y], [a, b], color) => {
          const mx = (x+a)/2, my = (y+b)/2;
          const path = 'M'+x+' '+y+' C'+(vertical ? [x,my,a,my] : [mx,y,mx,b]).join(' ')+' '+a+' '+b;
          return '<path d="'+path+'" stroke="#eef3e9" stroke-width="9"/><path d="'+path+'" stroke="'+color+'" stroke-width="4"/>';
        };
        let paths = '';
        picks.forEach((v, i) => {
          if (!v || (moved && drag?.from === left[i])) return;
          const j = targets.indexOf(v);
          paths += wire(end(left[i]), end(right[j]), colors[j]);
        });
        if (moved && drag) paths += wire(end(drag.from), [drag.x - area.left, drag.y - area.top], '#be8628');
        lines.innerHTML = '<g stroke-linecap="round" fill="none">' + paths + '</g>';
      };
      const line = (button, j) => {
        button.toggleAttribute('data-line', j >= 0);
        button.style.setProperty('--ug-line', colors[j] || '');
        button.setAttribute('aria-pressed', String(button === active));
      };
      const refresh = () => {
        panel.classList.toggle('ug-done', done);
        const full = picks.every(Boolean);
        both.forEach(b => { b.disabled = done || busy; });
        left.forEach((b, i) => {
          const taken = order && picks.includes(ids[i]);
          b.classList.toggle('ug-away', taken);
          if (taken) b.disabled = true;
          if (!order) line(b, targets.indexOf(picks[i]));
          b.setAttribute('aria-label', label(cards[i]) + (taken ? '，已放好' : !order && picks[i] ? '，连到' + picks[i] : ''));
        });
        right.forEach((b, j) => {
          if (!order) {
            line(b, picks.includes(targets[j]) ? j : -1);
            b.setAttribute('aria-label', [targets[j], ...cards.filter((_, i) => picks[i] === targets[j]).map(label)].join('，'));
            return;
          }
          const card = cards[ids.indexOf(picks[j])];
          fill(b, card);
          b.tabIndex = card ? 0 : -1;
          b.setAttribute('aria-label', '第' + (j+1) + '格，' + (card ? label(card) + (done ? '' : '，再点取回') : '空'));
        });
        undo.disabled = busy || (!done && !history.length && !active);
        undo.lastChild.textContent = done ? '再玩一次' : '退一步';
        submit.disabled = busy || (!full && !done);
        submit.hidden = done && !nextTitle;
        submit.textContent = done ? '下一课 · ' + (nextTitle || '') : busy ? '等一下' : order ? '摆好了' : '连好了';
        tip.textContent = done ? '小挑战完成啦！' : hint || (active ? '再点另一边的卡片' :
          order ? full ? '点格子里的卡片可以取回' : '按顺序点卡片，或拖进格子' :
          full ? '再点两张卡可以改连线' : '点两边的卡片，连起来');
        draw();
      };
      const change = (values, remember = true) => {
        if (remember) history.push(picks);
        picks = values;
        hint = '';
        active = null;
        save(picks.slice());
        refresh();
      };
      const connect = (first, second) => {
        const a = left.includes(first) ? first : second, b = a === first ? second : first;
        const i = left.indexOf(a), j = right.indexOf(b);
        if (i < 0 || j < 0) return;
        if (picks[i] === targets[j]) { active = null; refresh(); return; }
        // 配对两边都放过了就交换伙伴。分类允许几张卡指向同一组。
        const values = picks.slice(), index = values.indexOf(targets[j]);
        if (kind === 'pair' && index >= 0) values[index] = values[i];
        values[i] = targets[j];
        change(values);
      };
      const place = (from, to) => {
        const source = left.indexOf(from), old = right.indexOf(from), slot = right.indexOf(to);
        if (source < 0 && !picks[old]) return;
        const values = picks.slice();
        if (old >= 0) values[old] = slot < 0 ? '' : picks[slot];
        if (slot >= 0) values[slot] = source >= 0 ? ids[source] : picks[old];
        change(values);
      };
      listen(board, 'click', e => {
        const b = e.target.closest('button');
        if (!b || b.disabled || (moved && e.detail)) return;
        if (order) return place(b, left.includes(b) ? right[picks.indexOf('')] : null);
        if (active && left.includes(active) !== left.includes(b)) return connect(active, b);
        active = b === active ? null : b;
        refresh();
      });
      listen(undo, 'click', async () => {
        if (done) {
          if (replay) {
            undo.disabled = true;
            try { await replay(control.signal); } catch {}
            if (!control.signal.aborted) undo.disabled = false;
            return;
          }
          done = false;
          history.length = 0;
          picks = ids.map(() => '');
          refresh();
        } else if (active) { active = null; refresh(); }
        else if (history.length) change(history.pop(), false);
      });
      listen(submit, 'click', async () => {
        if (done) return leave(next);
        if (busy || !picks.every(Boolean)) return;
        active = null;
        busy = true;
        refresh();
        let result;
        try { result = await check(picks.slice()); } catch {}
        if (control.signal.aborted) return;
        busy = false;
        done = result?.state === 'done';
        hint = result?.state === 'again' ? result.hint || '再看一看卡片' : '';
        refresh();
      });
      // 轻触留给原生 click 和键盘。拖动时只在指针抬起时落笔，系统中断手势则撤去预览。
      const cancel = () => {
        if (!drag) return;
        drag.over?.classList.remove('ug-over');
        drag.ghost?.remove();
        drag = null;
        draw();
      };
      listen(board, 'pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || busy || done) return;
        moved = false;
        const from = e.target.closest('button');
        if (!from || from.disabled || (order && !from.hasChildNodes())) return;
        drag = { from, id:e.pointerId, x:e.clientX, y:e.clientY };
        from.setPointerCapture(e.pointerId);
      });
      const over = e => {
        const b = document.elementFromPoint(e.clientX,e.clientY)?.closest('button');
        if (order) return right.includes(b) && b !== drag.from ? b : null;
        return (left.includes(drag.from) ? right : left).includes(b) ? b : null;
      };
      listen(board, 'pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!moved && Math.hypot(e.clientX - drag.x,e.clientY - drag.y) < 8) return;
        if (!moved) {
          moved = true;
          if (order) {
            const ghost = drag.from.cloneNode(true);
            ghost.className = 'ug-ghost';
            ghost.setAttribute('aria-hidden','true');
            ghost.tabIndex = -1;
            ghost.style.width = drag.from.offsetWidth + 'px';
            ghost.style.height = drag.from.offsetHeight + 'px';
            panel.append(ghost);
            drag.ghost = ghost;
          }
        }
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.over?.classList.remove('ug-over');
        drag.over = over(e);
        drag.over?.classList.add('ug-over');
        if (!order) draw();
        else { drag.ghost.style.left = drag.x + 'px'; drag.ghost.style.top = drag.y + 'px'; }
      });
      listen(board, 'pointerup', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const from = drag.from, to = moved && over(e);
        cancel();
        if (to) order ? place(from,to) : connect(from,to);
      });
      listen(board, 'lostpointercapture', cancel);
      listen(board, 'pointercancel', cancel);
      listen(window, 'blur', cancel);
      listen(el('ug-back'), 'click', () => leave(close));
      listen(panel, 'cancel', e => { e.preventDefault(); leave(close); });
      listen(panel, 'keydown', e => e.stopPropagation());
      const observer = new ResizeObserver(() => { cancel(); draw(); });
      observer.observe(board);
      stop = () => {
        control.abort();
        observer.disconnect();
        cancel();
      };
      panel.showModal();
      refresh();
    };
    return { unitGameOpen, unitGameActive: () => panel.open, unitGameClose };
  })();
`;
