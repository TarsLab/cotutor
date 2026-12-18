/** 仅由 probe-tongbian-pencil.mjs 插入临时孩子页。显示目标与下一步，监听真实写字卡和老师回执。
 * 入口不画笔迹、不代点交卷。回环演练允许鼠标，实际局域网会话必须有可信的 iPad 笔事件。
 */
export function pencilPage(book) {
  const { lan, nonce, cell, answer } = book;
  const $ = (s) => document.querySelector(s);
  const stage = () => $('#st-frame')?.contentDocument;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const visible = (n) => n && n.getBoundingClientRect().width > 0;
  const orient = () => (innerWidth > innerHeight ? '横' : '竖');
  const device = {
    touch: navigator.maxTouchPoints,
    platform: navigator.platform,
    webdriver: navigator.webdriver,
    secure: isSecureContext,
    attested: sessionStorage.getItem('attested') === 'true',
  };
  const record = { nonce, device, cell, pen: 0, moves: 0, trusted: true };
  let initial,
    turn,
    mutation,
    submitting = false,
    strokeId,
    ink,
    ready = false,
    step = '',
    bad = '',
    timer;
  let rotateSince = 0,
    go = false;
  const say = (text) => {
    if (step !== text) {
      step = text;
      $('#pencil-step').textContent = text;
    }
  };
  const fail = (text) => {
    bad ||= text;
  };
  const paths = (list) => Array.from(list, (p) => p.getAttribute('d'));
  const boardPaths = (d) => paths(d.querySelectorAll('.bk-cells [data-cell="' + cell + '"]'));
  const cardPaths = (d) => paths(d.querySelectorAll('.bk-pad-grid > path'));
  const stop = () => {
    clearInterval(timer);
    $('#pencil-mark').hidden = true;
  };
  const submit = (kind) => {
    if (submitting) return;
    submitting = true;
    stop();
    sessionStorage.setItem('pencil-review', JSON.stringify({ kind, record }));
    location.replace('/review');
  };
  // 不需语音权限。页面使用原有实时线路，临时服务把上行语音和老师响应限制在本机。
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => new MediaStream();
  localStorage.setItem('kid-mic-ok', '1');
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', (e) => {
        if (typeof e.data !== 'string') return;
        const event = JSON.parse(e.data);
        if (event.t === 'turn' && go && !turn) {
          turn = event;
          Object.assign(record, { date: event.date, job: event.job, thread: event.thread, submit: true });
        }
      });
    }
    send(message) {
      super.send(message);
      if (typeof message !== 'string') return;
      const event = JSON.parse(message);
      if (event.t !== 'board' || event.body?.k !== 'cell') return;
      const b = event.body;
      if (b.id !== cell) return fail('写到了其他格子。请点「重试」后按绿色方框定位。');
      if (b.strokes.length) {
        if (record.strokes) return fail('本册重复保存，请重试。');
        if (lan && (!record.trusted || record.pen !== b.strokes.length || !record.moves))
          return fail('笔事件与笔迹不一致。请重试并只用 Apple Pencil 写字。');
        record.strokes = b.strokes.length;
        initial = orient();
      } else {
        if (!record.submit || !record.reopened) return fail('请先交卷，等待提示后再擦除。');
        record.erase = true;
      }
    }
  };
  function watch(d) {
    const inPad = (e) => e.target.closest?.('.bk-pad-grid');
    d.addEventListener(
      'pointerdown',
      (e) => {
        if (!inPad(e)) return;
        if (e.pointerType !== 'pen' || !e.isTrusted) {
          if (strokeId === undefined) record.trusted = false;
          return;
        }
        strokeId = e.pointerId;
      },
      true,
    );
    d.addEventListener(
      'pointermove',
      (e) => {
        if (e.isTrusted && e.pointerType === 'pen' && strokeId === e.pointerId) record.moves++;
      },
      true,
    );
    for (const type of ['pointerup', 'pointercancel'])
      d.addEventListener(
        type,
        (e) => {
          if (strokeId !== e.pointerId) return;
          if (e.isTrusted && e.pointerType === 'pen' && type === 'pointerup') record.pen++;
          else record.trusted = false;
          strokeId = undefined;
        },
        true,
      );
    d.addEventListener(
      'click',
      (e) => {
        if (!e.isTrusted) return;
        if (e.target.closest?.('.bk-pad-btns .pri') && !record.strokes) mutation = cardPaths(d);
        if (e.target.closest?.('.bk-pad-btns button:not(.pri)') && !record.strokes) {
          record.moves = 0;
          record.pen = 0;
          record.trusted = true;
        }
      },
      true,
    );
    $('#st-go').addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isTrusted) return;
        if (!record.returned) return fail('需先转屏、再转回，之后才能交卷。');
        go = true;
      },
      true,
    );
  }
  function target(d) {
    const f = $('#st-frame').getBoundingClientRect();
    const pages = [...d.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
    const page = pages[book.i]?.getBoundingClientRect();
    if (!page?.width) return;
    const [l, t, r, b] = book.box;
    const x = page.left + (page.width * l) / 1000,
      y = page.top + (page.width * book.aspect * t) / 1000;
    const w = (page.width * (r - l)) / 1000,
      h = (page.width * book.aspect * (b - t)) / 1000;
    const mark = $('#pencil-mark');
    const pad = d.querySelector('.bk-pad-grid');
    // 写字卡可能移到右上角，提示随卡片避让，不能挡住 ×、擦和放好。
    const card = d.querySelector('.bk-pad')?.getBoundingClientRect();
    const panel = $('#pencil-panel');
    if (card && card.top + f.top < 170) {
      panel.style.top = 'auto';
      panel.style.bottom = 'calc(12px + env(safe-area-inset-bottom))';
    } else {
      panel.style.top = 'calc(48px + env(safe-area-inset-top))';
      panel.style.bottom = 'auto';
    }
    mark.hidden = Boolean(pad || bad || record.erase || (record.strokes && !turn));
    Object.assign(mark.style, { left: f.x + x + 'px', top: f.y + y + 'px', width: w + 'px', height: h + 'px' });
    return { x, y, w, h, center: f.y + y + h / 2 };
  }
  function tick() {
    if (submitting) return;
    if (bad) {
      $('#pencil-mark').hidden = true;
      return say(bad);
    }
    const d = stage();
    if (!d?.querySelector('.bk-board[data-phase="ready"]') || $('#st-ttl')?.textContent !== book.title) return;
    if (!ready) {
      watch(d);
      ready = true;
    }
    const rect = target(d);
    if (!rect) return;
    const { x, y, w, h, center } = rect;
    const pad = d.querySelector('.bk-pad-grid');
    const reveal = () =>
      say(
        center < 100 ? '向下滑动课本，找到上方绿色框。' : center > innerHeight - 40 ? '向上滑动课本，找到下方绿色框。' : '用手指点绿色框。',
      );
    const board = boardPaths(d);
    if (!record.strokes) {
      if (!pad) return reveal();
      if (lan && !record.trusted) return say('检测到其他输入。点「擦」后用 Apple Pencil 重写。');
      return say('用' + (lan ? ' Apple Pencil ' : '模拟笔') + '写「' + answer + '」，写完点「放好」。');
    }
    if (record.erase) {
      if (board.length === 0) submit('finish');
      return;
    }
    if (!board.length) return;
    if (!ink) ink = board;
    if (record.strokes !== board.length || JSON.stringify(board) !== JSON.stringify(ink)) return fail('页上笔迹发生变化，请重试。');
    if (!record.inside) {
      const marks = [...d.querySelectorAll('.bk-cells [data-cell="' + cell + '"]')];
      if (
        !marks.every((n) => {
          const a = n.getBoundingClientRect();
          return a.left >= x - 2 && a.right <= x + w + 2 && a.top >= y - 2 && a.bottom <= y + h + 2;
        })
      )
        return fail('页上笔迹超出本题范围。');
      record.inside = true;
    }
    if (!turn && pad) return say('用 × 收起下一格。');
    if (!record.returned) {
      const direction = !record.rotated ? (initial === '横' ? '竖' : '横') : initial;
      if (orient() !== direction) {
        rotateSince = 0;
        return say(record.strokes + ' 笔已放好。请' + (record.rotated ? '转回' : '转到') + direction + '屏。');
      }
      if (!rotateSince) rotateSince = Date.now();
      if (Date.now() - rotateSince > 350) {
        if (record.rotated) record.returned = true;
        else record.rotated = true;
        rotateSince = 0;
      }
      return;
    }
    if (!turn) return say(go ? '等待模拟老师接收。' : '请点「给老师看」。');
    if (!pad) {
      reveal();
      if (center >= 100 && center <= innerHeight - 40) say('已交卷。用手指重开绿色框。');
      return;
    }
    if (!record.reopened) {
      const saved = cardPaths(d);
      if (!saved.length) return say('请关掉空卡片，点回原来的绿色框。');
      if (!mutation || saved.length !== record.strokes || JSON.stringify(saved) !== JSON.stringify(mutation))
        return fail('重开后笔迹有变化，请重试。');
      record.reopened = saved.length;
    }
    say('笔迹已核对。请点「擦」，再点「放好」。');
  }
  addEventListener('DOMContentLoaded', async () => {
    const panel = document.createElement('div');
    panel.id = 'pencil-panel';
    panel.style =
      'position:fixed;top:calc(48px + env(safe-area-inset-top));right:12px;width:340px;z-index:2147483646;max-width:calc(100vw - 24px);padding:8px 12px;border-radius:12px;color:white;background:#07564df2;box-shadow:0 4px 14px #173b3733;font:15px/1.55 system-ui;pointer-events:none';
    panel.innerHTML =
      '<button style="float:right;pointer-events:auto;min-height:40px;margin-left:12px;border:1px solid #89ada4;border-radius:9px;background:transparent;color:white;font:inherit" id="pencil-retry">重试</button><b></b><div id="pencil-step"></div>';
    panel.querySelector('b').textContent =
      (lan ? '真机' : '演练') + ' · ' + book.index + '/' + book.count + ' · ' + book.slug + ' · 第 ' + book.printed + ' 页';
    panel.querySelector('button').onclick = () => submit('retry');
    const mark = document.createElement('div');
    mark.id = 'pencil-mark';
    mark.style = 'position:fixed;z-index:2147483645;pointer-events:none;outline:3px dashed #00965e;outline-offset:2px;background:#33eea318';
    mark.hidden = true;
    document.body.append(panel, mark);
    say('打开课本中…');
    for (const selector of [
      '#tabs .tab[data-tutor="chinese-tutor"]',
      '.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]',
    ]) {
      for (let n = 0; n < 100 && !visible($(selector)); n++) await wait(100);
      if (!visible($(selector))) break;
      $(selector).click();
    }
    timer = setInterval(tick, 100);
    setTimeout(() => {
      if (!ready) say('请打开语文课本《' + book.title + '》，或点「重试」。');
    }, 16000);
  });
}
