/**
 * 整册逐问数学的浏览器探针。用与舞台相同的题号、铅笔、作答区和教具，按页测中心是否互相挡住。
 * 本地用白画布提供裁图所需的尺寸，书中图片内容须另对原件复查。
 */
import { createElement as h } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { bindBookActivities, bookPlan } from '../src/schema/book-activity.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { PageMarks } from '../src/ui/stage/book-practice-page.tsx';
import { pageGrades } from '../src/ui/stage/book-square-grade.ts';
import { LessonGuide } from '../src/ui/stage/book-lesson-guide.tsx';
import { LessonIllustration } from '../src/ui/stage/book-lesson-picture.tsx';
import '../src/ui/stage/book-page-pad.css';
import '../src/ui/stage/book-paper.css';
import { HandInPaperSchema } from '../src/schema/lesson.ts';
import { capturePaper } from '../src/ui/stage/book-hand-in.ts';
import { BookResources } from '../src/ui/stage/book-resources.tsx';
import { LessonPaper } from '../src/ui/stage/book-lesson-paper.tsx';
import { preloadMathPaper, useMathPicture } from '../src/ui/stage/book-lesson-modules.ts';

const mount = document.getElementById('book'), root = createRoot(mount);
const render = node => flushSync(() => root.render(node));
const crop = document.createElement('canvas');
const sy = Math.SQRT2;
crop.width = 1000; crop.height = Math.round(crop.width*sy);
let lessons, grades, files;
const preview = async ({id, known}) => {
  const file = files?.[id];
  if (!file) throw Error('没有公开脚本 ' + id);
  return known === file.sha256 ? { bytes: file.bytes, sha256: known } : file;
};
async function install(data) {
  // 下方逐帧同步测量，先取齐实际画法，不能让空的 SVG 或答卷通过检查。
  await Promise.all([useMathPicture.preload(), preloadMathPaper()]);
  lessons = data.lessons;
  files = data.files;
  bindBookActivities(()=>data.activities);
  grades = pageGrades('', Object.keys(data.activities).map(zone=>({zone})), ()=>{}).snapshot();
}

function markers(page, questions, errors) {
  const source = questions.map(({id:zone,box}) => ({
    zone, parts:pageParts(zone), area:{ page, id:zone, box, sy, top:0, regions:[] },
  }));
  const expected = questions.reduce((n,{id})=>{
    const p=bookPlan(id);
    return n + 1 + Number(p.pencil!==undefined) + (p.model?.rows?.length??0);
  },0);
  const inv = Math.max(.8,1000/innerWidth);
  render(h('div',{style:{position:'relative',width:1000,height:1414,'--inv':inv}},
    h(PageMarks,{questions:source, written:()=>false, earned:()=>false})));
  const buttons = [...mount.querySelectorAll('button')];
  if (buttons.length!==expected) errors.push('第'+page+'张入口数 '+buttons.length+'，预期 '+expected);
  for (const left of [false,true]) {
    mount.classList.toggle('kt-hand-left',left);
    const list = buttons.map(el=>{
      const b=el.getBoundingClientRect();
      const pencil=el.matches('.bk-page-pencil[data-math-lesson]');
      if (pencil && b.width < Math.min(94,Math.max(48,48*inv))-.1)
        errors.push(innerWidth+' '+el.dataset.zone+' 的铅笔横向热区被压缩');
      return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height,
        pencil, label:(el.dataset.zone??'行'+el.dataset.row)+el.className};
    });
    for (const [i,a] of list.entries()) for (const b of list.slice(i+1)) {
      // 题号和铅笔为圆形或椭圆，选行按钮是矩形。后画的按钮不能挡住前一按钮中心。
      const x=Math.abs(a.x-b.x),y=Math.abs(a.y-b.y);
      const blocked=b.pencil || b.w===b.h ? Math.hypot(x/b.w,y/b.h)<.5 : x<b.w/2 && y<b.h/2;
      if (a.pencil && b.pencil && x < 1 && y < (a.h+b.h)/2-.1)
        errors.push(innerWidth+' '+a.label+' 和 '+b.label+' 的铅笔触摸区相交');
      if (blocked) errors.push(innerWidth+' '+(left?'左手':'右手')+' '+a.label+' 被 '+b.label+' 挡住');
    }
  }
  mount.classList.remove('kt-hand-left');
  return buttons.length;
}

async function paper({id:zone,sizes},errors,handIn) {
  const plan = bookPlan(zone);
  if (!plan.groups.length) return 0;
  const groups = plan.groups.map(g=>g.map(k=>plan.page+'.'+k));
  const cells = new Map(groups.flat().map(id=>[id,{ id, kind:'blank', box:[20,50,70,80] }]));
  const view=h(LessonPaper,{key:zone,zone,groups,cells,grade:grades[zone],sy,crop,browse:true,start:groups[0][0],sizes});
  render(files ? h(BookResources,{preview},view) : view);
  const expected=plan.parts.filter(p=>p.sheet?.id).length;
  if (expected) {
    if(!files) throw Error('随书答卷的排版检查需要公开脚本');
    const until=performance.now()+5000;
    while(mount.querySelectorAll('[data-sheet-ready]').length!==expected ||
      mount.querySelector('[data-instrument-trial][aria-busy="true"]')) {
      if(performance.now()>until) throw Error(zone+' 随书答卷未打开 '+mount.querySelectorAll('[data-sheet-ready]').length+'/'+expected);
      await new Promise(resolve=>setTimeout(resolve,8));
    }
  }
  const paper=mount.querySelector('.bk-lesson-paper'), container=paper.querySelector('.bk-lesson-question');
  const marked=new Set([...paper.querySelectorAll('[data-cell],[data-paper-cell]')].map(el=>el.dataset.cell??el.dataset.paperCell));
  for (const cell of cells.keys()) if (!marked.has(cell)) errors.push(zone+' 缺少作答位置 '+cell);
  // 交卷图还会跳过导航栏。DOM 里能找到的格子也得进图，整题每格有且仅有一个位置。
  if (handIn) try {
    const {fields}=HandInPaperSchema.parse(capturePaper(paper,groups.flat()));
    if (fields.length!==cells.size || new Set(fields.map(f=>f.box.join(','))).size!==cells.size)
      errors.push(zone+' 交卷图中作答框缺失或重合');
  } catch (e) { errors.push(zone+' '+e.message); }
  for (const left of [false,true]) {
    mount.classList.toggle('kt-hand-left',left);
    const prefix=zone+' '+innerWidth+' '+(left?'左手':'右手');
    if (container.scrollWidth>container.clientWidth+2) errors.push(prefix+' 答卷溢出 '+(container.scrollWidth-container.clientWidth));
    // 格子乘法的两个答格共用一条斜线，内层手写区不能像斜线一样铺满整块。
    for(const field of paper.querySelectorAll('.bk-lattice-box .bk-page-field')){
      const r=field.getBoundingClientRect(), tile=field.closest('.bk-lattice-box>div').getBoundingClientRect();
      if(!r.width||!r.height||r.left<tile.left-1||r.right>tile.right+1||r.top<tile.top-1||r.bottom>tile.bottom+1)
        errors.push(prefix+' 格子乘法原笔越界 '+field.dataset.cell);
    }
    // 头像和交卷键固定在舞台的页边。滚动后每一格都有可能经过它们，检查留边题型以及窄屏时才出现的配对按钮。
    const side=innerWidth<=640||innerHeight<=465?86:110;
    for(const el of paper.querySelectorAll('[data-side-room] :is(button,.bk-blank-target,th,td,.bk-math-prompt), .bk-net-pairs button')){
      const r=el.getBoundingClientRect();
      if(r.width>0&&(left?innerWidth-r.right:r.left)<side){
        errors.push(prefix+' 页边压住 '+(el.textContent.slice(0,24)||el.className));
        break;
      }
    }
    const b=paper.querySelector('.bk-lesson-heading').getBoundingClientRect();
    const close=paper.querySelector('.bk-page-close').getBoundingClientRect();
    const title=paper.querySelector('.bk-paper-number').getBoundingClientRect();
    if (b.width>innerWidth+2 || (close.right>title.left && close.left<title.right &&
      close.bottom>title.top && close.top<title.bottom)) errors.push(prefix+' 题签与返回按钮重叠');
  }
  mount.classList.remove('kt-hand-left');
  return 1;
}

async function measure(handIn=false) {
  const errors=[];
  let count=0,papers=0;
  for (const { page,questions } of lessons) {
    count+=markers(page,questions,errors);
    for (const q of questions) papers+=await paper(q,errors,handIn);
  }
  render(null);
  return {count,papers,errors};
}

function pictures() {
  let count=0;
  const errors=[];
  for (const {questions} of lessons) for (const {id,follow} of questions) {
    const frames=bookPlan(id).starts.flatMap((start,i)=>
      followFrames(id,start,follow).map((frame,k)=>({frame,key:id+'/'+i+'/'+k})));
    count+=frames.length;
    render(frames.map(({frame,key})=>h('svg',{key,'data-step':key,viewBox:'0 0 800 340',
      width:800,height:340,textAnchor:'middle'},h(LessonIllustration,{frame,finished:true,preview:null}))));
    for (const svg of mount.querySelectorAll('svg[data-step]')) {
      const box=svg.getBoundingClientRect(), positions=new Set();
      for (const el of svg.querySelectorAll('text')) {
        const b=el.getBoundingClientRect();
        if (!el.textContent.trim() || !b.width || !b.height) continue;
        const label=[el.textContent,b.x,b.y,b.width,b.height].join('|');
        if (positions.has(label)) errors.push(svg.dataset.step+' 同一位置重复排字 '+el.textContent);
        positions.add(label);
        if (b.left<box.left-2 || b.top<box.top-2 || b.right>box.right+2 || b.bottom>box.bottom+2)
          errors.push(svg.dataset.step+' 画外文字 '+el.textContent);
      }
    }
  }
  render(null);
  return {count,errors};
}

// 配音立即结束，下一句仍须等待手势。给调度器一个消息轮次，避免每步都等真实帧时钟。
const noop = () => {};
const voice = {
  subscribe: () => noop, isPaused: () => false, prepare: noop, pause: noop, stop: noop, unlock: noop,
  after(ms, done) { done(); return noop; }, speak: async () => {},
};

function gesture(host, action, where, errors) {
  const ctm = host.querySelector('svg').getScreenCTM();
  const at = point => new DOMPoint(...point).matrixTransform(ctm);
  const a = at(action.from), b = action.to ? at(action.to) : a;
  // 2026-12-27 实测，WebKit 淡出滚动条后，同一个点有时可按，有时只滚纸。直接量可滚动纸面的边距。
  const roll = host.closest('.bk-guide-roll');
  if (roll.scrollHeight > roll.clientHeight + 1 && roll.getBoundingClientRect().right - a.x < 16)
    errors.push(where+' 手势起点与滚动条的距离不足 16px');
  const source = document.elementFromPoint(a.x, a.y);
  if (!source || !host.contains(source)) return false;
  // 合成事件没有系统指针捕获。落点由浏览器命中，移动、抬手交给实际捕获它的按钮。
  const send = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, {
    bubbles:true, isPrimary:true, pointerId:1, pointerType:'touch', clientX:x, clientY:y,
    button:0, buttons:type === 'pointerup' ? 0 : 1,
  }));
  send(source, 'pointerdown', a.x, a.y);
  if (action.to) send(host, 'pointermove', (a.x+b.x)/2, (a.y+b.y)/2);
  send(host, 'pointerup', b.x, b.y);
  return true;
}

function notes(where, errors) {
  const trial=mount.querySelector('.bk-scratch');
  if(trial){
    mount.querySelector('.bk-scratch-open').click();
    if(!trial.open)errors.push(where+' 草稿打不开');
    for(const left of [false,true]){
      mount.classList.toggle('kt-hand-left',left);
      const box=trial.getBoundingClientRect();
      if(trial.scrollWidth>trial.clientWidth+1||(left?innerWidth-box.right:box.left)<110)
        errors.push(where+(left?' 左手':' 右手')+' 草稿横向溢出或被老师签遮住');
    }
    trial.close();
    mount.classList.remove('kt-hand-left');
  }
  const edge = mount.querySelector('.bk-guide-roll').getBoundingClientRect();
  for (const panel of mount.querySelectorAll('.bk-roll-past,.bk-roll-current')) {
    const area = panel.getBoundingClientRect();
    for (const el of panel.querySelectorAll('.bk-lesson-title,.bk-lesson-caption,.bk-roll-notes>span,.bk-lesson-answer>span,.bk-lesson-answer>span>svg')) {
      const b = el.getBoundingClientRect();
      if (b.left < edge.left-2 || b.right > edge.right+2 || b.top < area.top-4 || b.bottom > area.bottom+4) {
        errors.push(where+' '+panel.className+' 示范越界 '+el.textContent);
        break;
      }
    }
  }
}

async function follow() {
  const {port1,port2} = new MessageChannel();
  const tick = () => new Promise(done => { port1.onmessage = done; port2.postMessage(0); });
  const errors = [];
  let count = 0, actions = 0;
  try {
    for (const {questions} of lessons) for (const {id,follow:script} of questions) {
      const starts = bookPlan(id).starts;
      for (const [i,start] of starts.entries()) {
        const where = innerWidth+' '+id+' 第 '+(i+1)+' 问';
        const frames = followFrames(id,start,script);
        let step = -1;
        render(h(LessonGuide,{ key:where, zone:id, start, voice, script, past:starts.slice(Math.max(0,i-1),i),
          onReview:noop, onProgress:()=>step++, onClose:()=>errors.push(where+' 意外关闭') }));
        for (const [k,frame] of frames.entries()) {
          const ready = () => step >= k && (!frame.demo || mount.querySelector('[data-demo="ready"]'));
          const until = performance.now()+1500;
          while (!ready() && performance.now() < until) await tick();
          const host = mount.querySelector('.bk-roll-current .bk-page-art');
          if (!ready() || step !== k || host?.getAttribute('aria-label') !== frame.speech) {
            errors.push(where+' 未进入第 '+(k+1)+' 帧');
            break;
          }
          count++;
          if (frame.demo) notes(where, errors);
          if (frame.action) {
            if (frame.phase==='multiply' && frame.picture.kind==='mathLesson' &&
                frame.picture.tool.kind==='longProduct' && frame.picture.tool.mode==='column') {
              const dot=host.querySelector('.bk-touch-origin'), hand=host.querySelector('.bk-touch-motion');
              if (!dot || getComputedStyle(dot).fill!=='none' || hand?.getBoundingClientRect().width)
                errors.push(where+' 乘法竖式的操作提示遮住了数字');
            }
            if (!gesture(host, frame.action, where+' 第 '+(k+1)+' 帧', errors)) {
              errors.push(where+' 第 '+(k+1)+' 帧的手势起点被挡住');
              break;
            }
            actions++;
          }
        }
        if (errors.length >= 10) return { count, actions, errors };
      }
    }
    return { count, actions, errors };
  } finally {
    render(null);
    port1.close();
    port2.close();
  }
}

window.mathScreen={install,measure,pictures,follow,paper};
