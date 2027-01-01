/**
 * 共用老师签。签上只有头像(淡着时一圈 C 环、口语课多一个开关麦的小标);签说的话是签外的一个对白气泡,老师在想是思考泡泡。
 * 泡泡和签是兄弟元素(同一个定位层),出在按着的那颗(头像,或「给老师看」)上方偏外侧:手指从下面来,下面按着时看不见(2026-12-01)。
 * 签在右边(左手模式)时整个镜像。尖角只冒出一点,像日本漫画;两条线从气泡边框中线起、只往外走,不伸进气泡里。
 */
import type { VoiceView } from './voice-view.ts';

/** 对白气泡的尖角:svg 从气泡边框里沿起(top: 100%),y 0–3.5 是边框那一条;只抹掉两条线之间那一小段边框 */
const VB_TAIL = '<svg class="vb-tail" viewBox="0 0 14 18" width="14" height="18" aria-hidden="true"><rect x="1.75" y="-0.2" width="10.5" height="3.9" fill="var(--vb-paper)"></rect><path d="M0 1.75 C0 8 -4 13 -10 17 C-2 15 14 10 14 1.75" fill="var(--vb-paper)" stroke="var(--vb-ink)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="butt"></path></svg>';
/** 思考泡泡:300×120 的云(椭圆上按弧长等分 12 点、相邻两点之间往外鼓的圆弧),一串由小到大的圆圈从左下(头像那边)冒上来 */
const VB_CLOUD = '<svg viewBox="0 0 300 120" aria-hidden="true"><path d="M150.0 18.0 A29.8 29.8 0 0 1 197.9 21.1 A29.0 29.0 0 0 1 243.6 31.4 A28.0 28.0 0 0 1 278.0 60.7 A28.4 28.4 0 0 1 242.1 89.2 A29.3 29.3 0 0 1 195.9 99.2 A29.9 29.9 0 0 1 147.8 102.0 A28.4 28.4 0 0 1 102.1 98.9 A29.0 29.0 0 0 1 56.4 88.6 A28.0 28.0 0 0 1 22.0 59.3 A28.4 28.4 0 0 1 57.9 30.8 A29.3 29.3 0 0 1 104.1 20.8 A28.5 28.5 0 0 1 150.0 18.0 Z" fill="var(--vb-paper)" stroke="var(--vb-ink)" stroke-width="3.5" stroke-linejoin="round"></path><circle class="vb-dot" cx="26" cy="126" r="9" fill="var(--vb-paper)" stroke="var(--vb-ink)" stroke-width="3" style="animation-delay:.4s"></circle><circle class="vb-dot" cx="10" cy="140" r="6" fill="var(--vb-paper)" stroke="var(--vb-ink)" stroke-width="2.5" style="animation-delay:.2s"></circle><circle class="vb-dot" cx="-6" cy="150" r="4" fill="var(--vb-paper)" stroke="var(--vb-ink)" stroke-width="2"></circle></svg>';
/** 音量条每根的灵敏度(高低错开,像在跳) */
const VB_BARS = [0.8, 1.2, 0.7, 1, 0.9];

export function voiceButton(el: HTMLButtonElement) {
  el.classList.add('vb');
  el.innerHTML = '<span class="vb-av"><span class="vb-flag" hidden></span></span>';
  const av = el.querySelector<HTMLElement>('.vb-av')!, flag = av.querySelector<HTMLElement>('.vb-flag')!;
  const say = document.createElement('div');
  say.className = 'vb-say';
  say.hidden = true;
  say.setAttribute('aria-hidden', 'true');
  say.innerHTML = '<span class="vb-t"><b></b><small></small></span><span class="vb-bars" hidden>' + VB_BARS.map(() => '<i></i>').join('') + '</span>' + VB_TAIL;
  const think = document.createElement('div');
  think.className = 'vb-think';
  think.hidden = true;
  think.setAttribute('aria-hidden', 'true');
  think.innerHTML = VB_CLOUD + '<b></b>';
  el.after(say, think);
  const sayBig = say.querySelector('b')!, saySmall = say.querySelector('small')!, bars = say.querySelector<HTMLElement>('.vb-bars')!;
  const barEls = [...bars.querySelectorAll<HTMLElement>('i')];
  const thinkText = think.querySelector('b')!;
  let right = false, anchor: HTMLElement | null = null, standIn: HTMLElement | null = null;
  /** 泡泡跟着按着的那颗摆:签在左边出在它右上方,在右边出在左上方 */
  const place = () => {
    // 只看课本时不挂通话按钮，按临时头像的实际位置摆放同一个对白气泡。
    const sign = el.offsetParent ? av : standIn;
    const host = el.offsetParent ?? sign?.offsetParent;
    if (!host || !sign) return;
    const at = anchor ?? sign.querySelector<HTMLElement>('.face') ?? sign;
    const a = at.getBoundingClientRect(), h = host.getBoundingClientRect();
    if (!a.width) return;
    // 讲完时让出整张示范答卷。气泡尖角距近侧约 38 点，落在头像正上方。
    const guideEnd = el.dataset.voice === 'guide-finished';
    const give = at === anchor;
    const x = guideEnd ? -a.width / 2 - 38 : give ? -10 : 2;
    const y = guideEnd ? 20 : give ? 14 : 8;
    for (const [b, ox, oy] of [[say, x, y], [think, 3, 20]] as const) {
      b.classList.toggle('vb-right', right);
      b.style.bottom = (h.bottom - a.top + oy) + 'px';
      if (right) { b.style.left = 'auto'; b.style.right = (h.right - a.left + ox) + 'px'; }
      else { b.style.right = 'auto'; b.style.left = (a.right - h.left + ox) + 'px'; }
    }
  };
  addEventListener('resize', () => requestAnimationFrame(place));
  /** 晃一下:晃的是泡泡(签上没有字) */
  const shake = () => {
    for (const b of [say, think]) {
      b.classList.remove('vb-shake');
      void b.offsetWidth;
      b.classList.add('vb-shake');
    }
  };
  return {
    el, shake, place,
    /** 头像缩一下又回来:轻点让老师停下了 */
    nod() {
      av.classList.remove('vb-nod');
      void av.offsetWidth;
      av.classList.add('vb-nod');
    },
    /** 孩子的音量(0–1):按着时气泡里的音量条跟着跳 */
    level(v: number) {
      barEls.forEach((b, k) => { b.style.transform = `scaleY(${(0.22 + 0.78 * Math.min(1, Math.max(0, v) * VB_BARS[k] * 1.6)).toFixed(3)})`; });
    },
    avatar(node: HTMLElement) { av.replaceChildren(node, flag); },
    side(side: string) { right = side === 'right'; el.classList.toggle('vb-right', right); place(); },
    /** 照 voiceView 的样子画;give = 「给老师看」那颗(按住它说时泡泡出在它上方) */
    set(v: VoiceView, give?: HTMLElement | null, passiveFace?: HTMLElement | null) {
      standIn = passiveFace ?? null;
      el.dataset.voice = v.key;
      el.classList.toggle('vb-rest', v.rest);
      el.classList.toggle('vb-dim', v.dim);
      el.classList.toggle('vb-photo', v.photo);
      flag.hidden = !v.mic;
      flag.textContent = v.mic;
      el.setAttribute('aria-label', v.label);
      if (v.mic) el.setAttribute('aria-pressed', String(v.mic === '开'));
      else el.removeAttribute('aria-pressed');
      say.hidden = v.bubble !== 'say';
      think.hidden = v.bubble !== 'think';
      if (v.bubble === 'say') {
        if (sayBig.textContent !== v.say) sayBig.textContent = v.say;
        if (saySmall.textContent !== v.sub) saySmall.textContent = v.sub;
        bars.hidden = !v.bars;
        if (!v.bars) this.level(0);
      }
      if (v.bubble === 'think' && thinkText.textContent !== v.say) thinkText.textContent = v.say;
      anchor = v.at === 'give' && give ? give : null;
      if (v.bubble) place();
    },
  };
}
