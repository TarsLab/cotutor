/**
 * 内联进孩子端「画里读」。共用实时课堂的音频环境，退出只断开自己的节点。
 * 诗句跟随朗读进度，水和雾跟随自然时间，拉近时才听清水花。
 */
import { LUSHAN_PAINT_JS } from './lushan-paint.ts';

export const LUSHAN_CSS = String.raw`
  #film-canvas {
    --ink:#30483f; --seal:#a23e28; position:absolute; inset:0; overflow:hidden;
    color:var(--ink); background:radial-gradient(ellipse at 66% 44%,#fcfaf2,#f3eee2);
    display:flex; justify-content:center; align-items:center; gap:clamp(20px,5vw,90px);
    font-family:'Kaiti SC','STKaiti','KaiTi','Songti SC',serif;
  }
  #film-canvas canvas {
    display:block; width:min(70.76dvh,53vw); height:auto; aspect-ratio:731/1033;
    touch-action:none; cursor:ns-resize; opacity:0; transition:opacity .3s;
    box-shadow:0 0 32px #53412712;
  }
  #film-canvas.ready canvas { opacity:1; }
  #film-panel { width:clamp(245px,26vw,355px); display:grid; justify-items:center; gap:clamp(14px,3.7vh,46px); }
  #film-panel header { text-align:center; }
  #film-panel h2 { margin:0; font:600 clamp(30px,3.4vw,47px)/1.3 'Kaiti SC','STKaiti','KaiTi','Songti SC',serif; letter-spacing:.07em; }
  #film-panel header p { margin:12px 0 0; font-size:21px; letter-spacing:.19em; }
  #film-panel header b { font-size:17px; letter-spacing:0; margin-right:10px; background:var(--seal); color:#fff9e8; padding:1px 3px; border-radius:3px; }
  #film-verse { display:grid; width:100%; }
  #book-film #film-verse button {
    font:500 clamp(22px,2.18vw,32px)/1.4 'Kaiti SC','STKaiti','KaiTi','Songti SC',serif;
    height:clamp(48px,7.8vh,76px); color:#343732; letter-spacing:.07em; white-space:nowrap;
    border-radius:6px; box-shadow:none; padding:0 0 0 .8em; position:relative; background:none;
    transition:color .2s,background .2s;
  }
  #book-film #film-verse button[aria-current=true] { color:var(--seal); background:linear-gradient(90deg,transparent,#ac532b11 20% 80%,transparent); }
  #film-verse button[aria-current=true]::before { content:''; background:var(--seal); width:7px; height:7px; border-radius:50%; position:absolute; left:4%; }
  #film-distance { display:flex; width:100%; align-items:center; gap:12px; font:500 16px system-ui,sans-serif; color:#435c51; white-space:nowrap; }
  #film-distance input { appearance:none; -webkit-appearance:none; margin:0; min-width:0; height:44px; flex:1; background:linear-gradient(#a3ab96,#a3ab96) center / 100% 2px no-repeat; cursor:pointer; touch-action:none; }
  #film-distance input::-webkit-slider-thumb { -webkit-appearance:none; width:23px; height:23px; border:3px solid #fffdf6; background:#48665a; border-radius:50%; box-shadow:0 1px 5px #253e354d; }
  #film-distance input::-moz-range-thumb { width:18px; height:18px; background:#48665a; border-radius:50%; }
  #book-film #film-panel footer { position:static; justify-content:center; gap:12px; }
  #book-film #film-panel footer button { min-width:96px; height:48px; font-size:17px; }
  #book-film #film-panel #film-toggle { background:var(--ink); color:#fffdf4; min-width:118px; }
  #book-film #film-panel #film-replay { color:var(--ink); background:transparent; border:1px solid #bac0ad; box-shadow:none; }
  #book-film #film-switch { position:absolute; top:calc(env(safe-area-inset-top) + 12px); right:calc(env(safe-area-inset-right) + 16px); }
  #book-film #film-switch[hidden] { display:none; }
  @media (max-aspect-ratio:1/1), (max-width:740px) and (orientation:portrait) {
    #film-canvas { flex-direction:column; gap:8px; padding-bottom:calc(env(safe-area-inset-bottom) + 14px); }
    #film-canvas canvas { width:min(100vw,calc((100dvh - 234px - env(safe-area-inset-bottom)) * .7076)); }
    #film-panel { width:min(94%,680px); grid-template-columns:1fr auto; gap:12px 32px; }
    #film-panel header { display:none; }
    #film-verse { grid-column:1/-1; grid-template-columns:1fr 1fr; }
    #book-film #film-verse button { font-size:clamp(17px,3.6vw,29px); height:clamp(44px,5.45dvh,62px); }
    #film-verse button[aria-current=true]::before { left:2%; }
  }
  @media (max-width:580px) and (orientation:portrait) {
    #film-panel { grid-template-columns:1fr; gap:4px; }
    #film-distance { width:80%; font-size:15px; }
    #book-film #film-verse button { font-size:clamp(15px,4.6vw,23px); padding:0; letter-spacing:.01em; min-height:42px; }
    #film-verse button[aria-current=true]::before { display:none; }
    #book-film #film-close, #book-film #film-switch { font-size:15px; padding:0 12px; }
  }
  @media (max-height:640px) and (orientation:landscape) {
    #film-panel header { display:none; }
    #film-panel { gap:2px; width:245px; margin-top:44px; }
    #book-film #film-verse button { font-size:20px; height:44px; min-height:40px; }
    #film-canvas canvas { width:min(70.76dvh,41vw); }
  }
`;

export const LUSHAN_JS = String.raw`
${LUSHAN_PAINT_JS}
// 画里读和原页共用同一组水声。调用方单独管理节点，不能暂停或销毁课堂的声音环境。
const waterFade = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
// 全屏「画里读」使用自己的音轨。原课页始终显式传入随书分镜的音量和循环点。
const filmWater = {
  gain: 0.71,
  far: { loop: [0.24,16.44], gain: 0.09, smooth: 0.12, ramps: [[0.06,0.26,0.2]] },
  near: { loop: [0.24,6.24], gain: 0, smooth: 0.1, ramps: [[0.08,0.26,0.075],[0.29,0.93,0.51]] },
};
const startLushanWater = (ctx, water, far, near, sound = filmWater) => {
  const tracks = [[far, sound.far], [near, sound.near]];
  if (sound.second) tracks.push([far, sound.second.far], [near, sound.second.near]);
  if (sound.woods) {
    const { wind, birds, insects, frogs } = sound.woods;
    tracks.push([far, wind], [far, birds], [near, insects], [near, frogs]);
  }
  for (const [buffer, track] of tracks) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    gain.gain.value = 0;
    source.buffer = buffer;
    source.loop = true;
    // 跳过压缩边缘，两轨循环周期不同。
    source.loopStart = track.loop[0];
    source.loopEnd = track.loop[1];
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(0, source.loopStart);
    water.push({ source, gain, settings:track });
  }
};
const mixLushanWater = (ctx, water, distance, gate, time = 0) => {
  for (const track of water) {
    const settings = track.settings;
    const level = landscapeGain(distance, settings, time) * gate;
    if (level === track.target) continue;
    track.target = level;
    track.gain.gain.setTargetAtTime(level, ctx.currentTime, settings.smooth);
  }
};
const createLushanScene = (root, url, ctx, initial, caption, end, fail) => {
  const holder = h('div', { id: 'film-canvas', role: 'group', 'aria-label': '望庐山瀑布，互动插画' });
  const canvas = h('canvas', { width: 864, height: 1221, 'aria-label': '上滑走近瀑布，下滑回到远处' });
  const lines = ['日照香炉生紫烟，', '遥看瀑布挂前川。', '飞流直下三千尺，', '疑是银河落九天。'];
  const times = [4, 7.04, 10.16, 12.88];
  const buttons = lines.map((line, i) => h('button', { type: 'button', on: { click: () => seek(times[i]) } }, line));
  const range = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': '离瀑布的远近' });
  const footer = $('footer', root);
  holder.append(
    canvas,
    h(
      'div',
      { id: 'film-panel' },
      h('header', {}, h('h2', {}, '望庐山瀑布'), h('p', {}, h('b', {}, '唐'), '李白')),
      h('div', { id: 'film-verse', role: 'group', 'aria-label': '点诗句从这里听' }, buttons),
      h('label', { id: 'film-distance' }, '远看', range, '走近'),
      footer
    )
  );
  root.prepend(holder);
  const request = new AbortController();
  const getBytes = (pack, key, mime) => {
    const src = pack[key],
      prefix = 'data:' + mime + ';base64,';
    if (typeof src !== 'string' || !src.startsWith(prefix)) throw new Error(key);
    return Uint8Array.from(atob(src.slice(prefix.length)), ch => ch.charCodeAt(0));
  };
  const picture = async (pack, key) => {
    const src = pack[key];
    if (typeof src !== 'string' || !src.startsWith('data:image/png;base64,')) throw new Error(key);
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  };
  let paint,
    voiceBuffer,
    voice,
    frame,
    began,
    lastFrame = -1,
    line = -1,
    distance = 0;
  let pos = initial,
    start = 0,
    paused = false,
    manual = null,
    jump = false,
    drag = null;
  const water = [];
  const clock = () => (voice ? Math.min(18, pos + ctx.currentTime - start) : pos);
  const stopVoice = () => {
    if (!voice) return;
    pos = clock();
    voice.stop();
    voice.disconnect();
    voice = null;
  };
  const resume = () => {
    if (request.signal.aborted) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    paused = false;
    if (manual != null) {
      manual = null;
      jump = true;
    }
    caption('暂停');
    if (!voiceBuffer || voice) return;
    voice = ctx.createBufferSource();
    voice.buffer = voiceBuffer;
    voice.connect(ctx.destination);
    start = ctx.currentTime;
    voice.start(start, pos);
  };
  const pause = () => {
    stopVoice();
    paused = true;
    caption('继续');
    if (paint) draw();
  };
  const seek = t => {
    stopVoice();
    pos = t;
    manual = null;
    jump = true;
    resume();
  };
  const draw = () => {
    if (!paint) return;
    const t = clock(),
      elapsed = ctx.currentTime - began;
    if (t >= 18) {
      end();
      return;
    }
    distance = paint(t, elapsed, manual, jump);
    jump = false;
    holder.dataset.time = t.toFixed(3);
    holder.dataset.distance = distance.toFixed(4);
    range.value = String(Math.round(distance * 1000));
    let active = -1;
    for (let i = 0; i < times.length; i++) if (t >= times[i] && t < 16.3) active = i;
    if (active !== line) {
      line = active;
      buttons.forEach((b, i) => b.setAttribute('aria-current', String(i === line)));
    }
    // 远声随入画缓起，近景叠加水花。只有人声跟随暂停，拉远后水花稍迟消散。
    const gate = manual != null || paused ? 1 : waterFade(0.15, 2.75, t) * (1 - waterFade(15.95, 17.97, t));
    mixLushanWater(ctx, water, distance, gate);
  };
  const tick = now => {
    if (request.signal.aborted) return;
    frame = requestAnimationFrame(tick);
    if (now - lastFrame < 31 || ctx.state === 'suspended') return;
    lastFrame = now;
    draw();
  };
  const moveTo = value => {
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!paused) pause();
    manual = Math.max(0, Math.min(1, value));
    draw();
  };
  range.oninput = () => moveTo(Number(range.value) / 1000);
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, from: distance, id: e.pointerId, moved: false };
  };
  canvas.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const delta = drag.y - e.clientY;
    if (!drag.moved && Math.abs(delta) < 6) return;
    drag.moved = true;
    moveTo(drag.from + delta / (canvas.clientHeight * 0.55));
  };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) paused ? resume() : pause();
    drag = null;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = () => {
    drag = null;
  };

  const load = async () => {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error('canvas');
    const pack = await response.json();
    if (pack?.version !== 1 || request.signal.aborted) throw new Error('version');
    const audio = key => ctx.decodeAudioData(getBytes(pack, key, 'audio/mpeg').buffer);
    const [sheet, ink, narration, far, near] = await Promise.all([
      picture(pack, 'sheet'),
      picture(pack, 'ink'),
      audio('voice'),
      audio('far'),
      audio('near')
    ]);
    if (request.signal.aborted) return;
    if (narration.duration < 17.9 || far.duration < 16.44 || near.duration < 6.24) throw new Error('tracks');
    paint = createLushanPainter(canvas, sheet, ink);
    voiceBuffer = narration;
    began = ctx.currentTime;
    startLushanWater(ctx, water, far, near);
    if (!paused && ctx.state === 'running') resume();
    else pause();
    draw();
    holder.classList.add('ready');
    frame = requestAnimationFrame(tick);
  };
  load().catch(() => {
    if (!request.signal.aborted) fail();
  });
  return {
    play: resume,
    pause,
    seek,
    get paused() {
      return paused;
    },
    get currentTime() {
      return clock();
    },
    destroy() {
      request.abort();
      cancelAnimationFrame(frame);
      stopVoice();
      for (const { source, gain } of water) {
        source.stop();
        source.disconnect();
        gain.disconnect();
      }
      root.append(footer);
      holder.remove();
    }
  };
};
`;
