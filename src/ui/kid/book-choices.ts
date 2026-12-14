/**
 * 内联进孩子页。随书讲解和问字共用老师签的选择气泡。模型可以挑选，实际可用的动作由
 * 当前小问、已安装的讲法、字形和学校进度决定。查询回来时再核对一次，不能把旧课的选择带到新页。
 */
import { MATH_ASK, MATH_OTHER } from './bubble-actions.ts';

export const CHOICES_JS = String.raw`
  // key 同时限定所在页、小问和讲法。动笔、换题、再开口，上一轮的异步查询也要作废。
  const choices = { turn:null, card:null, open:false };
  const choiceKey = () => LS.on && LS.l && JSON.stringify([LS.l.at, LS.material?.revision, LS.material?.generation,
    LS.l.practice && practiceKey(LS.l.practice), RD.guide?.id, RD.guide?.method, RD.guide?.from, RD.guide?.clip]);
  const choiceClear = () => { choices.turn = choices.card = null; choices.open = false; };
  const choiceClose = () => { choices.open = false; lsShow(); };
  const choiceAvailable = () => !REEL && LV.on && !S.gated && !LV.model.open && LV.model.status === 'quiet'
    && LS.on && LS.l && !S.pending && !RD.menu && !press && tcOpen() === null;
  // 与题下和顶栏共用入口。没有单独备过提示的题，只能讲解。换讲法只在原来那一小问里换。
  const mathChoice = () => {
    if (!guideOk() || RD.at !== LS.l.at || lessonPage(LS.l).layout !== 'math') return null;
    const q = LS.l.practice, g = RD.guide;
    const k = g ? RD.k : q ? RD.info.findIndex(i => i.guide?.id === q.zone && i.guide.page === q.page) : -1;
    const method = RD.info[k]?.guide?.methods[0];
    if (!method) return null;
    let actions;
    if (!g) actions = method.clips?.[q.start]?.hint ? ['给点提示','讲一讲'] : ['讲一讲'];
    else if (g.clip === 'hint') actions = ['讲一讲','再听一遍'];
    else actions = guideChoices().length > 1 ? ['换个讲法','再听一遍'] : ['再听一遍'];
    const text = actions[0] === '换个讲法' ? '${MATH_OTHER}' : actions.length > 1 ? '${MATH_ASK}' : '';
    return { key:choiceKey(), text, actions, k };
  };
  const choiceCurrent = () => {
    if (!choiceAvailable()) return null;
    const card = choices.card;
    if (card && card.key === choiceKey()) return card;
    return mathChoice();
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
      const card = mathChoice();
      if (!card || (!RD.guide && LS.answer?.job !== section.job)) return;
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
    choiceShow({ key:turn.key, text, actions, char, py, lessons });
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
    if (action === '换个讲法') { $('#st-guide-other').click(); return; }
    if (action === '再听一遍') {
      RD.done = true; readToggle(); return;
    }
    if (RD.guide) { $('#st-guide-full').click(); return; }
    const k = card.k;
    readTap({ page:RD.at, parts:RD.parts, nos:RD.nos, info:RD.info, k, s:0,
      guideStep:LS.l.practice.start, guideMethod:RD.info[k].guide.methods[0].id, hint:action === '给点提示' });
  });
  document.addEventListener('pointerdown', e => {
    if (choices.open && !e.target.closest('#st-choice, #cv-hold')) choiceClose();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && choices.open) choiceClose(); });
`;
