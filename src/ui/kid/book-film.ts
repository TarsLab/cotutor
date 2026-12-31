/**
 * 内联进孩子页。点诗题或老师签只查这首作品有没有成片，按下「画里读」才取互动素材或视频。
 * 两种画面都借用 liveStep 的 reading 让按住说话能打断它。原课本留在舞台中，窗口和笔迹都不换。
 */
import { LUSHAN_CSS, LUSHAN_JS } from './lushan-scene.ts';

export const FILM_CSS = String.raw`
  #book-film:not([hidden]) {
    position:absolute; inset:0; z-index:6; touch-action:none;
    display:grid; place-items:center; overflow:hidden;
  }
  #book-film video {
    position:absolute; inset:0; width:100%; height:100%; object-fit:contain;
    background:#f6f1e6; opacity:0; transition:opacity .18s; pointer-events:none;
  }
  #book-film video.ready { opacity:1; }
  #book-film button {
    display:flex; align-items:center; justify-content:center; gap:6px;
    padding:0 16px; min-height:46px; border:0; border-radius:24px; cursor:pointer;
    background:#fffef9ed; color:#38413a; box-shadow:0 2px 12px #463c261c;
    font:600 17px system-ui,sans-serif; touch-action:manipulation;
  }
  #book-film button:active { scale:.96; }
  #film-close { position:absolute; top:calc(env(safe-area-inset-top) + 12px); left:calc(env(safe-area-inset-left) + 16px); }
  #book-film footer { position:absolute; bottom:calc(env(safe-area-inset-bottom) + 14px); display:flex; gap:10px; }
  /* 两边留得下整排按钮时，把竖版影片的下沿让给画面。 */
  @media (min-width:1000px) and (min-aspect-ratio:5/4) {
    #book-film footer { right:calc(env(safe-area-inset-right) + 16px); }
  }
  #book-film #film-toggle { background:var(--bk,var(--accent)); color:white; min-width:100px; }
  ${LUSHAN_CSS}
  #stage.cv.bp:has(#book-film:not([hidden])) #cv-hold { z-index:7; }
  #stage:has(#book-film:not([hidden])) :is(.top,#cv-type,#st-act) { visibility:hidden; }
`;

export const FILM_HTML = `
  <div id="book-film" role="group" aria-label="画里读" hidden>
    <button type="button" id="film-close"><span aria-hidden="true">‹</span> 回课本</button>
    <button type="button" id="film-switch" hidden>看影片</button>
    <footer>
      <button type="button" id="film-toggle">暂停</button>
      <button type="button" id="film-replay">重看</button>
    </footer>
  </div>`;

export const FILM_JS = String.raw`
  ${LUSHAN_JS}
  const filmBox = $('#book-film'), filmToggle = $('#film-toggle'), filmSwitch = $('#film-switch');
  let film = null;
  // 合篇里可能读停在上一首，又翻到下一首。点老师签按窗内正文找题名，不改「接着读」的断点。
  const filmTitle = () => {
    // 看图识字四组共用第一组上方的题名，翻到后一页也能开同一幅动景。
    if (RD.info[0]?.pictureTitle) return 0;
    const spot = readSpot(), top = (LS.readWindow || LS.l?.view)?.[1];
    // 题名显式选择由调用者优先处理。续读和「再听一遍」要用该题自己的动画。
    // 换到普通题时，窗口里还可能露着上一题或下一题的插图。开关只跟正在读的题走。
    if (readKind(RD.k) && (RD.finish === RD.k || !RD.done && RD.mode)) return RD.info[RD.k]?.storyTitle ? RD.k : -1;
    // 园地里每题是独立录音，不能越过当前题去借前一题的题名。
    if (RD.info[spot]?.storyTitle) return spot;
    for (let k = RD.nos.length - 1; k >= 0; k--) {
      if (RD.nos[k] !== 0 || readKind(k)) continue;
      // 窗内只剩插画时，readSpot 会回到第 0 块，仍取窗上沿之前最近的题名。
      if (k <= spot || RD.info[k]?.box?.[1] <= top) {
        // 合篇开头连续两个题名，老师签取第一首。直接点总题仍只读总题。
        return k === 0 && RD.nos[1] === 0 && !readKind(1) ? 1 : k;
      }
    }
    return -1;
  };
  const filmOffer = async menu => {
    const page = lessonPage(LS.l);
    if (page?.kind !== 'book' || page.layout !== 'prose' || !page.entry) return;
    const k = menu.title ?? filmTitle();
    if (menu.filmTitle === k) return;
    menu.filmTitle = k;
    menu.film = null;
    menu.landscape = null;
    if (k < 0) return;
    const q = new URLSearchParams(bookQuery(page));
    q.set('k', k);
    if (RD.generation) q.set('generation', RD.generation);
    const url = '/api/kid/textbook/film?' + q;
    const info = await api('GET', url).catch(() => null);
    if ((!info?.available && !info?.canvas) || RD.menu !== menu || menu.filmTitle !== k || LS.l?.at !== page.id) return;
    if (info.canvas) menu.landscape = url + '&play=landscape';
    if (info.available) menu.film = { video:url + '&play=1', canvas:info.filmCanvas ? url + '&play=canvas' : null };
    lsShow();
  };
  const filmUnload = () => {
    if (film.scene) { film.scene.destroy(); film.scene = null; }
    const v = film.video;
    if (v) {
      film.video = null;
      v.onended = v.onerror = v.onloadeddata = v.onplay = v.onpause = null;
      v.pause(); v.removeAttribute('src'); v.load(); v.remove();
    }
  };
  const filmRemove = () => {
    filmUnload(); film = null;
    filmBox.hidden = true;
    $('#st-frame').inert = false;
  };
  const filmClose = () => {
    if (!film) return;
    filmRemove();
    liveDispatch({ type:'readEnded' });
  };
  const filmCaption = label => { filmToggle.textContent = label; };
  const filmStart = (interactive, time=0) => {
    const current = film;
    filmUnload();
    filmCaption('暂停');
    const ctx = interactive && bookAudioContext();
    filmSwitch.hidden = !current.urls.canvas;
    if (ctx) {
      filmSwitch.textContent = '看影片';
      // 在手势里唤醒课堂的声音，加载中离开或换模式时旧请求不能再出声。
      ctx.resume().catch(()=>{});
      current.scene = createLushanScene(filmBox, current.urls.canvas, ctx, time, filmCaption, filmClose, () => {
        if (film !== current) return;
        current.urls.canvas = null;
        filmStart(false, time);
      });
      return;
    }
    filmSwitch.textContent = '玩动画';
    const v = current.video = h('video', { playsinline:'', disablepictureinpicture:'', src:current.urls.video });
    filmBox.prepend(v);
    if (time > 0) v.currentTime = time;
    v.onloadeddata = () => v.classList.add('ready');
    v.onended = v.onerror = filmClose;
    v.onplay = v.onpause = () => filmCaption(v.paused ? '继续' : '暂停');
    filmPlay();
  };
  const filmPlay = () => {
    if (film.scene) { film.scene.play(); return; }
    if (!film.video) { filmStart(Boolean(film.urls.canvas)); return; }
    const v = film.video;
    v.play().catch(e => {
      if (film?.video !== v || e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') filmCaption('继续');
      else filmClose();
    });
  };
  const filmOpen = () => {
    const urls = RD.menu?.film;
    if (!urls || film || !readerTapOk()) return;
    landscapeClose();
    if (LV.model.status === 'reading') liveDispatch({ type:'readStop' });
    readerReset();
    film = { urls, scene:null, video:null };
    $('#st-frame').inert = true;
    filmBox.hidden = false;
    liveDispatch({ type:'read', pending:false });
    lsShow();
  };
  $('#film-close').onclick = filmClose;
  filmSwitch.onclick = () => {
    if (film?.urls.canvas) filmStart(!film.scene, (film.scene || film.video).currentTime);
  };
  filmToggle.onclick = () => {
    const player = film?.scene || film?.video;
    if (player) player.paused ? filmPlay() : player.pause();
  };
  $('#film-replay').onclick = () => {
    if (film?.scene) film.scene.seek(0);
    else if (film?.video) { film.video.currentTime = 0; filmPlay(); }
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    // 切到后台时课堂会销毁音频环境。互动版先断开全部水声和绘制循环。
    if (film?.scene) filmClose();
    else film?.video?.pause();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') filmClose(); });
`;
