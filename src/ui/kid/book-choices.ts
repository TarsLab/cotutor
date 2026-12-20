/**
 * 内联进孩子页。随书讲解和问字共用老师签的选择气泡。模型可以挑选，实际可用的动作由
 * 当前小问、已安装的讲法、字形和学校进度决定。查询回来时再核对一次，不能把旧课的选择带到新页。
 */
import { MATH_ASK, MATH_OTHER } from './bubble-actions.ts';

export const CHOICES_JS = String.raw`
  // 换图仍是同一个小问，但原图的讲稿和提示不适用于新图。
  const onGridChallenge = () => {
    const cut = !RD.guide && activeTool();
    return Boolean(cut?.open && cut.pose?.compare);
  };
  // key 同时限定所在页、小问和讲法。动笔、换题、再开口，上一轮的异步查询也要作废。
  const choices = { turn:null, card:null, open:false };
  // 听单字会清空刚收起的讲解。已打开的认字气泡仍可再选笔顺，讲稿按钮始终核对原定格。
  const choiceKey = char => LS.on && LS.l && JSON.stringify([LS.l.at, LS.material?.page, LS.material?.revision, LS.material?.generation,
    LS.l.practice && practiceKey(LS.l.practice), RD.guide?.id, RD.guide?.method, RD.guide?.defaultFrom, RD.guide?.from,
    RD.guide?.clip, onGridChallenge(), char ? null : RD.closedGuide]);
  const choiceClear = () => { choices.turn = choices.card = null; choices.open = false; };
  const choiceClose = () => {
    choices.open = false;
    // 园地还在原文时，收起这次讲稿建议，再点老师照常选朗读。
    if (!RD.guide && choices.card?.target && LS.l && lessonPage(LS.l).layout === 'prose') choices.card = null;
    lsShow();
  };
  const choiceAvailable = () => !REEL && LV.on && !S.gated && !LV.model.open && LV.model.status === 'quiet'
    && LS.on && LS.l && !S.pending && !RD.menu && !press && tcOpen() === null;
  const guideHint = g => g?.clip === 'hint' || g?.clip === 'peek';
  // 舞台给出题和讲法时的教材版本，定格发给老师和孩子按下按钮时都要核对。
  const guideMaterial = () => {
    const m = LS.material;
    return m?.page === RD.at && m.revision && RD.revision === m.revision && RD.generation === m.generation ? m : null;
  };
  const guidePosition = () => {
    const info = RD.info[RD.k]?.guide, material = guideMaterial();
    if (!guideOk() || zrOn() || !material || RD.at !== LS.l.at) return null;
    if (!RD.guide) return RD.closedGuide?.base === RD.at && RD.closedGuide.revision === material.revision
      && RD.closedGuide.generation === material.generation ? RD.closedGuide : null;
    if (!info || !RD.mode) return null;
    const { id, method, from, fraction } = RD.guide;
    return { base: RD.at, revision: material.revision, generation: material.generation, page: info.page, id, method, from, origin: RD.guide.defaultFrom,
      step: RD.s, fraction, audio: Boolean(RD.guideAudio), done: RD.done, ...(RD.guide.clip ? { clip: RD.guide.clip } : {}) };
  };
  // 选题和记进度用主讲法的起点，播放用本讲法里对应的起点。没有对应的小问就不能换。
  const guideChoices = (k = RD.k, source) => {
    const guide = RD.info[k]?.guide, g = RD.guide;
    if (!guide || (g ? g.id !== guide.id || RD.k !== k : source?.id !== guide.id || source.page !== guide.page)) return [];
    const origin = g ? g.defaultFrom : source.origin, method = g ? g.method : source.method;
    const current = method ? guide.methods.find(m => m.id === method) : guide.methods[0];
    if (!current || !guide.methods[0].captions[origin]) return [];
    return guide.methods.flatMap((m, i) => {
      if (m.topic !== current.topic || (m.forStep !== undefined && m.forStep !== origin)) return [];
      const from = !i ? origin : m.starts ? m.starts[origin] : 0;
      if (!Number.isInteger(from) || !m.captions[from]) return [];
      return [{ method:m.id, from, origin, clips:m.clips?.[from] }];
    });
  };
  const playChoice = (k, option, hint = false, peek = false) => {
    if (REEL || !option) return;
    readTap({ page:RD.at, parts:RD.parts, nos:RD.nos, info:RD.info, k, s:0,
      guideStep:option.from, guideMethod:option.method, origin:option.origin, hint, peek:hint && peek });
  };
  // 老师只能选本小问备过的讲法，给点提示不能退成整段讲解。未指定讲法时保留手动入口。
  const guideChoice = (target, reply = false) => {
    if (!guideOk() || RD.at !== LS.l.at || onGridChallenge() || guidingSquares()) return null;
    const q = LS.l.practice, g = RD.guide, prose = lessonPage(LS.l).layout === 'prose';
    let source;
    if (prose) {
      // 同题收起后仍限刚才那组。老师点名另一题时，先核对旧定格版本，再按新题的入口重新选法。
      if (!g && (!reply || !target)) return null;
      if (!guideMaterial()) return null;
      source = g || RD.closedGuide ? guidePosition() : target;
      if (!source || source.origin !== 0 || source.from !== 0 || (target && (target.origin !== 0 || target.from !== 0))) return null;
      if (!g && source.closed && target && source.page === target.page && source.id !== target.id) source = target;
    } else if (q) source = { page:q.page, id:q.zone, origin:q.start };
    const k = g ? RD.k : source ? RD.info.findIndex(i => i.guide?.id === source.id && i.guide.page === source.page) : -1;
    const guide = RD.info[k]?.guide, options = guideChoices(k, source);
    const option = target ? options.find(o => o.method === target.method && o.from === target.from && o.origin === target.origin)
      : g ? options.find(o => o.method === g.method) : options[0];
    if (!option || (target && (target.page !== guide.page || target.id !== guide.id))) return null;
    if (target?.peek && !option.clips?.peek) return null;
    const actions = [];
    if ((!g || target) && option.clips?.[target?.peek ? 'peek' : 'hint']) actions.push('给点提示');
    if (!target?.peek) {
      if (!g || (guideHint(g) && option.method === g.method)) actions.push('讲一讲');
      if (g && (reply || !guideHint(g)) && (target ? option.method !== g.method : options.length > 1)) actions.push('换个讲法');
      if (g) actions.push('再听一遍');
    }
    const text = actions[0] === '换个讲法' ? '${MATH_OTHER}' : actions.length > 1 ? '${MATH_ASK}' : '';
    return { key:choiceKey(), text, actions, k, option, target, reply };
  };
  const choiceCurrent = () => {
    if (!choiceAvailable()) return null;
    const card = choices.card;
    if (card && card.key === choiceKey(card.char)) return card;
    if (choices.open) return null;
    return guideChoice();
  };
  const choiceShow = card => {
    if (!card || !card.actions.length) return;
    choices.card = card; choices.open = true;
    clearVoiceHint(); cvGhost(true); lsShow();
  };
  const choiceOffer = async section => {
    const turn = choices.turn;
    if (!section || section.partial || !turn || turn.job !== section.job || turn.key !== choiceKey()) return;
    const act = [section, ...section.lines].flatMap(x => lsActs(x.acts)).find(a => a.do.k === '气泡')?.do;
    if (!act || !Array.isArray(act.actions) || LV.model.open || S.gated || REEL) return;
    const { text, char, py } = act, wants = a => act.actions.includes(a);
    if (!char) {
      const card = guideChoice(act.target, true);
      if (!card || (!RD.guide && lessonPage(LS.l).layout === 'math' && LS.answer?.job !== section.job)) return;
      choiceShow({ ...card, text, actions:card.actions.filter(wants) });
      return;
    }
    const page = lessonPage(LS.l);
    if (page.kind !== 'book' || page.layout !== 'prose' || !/^[\u3400-\u9fff]$/.test(char)) return;
    const query = new URLSearchParams({ tutor:S.tutor.name, date:S.date || S.day.date, thread:S.thread, char });
    const [strokes, recall] = await Promise.all([
      wants('看笔顺') && tianzigeData(char),
      wants('学过的课文') && api('GET', '/api/kid/textbook/recall?' + query).catch(() => null),
    ]);
    if (choices.turn !== turn || turn.key !== choiceKey() || LV.turnJob !== section.job || RD.menu || !$('#st-pick').hidden) return;
    const actions = [], lessons = recall?.lessons || [];
    if (wants('听读音') && sayOk()) actions.push('听读音');
    if (strokes?.strokes?.length) actions.push('看笔顺');
    if (lessons.length && canSend()) actions.push('学过的课文');
    choiceShow({ key:choiceKey(char), text, actions, char, py, lessons });
  };
  // 录像只存孩子看见的那句话和排好的按钮，不重做课本查询，也不执行动作。
  const choiceView = () => {
    const card = choices.open && choiceCurrent();
    return card ? { choice:{ text:card.text, actions:card.actions } } : {};
  };
  const choiceUi = view => {
    const box = $('#st-choice');
    if (!view) { box.hidden = true; return; }
    const key = JSON.stringify(view);
    if (box.dataset.content !== key) {
      box.blockedUntil = box.hidden ? 0 : performance.now() + 400;
      box.dataset.content = key;
      bubbleSay(box, view.text);
      const row = box.querySelector('.bubble-row');
      row.classList.toggle('column', view.actions.length === 3);
      row.classList.toggle('pair', view.actions.length === 2);
      row.replaceChildren(...view.actions.map((label, i) => {
        const button = h('button', { type:'button', class:'bubble-action' + (i ? '' : ' primary') });
        bubbleButton(button, label);
        return button;
      }));
    }
    box.hidden = false;
  };
  $('#st-choice').addEventListener('click', e => {
    const card = choices.open && choiceCurrent(), action = e.target.closest('button')?.dataset.action;
    if (!card || !card.actions.includes(action) || performance.now() < e.currentTarget.blockedUntil) return;
    choiceClose();
    if (action === '听读音') { pickSay(card.char, card.py); return; }
    if (action === '看笔顺') { pickShow(card.char, null, card.py); return; }
    if (action === '学过的课文') {
      const titles = card.lessons.map(l => '《' + l.title + '》').join('、');
      send('请从学过的' + titles + '里选一篇，帮我回想“' + card.char + '”在课文里怎么用。口头说就好，不翻页。', { action:'recall' });
      return;
    }
    const now = guideChoice(card.target, card.reply);
    if (!now || now.k !== card.k || !now.actions.includes(action)) return;
    if (action === '换个讲法' && !card.target) { $('#st-guide-other').click(); return; }
    if (action === '再听一遍') {
      RD.done = true; readToggle(); return;
    }
    playChoice(now.k, now.option, action === '给点提示', card.target?.peek);
  });
  document.addEventListener('pointerdown', e => {
    if (choices.open && !e.target.closest('#st-choice, #cv-hold')) choiceClose();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && choices.open) choiceClose(); });
`;
