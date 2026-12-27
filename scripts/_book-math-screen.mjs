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
import { LessonIllustration } from '../src/ui/stage/book-lesson-picture.tsx';
import '../src/ui/stage/book-page-pad.css';
import '../src/ui/stage/book-paper.css';
import { LessonPaper } from '../src/ui/stage/book-lesson-paper.tsx';

const mount = document.getElementById('book'), root = createRoot(mount);
const render = node => flushSync(() => root.render(node));
const crop = document.createElement('canvas');
const sy = Math.SQRT2;
crop.width = 1000; crop.height = Math.round(crop.width*sy);
let lessons, grades;
function install(data) {
  lessons = data.lessons;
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
      return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height,
        label:(el.dataset.zone??'行'+el.dataset.row)+el.className};
    });
    for (const [i,a] of list.entries()) for (const b of list.slice(i+1)) {
      // 题号和铅笔为圆形，选行按钮是矩形。后画的按钮不能挡住前一按钮中心。
      const x=Math.abs(a.x-b.x),y=Math.abs(a.y-b.y);
      const blocked=b.w===b.h ? Math.hypot(x,y)<b.w/2 : x<b.w/2 && y<b.h/2;
      if (blocked) errors.push(innerWidth+' '+(left?'左手':'右手')+' '+a.label+' 被 '+b.label+' 挡住');
    }
  }
  mount.classList.remove('kt-hand-left');
  return buttons.length;
}

function paper({id:zone,sizes},errors) {
  const plan = bookPlan(zone);
  if (!plan.groups.length) return 0;
  const groups = plan.groups.map(g=>g.map(k=>plan.page+'.'+k));
  const cells = new Map(groups.flat().map(id=>[id,{ id, kind:'blank', box:[20,50,70,80] }]));
  render(h(LessonPaper,{key:zone,zone,groups,cells,grade:grades[zone],sy,crop,browse:true,start:groups[0][0],sizes}));
  const paper=mount.querySelector('.bk-lesson-paper'), container=paper.querySelector('.bk-lesson-question');
  const marked=new Set([...paper.querySelectorAll('[data-cell],[data-paper-cell]')].map(el=>el.dataset.cell??el.dataset.paperCell));
  for (const cell of cells.keys()) if (!marked.has(cell)) errors.push(zone+' 缺少作答位置 '+cell);
  for (const left of [false,true]) {
    mount.classList.toggle('kt-hand-left',left);
    const prefix=zone+' '+innerWidth+' '+(left?'左手':'右手');
    if (container.scrollWidth>container.clientWidth+2) errors.push(prefix+' 答卷溢出 '+(container.scrollWidth-container.clientWidth));
    const b=paper.querySelector('.bk-lesson-heading').getBoundingClientRect();
    const close=paper.querySelector('.bk-page-close').getBoundingClientRect();
    const title=paper.querySelector('.bk-paper-number').getBoundingClientRect();
    if (b.width>innerWidth+2 || (close.right>title.left && close.left<title.right &&
      close.bottom>title.top && close.top<title.bottom)) errors.push(prefix+' 题签与返回按钮重叠');
  }
  mount.classList.remove('kt-hand-left');
  return 1;
}

function measure() {
  const errors=[];
  let count=0,papers=0;
  for (const { page,questions } of lessons) {
    count+=markers(page,questions,errors);
    for (const q of questions) papers+=paper(q,errors);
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
      const box=svg.getBoundingClientRect();
      for (const el of svg.querySelectorAll('text')) {
        const b=el.getBoundingClientRect();
        if (b.width>0 && (b.left<box.left-2 || b.top<box.top-2 || b.right>box.right+2 || b.bottom>box.bottom+2))
          errors.push(svg.dataset.step+' 画外文字 '+el.textContent);
      }
    }
  }
  render(null);
  return {count,errors};
}

window.mathScreen={install,measure,pictures};
