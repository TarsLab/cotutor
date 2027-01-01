/**
 * 孩子从首页打开课本和回到书架的短过渡，内联进 kid-page。
 * 封面是原件的临时副本。舞台送来首张可见纸时立即移走，不等动画、整课分块或朗读就绪。
 * 返回只动来时那张书卡，不抢焦点、不把临时书签当成可以续聊的标记。
 */
export const BOOK_JOURNEY_CSS = `
  #book-opening { position:absolute; inset:0; z-index:1; pointer-events:none; display:grid; place-items:center; background:radial-gradient(ellipse at 50% 45%,#fffdf6,#f3ebd9); }
  #stage:has(#book-opening) .vb[data-voice=enter] + .vb-say { visibility:hidden; }
  #book-opening .binding { width:min(38vw,34vh,248px); aspect-ratio: .73; position:relative; perspective:1050px; transform:translateX(18%) rotate(-3deg); }
  #book-opening .leaf, #book-opening .jacket { position:absolute; inset:0; border-radius:3% 6% 6% 3%; transform-origin:left center; }
  #book-opening .leaf {
    background:linear-gradient(90deg,#80573330,transparent 10%),repeating-linear-gradient(0deg,transparent 0 8%,#779fa22e 8% 8.55%),#fffef8;
    border:1px solid #d4c7ad; box-shadow:0 3px #eee4d1,0 4px #cebc9a,0 6px #fffef7,0 8px var(--cloth),0 16px 28px #55341332;
  }
  #book-opening .leaf::after { content:""; position:absolute; top:-1px; right:13%; width:10%; height:26%; background:linear-gradient(90deg,#aa503a,#cf6b45 70%,#b7573b); clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%); }
  #book-opening .leaf strong {
    position:absolute; inset:32% 8% auto; color:var(--cloth); font:600 clamp(16px,2.3vw,24px)/1.5 "Songti SC",serif;
    text-align:center; text-wrap:balance; overflow-wrap:anywhere; background:#fffef8; border-block:1px solid #ebe2cf; padding:.25em;
  }
  #book-opening .jacket { transform:rotateY(-121deg); transform-style:preserve-3d; box-shadow:0 14px 26px #442b182e; background:var(--cloth); }
  #book-opening .jacket > * { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; border-radius:inherit; backface-visibility:hidden; }
  #book-opening .jacket::after { content:""; position:absolute; inset:2%; border-radius:inherit; background:linear-gradient(90deg,#e1d7c3,#fffaf0 26%); transform:rotateY(180deg) translateZ(1px); backface-visibility:hidden; }
  #book-opening .jacket b { display:grid; place-items:center; font:600 clamp(20px,4vw,36px) "Songti SC",serif; color:white; }
  @media (prefers-reduced-motion:no-preference) {
    #book-opening .binding { animation:book-lift .31s cubic-bezier(.22,.76,.3,1); }
    #book-opening .jacket { animation:book-unfold .32s cubic-bezier(.3,.15,.24,1); }
    #book-opening .leaf::after { animation:book-tab .32s ease-out; }
  }
  @keyframes book-lift { from { transform:translate(var(--from-x),var(--from-y)) scale(var(--from-scale)); } }
  @keyframes book-unfold { from { transform:rotateY(0deg); } }
  @keyframes book-tab { from { transform:translateY(-30%) scaleY(.15); transform-origin:top; } }
`;

export const BOOK_JOURNEY_JS = String.raw`
  const bookOrigin = () => K.entered && K.front === K.entered.tutor && K.papers.get(K.front)?.cards.get(K.entered.id);
  let openingTimer = 0;
  const bookUncover = () => {
    clearTimeout(openingTimer);
    $('#book-opening')?.remove();
  };
  const bookLift = t => {
    const card = bookOrigin(), face = card?.querySelector('.cv-book');
    if (!face || REEL || PREVIEW) return;
    const rect = face.getBoundingClientRect();
    if (!rect.width) return;
    const pic = face.querySelector('img'), front = pic?.naturalWidth ? h('img', { src: pic.currentSrc, alt: '' }) : h('b', {}, t.subject);
    const binding = h('div', { class: 'binding' }, h('div', { class: 'leaf' }, h('strong', {}, t.subject)), h('div', { class: 'jacket' }, front));
    const sheet = h('div', { id: 'book-opening', 'aria-hidden': 'true' }, binding);
    sheet.style.setProperty('--cloth', colorOf(t));
    $('#stage').append(sheet);
    const w = binding.offsetWidth;
    binding.style.setProperty('--from-x', (rect.left + rect.width / 2 - innerWidth / 2) + 'px');
    binding.style.setProperty('--from-y', (rect.top + rect.height / 2 - innerHeight / 2) + 'px');
    binding.style.setProperty('--from-scale', String(rect.width / (w || rect.width)));
    // 老版本舞台、断网或坏页也不会留下盖住纸面的封面。
    openingTimer = setTimeout(bookUncover, 6000);
  };
  const bookSettle = () => {
    const card = bookOrigin(), face = card?.querySelector('.cv-book');
    if (!face || reduced() || !card.animate) return;
    card.animate([{ translate:'0 -12px', rotate:'-2deg' }, { translate:'0 2px', offset:.72 }, { translate:'0 0', rotate:'0deg' }], { duration:260, easing:'ease-out' });
    const saved = face.querySelector('.home-ribbon');
    const ribbon = saved || h('i', { class:'home-ribbon' });
    if (!saved) face.append(ribbon);
    const slide = ribbon.animate([{ transform:'translateY(-100%)' }, { transform:'translateY(25%)', offset:.58 }, { transform:saved ? 'none' : 'translateY(-100%)' }], { duration:330, easing:'ease-out' });
    if (!saved) slide.onfinish = slide.oncancel = () => ribbon.remove();
  };
`;
