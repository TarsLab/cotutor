/**
 * 整册数学答卷的浏览器探针。用与舞台相同的题号、铅笔、作答区和教具，按页测中心是否互相挡住。
 * 本地用白画布提供裁图所需的尺寸，书中图片内容须另对原件复查。
 */
import { createElement as h } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { bindBookActivities, bookPlan } from '../src/schema/book-activity.ts';
import { paperFieldIds } from '../src/schema/book-operations.ts';
import { pageGroups, pageParts } from '../src/schema/book-squares.ts';
import { PageMarks } from '../src/ui/stage/book-practice-page.tsx';
import { pageGrades } from '../src/ui/stage/book-square-grade.ts';
import '../src/ui/stage/book-page-pad.css';
import '../src/ui/stage/book-paper.css';
import { HandInPaperSchema } from '../src/schema/lesson.ts';
import { capturePaper } from '../src/ui/stage/book-hand-in.ts';
import { BookResources } from '../src/ui/stage/book-resources.tsx';
import { LessonPaper } from '../src/ui/stage/book-lesson-paper.tsx';
import { preloadMathPaper } from '../src/ui/stage/book-lesson-modules.ts';

const mount = document.getElementById('book'), root = createRoot(mount);
const render = node => flushSync(() => root.render(node));
const crop = document.createElement('canvas');
const sy = Math.SQRT2;
crop.width = 1000; crop.height = Math.round(crop.width*sy);
let lessons, grades, files;
const preview = approved => async ({id, known, mode, slot, start}) => {
  if (approved && (mode!=='answer' || slot!=='answer' || approved[start]!==id)) throw Error('该行未授权 '+id);
  const file = files?.[id];
  if (!file) throw Error('没有公开脚本 ' + id);
  return known === file.sha256 ? { bytes: file.bytes, sha256: known } : file;
};
async function install(data) {
  await preloadMathPaper();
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

// 口诀表等宽表只在行内横滚，不能用屏外单元格的最右端代替可见边缘。
// 若题面往左伸出滚动起点，孩子无法再往左滑，仍须按遮挡报告。
function inMargin(el, left, side) {
  const r=el.getBoundingClientRect();
  if (!r.width) return false;
  if (!left) return r.left<side;
  if (innerWidth-r.right>=side) return false;
  for (let p=el.parentElement; p && !p.matches('.bk-math-paper'); p=p.parentElement) {
    if (p.scrollWidth>p.clientWidth && ['auto','scroll'].includes(getComputedStyle(p).overflowX)
        && innerWidth-p.getBoundingClientRect().right>=side) return false;
  }
  return true;
}

async function paper({id:zone,sizes,approved},errors,handIn) {
  const plan = bookPlan(zone);
  if (!plan.groups.length) return 0;
  const groups = pageGroups(zone).map(g=>g.map(k=>plan.page+'.'+k));
  const cells = new Map(groups.flat().map(id=>[id,{ id, kind:'blank', box:[20,50,70,80] }]));
  const view=h(LessonPaper,{key:zone,zone,groups,cells,grade:grades[zone],sy,crop,browse:true,start:groups[0][0],sizes});
  render(files ? h(BookResources,{preview:preview(approved)},view) : view);
  const expected=plan.paper?.rows.length ?? plan.parts.filter(p=>p.sheet.id).length;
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
  // 原笔操作有的只交记录，有的共用一幅交卷图。按真实交卷流程检查应拍摄的格。
  const ids=plan.paper ? paperFieldIds(zone,groups) : groups.flat();
  for (const cell of ids??[]) if (!marked.has(cell)) errors.push(zone+' 缺少作答位置 '+cell);
  // 交卷图还会跳过导航栏。DOM 里能找到的格子也得进图，整题每格有且仅有一个位置。
  if (handIn && ids) try {
    const {fields}=HandInPaperSchema.parse(capturePaper(paper,ids));
    if (fields.length!==ids.length || new Set(fields.map(f=>f.box.join(','))).size!==ids.length)
      errors.push(zone+' 交卷图中作答框缺失或重合');
  } catch (e) { errors.push(zone+' '+e.message); }
  for (const left of [false,true]) {
    mount.classList.toggle('kt-hand-left',left);
    const prefix=zone+' '+innerWidth+' '+(left?'左手':'右手');
    if (container.scrollWidth>container.clientWidth+2) errors.push(prefix+' 答卷溢出 '+(container.scrollWidth-container.clientWidth));
    // 头像和交卷键固定在舞台的页边。滚动后每行都可能经过它们，纯文字题干也要留出这一列。
    const side=innerWidth<=640||innerHeight<=465?86:110;
    for(const el of paper.querySelectorAll('.bk-math-paper :is(button,.bk-blank-target,th,td,.bk-math-prompt)')){
      if(inMargin(el,left,side)){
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

// 单文件讲稿没有独立脚本，只检查原页入口。整册答卷由制稿仓带上经核验的脚本逐卷检查。
function measure() {
  const errors=[];
  let count=0;
  for (const { page,questions } of lessons) count+=markers(page,questions,errors);
  render(null);
  return {count,errors};
}

window.mathScreen={install,measure,paper};
