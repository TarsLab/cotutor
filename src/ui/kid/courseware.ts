/**
 * 内联进 kid-page。课件夹沿用首页的格与角签，目录只列服务端允许的原页号。
 * 看课件不另开舞台，选好后接回同一个话题；相册借用发照片屏上的裁剪与旋转。
 */
export const COURSE_CSS = String.raw`
  .cw-art { position:absolute; inset:7% 4% 3%; border-radius:8% 8% 6% 6%; background:linear-gradient(120deg,#dfb369,#b47c38); box-shadow:0 4px #ad7439,0 8px 14px #75480c32,inset 0 0 0 1px #a1723c55; }
  .cw-art:before {content:"";position:absolute;left:0;top:-8%;width:44%;height:18%;border-radius:12px 15px 0 0;background:linear-gradient(#efc982,#daaa5c);box-shadow:inset 0 2px #ffe8b7}
  .cw-art img {position:absolute;width:48%;height:81%;left:28%;top:-3%;object-fit:cover;object-position:top;background:white;border:3px solid white;box-shadow:0 1px 6px #41290d40;transform:rotate(4deg)}
  .cw-art img:first-child {left:8%;transform:rotate(-9deg)}.cw-art img:nth-child(2){left:44%;transform:rotate(10deg)}
  .cw-art:after {content:"";position:absolute;inset:32% -2% 0;border-radius:7% 7% 8% 8%;background:linear-gradient(110deg,#fff2ca,#fffefa) 19% 40%/35% 14% no-repeat,linear-gradient(115deg,#f8d99e,#f0c784 60%,#e6b56a);
    box-shadow:inset 0 2px #ffedcc,inset 0 -2px #d89f55,0 3px #ba813a,0 -2px 6px #90551546;transform:skewX(-3deg)}
  .cw-layer {position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;background:var(--ctl-desk);padding:env(safe-area-inset-top) max(16px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(16px,env(safe-area-inset-left));color:var(--ctl-ink)}
  .cw-layer[hidden],#cw-all[hidden],#ps-t-pen[hidden]{display:none!important}
  .cw-layer button,#cw-all {font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .cw-bar {display:flex;align-items:center;gap:12px;padding:18px 2%;max-width:1300px;width:100%;box-sizing:border-box;margin:auto;flex:none}
  #cw-folder {padding:var(--back-top) calc(env(safe-area-inset-right) + 16px) env(safe-area-inset-bottom) var(--back-left)}
  #cw-folder .cw-bar {max-width:none;padding:0 0 16px;border-bottom:1px solid #d3c5ac;box-shadow:0 1px #fff9}
  .cw-bar .av {border-radius:50%;box-shadow:0 0 0 3px var(--ctl-paper),0 3px 0 3px #d5cbb7,0 5px 10px #583a1926}
  .cw-bar .av {width:44px;height:44px}.cw-bar .av .ring{display:none}.cw-bar .av .face{inset:0;width:100%;height:100%}
  .cw-bar strong {font-size:24px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cw-bar button,#cw-all {display:inline-flex;align-items:center;justify-content:center;background:var(--ctl-paper);height:44px;border-radius:24px;padding:0 19px;box-shadow:var(--ctl-stack);font-size:17px;font-weight:600;white-space:nowrap}
  .cw-bar .cw-primary {background:var(--sc);color:white;box-shadow:var(--ctl-key)}
  .cw-bar button:disabled{opacity:.38}
  .cw-bar button:not(:disabled):active,#cw-all:active{filter:brightness(.94)}
  .cw-list {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:32px 30px;padding:22px 4% 60px;width:100%;max-width:1300px;box-sizing:border-box;margin:auto;min-height:0;flex:1;align-content:start;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
  .cw-list button {position:relative;background:none;display:block;padding:0;min-width:0;text-align:left}
  /* 封面保持正放，课件名贴在下沿空白处，不盖在原页上。 */
  .cw-list img,.cw-list .cw-add {display:block;box-sizing:border-box;width:100%;aspect-ratio:3/4;object-fit:contain;object-position:top;background:#fff;border-radius:9px}
  .cw-list img {border:5px solid var(--ctl-paper);box-shadow:0 0 0 1px #dbcdb6,0 3px #e0d5c0,0 5px #fffdf6,0 6px #cbbda5,0 9px 14px #583a1921}
  #cw-folder .cw-list button[data-course] {align-self:start}
  #cw-folder .cw-list img {object-position:center}
  .cw-label {display:flex;flex-direction:column;max-width:100%;width:fit-content;box-sizing:border-box;
    margin:14px auto 0;background:var(--ctl-paper);padding:6px 13px;border-radius:5px 12px 12px 5px;box-shadow:0 2px #d9cdb5,0 4px 7px #3625081a;border-left:5px solid var(--sc);font-size:18px;font-weight:650}
  .cw-label span,.cw-label small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cw-label small{font-size:14px;color:var(--sc);margin-top:3px}
  .cw-list .cw-add {align-self:start;text-align:center;box-shadow:inset 0 2px 6px #52452e16,0 1px #fff;border:2px dashed #ada68f;background:#fffdf774;color:var(--ctl-pine);font-size:19px;font-weight:600}
  .cw-add b{display:block;width:54px;margin:0 auto 14px;background:var(--ctl-mint);border-radius:50%;box-shadow:var(--ctl-stack);font:300 38px/54px system-ui}.cw-list button:active{filter:brightness(.93)}
  #cw-dir{z-index:45}.cw-pages {grid-template-columns:repeat(6,minmax(0,1fr));gap:22px 18px;padding:10px 2% 50px}
  .cw-pages button{text-align:center;color:var(--ctl-ink);font-size:17px}
  .cw-pages img{object-position:center;margin-bottom:10px;border:3px solid transparent}
  .cw-pages [aria-current] img,.cw-pages [aria-pressed=true] img{border-color:var(--sc)}.cw-pages [aria-current]{color:var(--sc);font-weight:bold}
  .cw-pages [aria-pressed]:after {content:"";position:absolute;right:7px;top:7px;background:white;box-shadow:0 2px 4px #173e4b38;border:2px solid #bcb5a9;border-radius:50%;width:26px;height:26px;color:white;font:700 18px/26px system-ui}
  .cw-pages [aria-pressed=true]:after{content:"✓";background:var(--sc);border-color:var(--sc)}.cw-pages [aria-pressed=false] img{opacity:.48}
  #cw-all{font-size:15px;height:40px;flex:none;color:var(--sc);padding:0 14px}
  #stage.cw-reading #st-ttl {display:flex;align-items:center}.cw-name{min-width:0;overflow:hidden;text-overflow:ellipsis}#st-ttl .cw-num{white-space:nowrap;flex:none;font-size:15px}
  @media (orientation:portrait){#cw-folder .cw-list{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media(max-width:680px){.cw-layer{padding-inline:12px}.cw-bar{gap:7px;padding:14px 0}.cw-bar strong{font-size:18px}.cw-bar button{font-size:15px;padding:0 12px}#cw-folder .cw-bar{padding-bottom:12px}.cw-list,#cw-folder .cw-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 16px;padding-inline:5px}.cw-label,.cw-list .cw-add{font-size:16px}.cw-pages{grid-template-columns:repeat(3,minmax(0,1fr));gap:15px 10px}.cw-pages [aria-pressed]:after{width:22px;height:22px;line-height:22px}
    #stage.bp.cw-reading .top{gap:6px;flex-wrap:wrap}#stage.bp.bk.cw-reading #st-nav.on{flex:1 1 0}#stage.bp.bk.cw-reading:has(#cw-all:not([hidden])) #st-nav.on{flex:1 0 calc(100% - 86px)}#stage.bp.bk.cw-reading:has(#cw-all:not([hidden])) #cw-all{margin-left:76px}#stage.bp.bk.cw-reading #st-ttl:not(:empty){font-size:15px;padding-inline:9px}#stage.bp.bk.cw-reading #st-toc:not([hidden]){padding-inline:10px}#stage.cw-reading #st-toc svg{display:none}#cw-all{font-size:13px;padding-inline:10px}#st-ttl .cw-num{font-size:14px}
  }
`;

export const COURSE_JS = String.raw`
  const CW = { owner:null, signature:'', pages:[], base:null, n:null, busy:false, ticket:0 };
  const cwButton = (label,click,cls='') => h('button',{type:'button',class:cls,on:{click}},label);
  const cwLayer = id => {
    const el = h('section',{id,class:'cw-layer',hidden:true}, h('div',{class:'cw-bar'}),h('div',{class:'cw-list'+(id==='cw-dir'?' cw-pages':'')}));
    document.body.append(el);return el;
  };
  const cwFolder = cwLayer('cw-folder'), cwDir = cwLayer('cw-dir');
  const cwAll = cwButton('',()=>cwPick(CW.pages)); cwAll.id='cw-all'; cwAll.hidden=true; $('#st-toc').before(cwAll);
  const cwPage = () => LS.l && lessonPage(LS.l)?.kind === 'courseware' ? lessonPage(LS.l) : null;
  const cwClose = () => {
    CW.owner=null;CW.signature='';cwFolder.hidden=true;$('.cw-list',cwFolder).replaceChildren();$('#home').inert=!!S.tutor || REEL;
  };
  const cwBack = backCapsule(cwClose, 'cw-back');
  const cwEnter = (t,b) => { if (!b) return; cwClose(); pickButton(t,b); };
  const cwOpen = name => {
    if (PREVIEW || REEL || S.tutor) return;
    const t = S.home?.tutors.find(t=>t.name===name), page = S.home?.pages.find(p=>p.tutor===name);
    const books = page?.buttons.filter(b=>b.courseware) || [];
    if (!t || !books.length && !page?.album) {cwClose();return;}
    const sig=JSON.stringify([name,books,page.album,t.display,t.color]);
    if (sig===CW.signature) return;
    CW.signature=sig;CW.owner=name;cwFolder.hidden=false;$('#home').inert=true;
    cwFolder.style.setProperty('--sc',colorOf(t));
    cwBack.set(t);
    $('.cw-bar',cwFolder).replaceChildren(cwBack.el,avatarEl(t),h('strong',{},t.display+'的课件夹'));
    const list=$('.cw-list',cwFolder);
    list.replaceChildren(...books.map(b=>h('button',{type:'button','data-course':b.courseware,on:{click:()=>cwEnter(t,b)}},
      h('img',{alt:'',src:b.cover.image,loading:'lazy',decoding:'async'}),h('span',{class:'cw-label'},h('span',{},b.label),b.live && h('small',{},'接着 · '+b.live.lesson)))));
    if (page.album) {
      const add=cwButton('',()=>{
        const picker=h('input',{type:'file',accept:'image/*',multiple:true});
        picker.onchange=()=>psOpen(Array.from(picker.files).filter(f=>f.type.startsWith('image/')),t);
        picker.click();
      },'cw-add');
      add.append(h('b',{'aria-hidden':true},'＋'),'从相册加');list.append(add);
    }
  };
  // 空夹子用小档，别在首页上盖过课本
  const cwEntry = (t,books,album) => ({id:'extra/courseware',tier:'中',shape:'常横',stamp:JSON.stringify([books,album,t.mark]),make:()=>{
    const live=books.find(b=>b.live);
    const art=h('span',{class:'cw-art'},books.slice(0,3).reverse().map(b=>h('img',{alt:'',src:b.cover.image,decoding:'async'})));
    return h('button',{class:'bt bt-act bt-cover home-courseware',title:'课件',type:'button','data-bid':'courseware',on:{click:()=>cwOpen(t.name)}},homeFace(art),homeCaption('课件',live,live?.label));
  }});
  const cwTitle = p => {
    if (!p) return;
    const n=CW.n || p.sheets[0].n;
    $('#st-ttl').replaceChildren(h('span',{class:'cw-name'},p.title),h('span',{class:'cw-num'},' · 第 '+n+' 页'));
    cwAll.hidden = REEL || p.sheets.length >= CW.pages.length;
    cwAll.style.setProperty('--sc',tutorColor());
    cwAll.textContent='只看 '+p.sheets.length+' 页 · 看全部';
  };
  const cwHide = () => {cwDir.hidden=true;$('.cw-list',cwDir).replaceChildren();};
  const cwReset = () => {CW.base=null;CW.pages=[];CW.n=null;CW.ticket++;CW.busy=false;cwAll.hidden=true;cwHide();};
  const cwShow = p => {
    const on=p?.kind==='courseware';
    $('#stage').classList.toggle('cw-reading',on);
    if (on) $('#st-x').setAttribute('aria-label','回课件夹');
    else if (CW.base) backTint($('#st-x'),S.tutor);
    if (!on) { if (CW.base) cwReset(); return; }
    if (CW.base!==p.id) {
      CW.base=p.id;CW.n=null;
      if (!REEL) void cwSync(true);
    }
    cwTitle(p);
  };
  const cwApply = state => {
    if (state.same) return;
    if (!state.lesson) {cwHide();closeTutor();return;}
    CW.pages=state.pages;
    if (state.lesson.at!==LS.l?.at) {
      cwHide(); stageClosed(); cvGhost(true); silence();
      $('#cv-cap').textContent=''; CV.sent.clear(); LS.paper=null;
      S.sections=[]; S.day=null; BP.go=null; CW.base=state.lesson.at; CW.n=null;
      // 与旧页有关的语音和临时讲稿也在这里停下，话题编号不变。
      liveOpen({ thread:S.thread, base:'courseware' });
      lsStart(state.lesson);
      loadDay();
    } else cwTitle(cwPage());
  };
  const cwSync = async (force=false,pages=null) => {
    const p=cwPage();
    if (!p || REEL || !S.thread || CW.busy && !pages) return;
    const ticket=++CW.ticket, args={tutor:p.tutor,date:S.date,thread:S.thread};
    CW.busy=true;
    try {
      const state=pages ? await api('POST','/api/kid/courseware/select',{...args,base:p.id,pages})
        : await api('GET','/api/kid/courseware/state?'+new URLSearchParams({...args,...(!force && CW.pages.length ? {base:p.id}:{})}));
      if (ticket===CW.ticket && cwPage()?.id===p.id) cwApply(state);
    } catch(e) {if (ticket===CW.ticket && e.status===404) closeTutor();}
    finally {if (ticket===CW.ticket) CW.busy=false;}
  };
  const cwPick = async pages => {
    if (!pages.length) return;
    await cwSync(true,pages);
    cwHide();
  };
  if (!REEL && !PREVIEW) setInterval(()=>{if(CW.base && !document.hidden) void cwSync();},1200);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden && CW.base) void cwSync(true);});
  const cwDirectory = (select=false) => {
    const p=cwPage(); if (!p || !CW.pages.length || REEL) return;
    const chosen=new Set(p.sheets.map(s=>s.n));
    cwDir.hidden=false;cwDir.style.setProperty('--sc',tutorColor());
    const bar=$('.cw-bar',cwDir), grid=$('.cw-list',cwDir);
    const done=cwButton('',()=>cwPick([...chosen]),'cw-primary');
    const count=()=>{done.disabled=!chosen.size;done.textContent=chosen.size?'看这 '+chosen.size+' 页':'看这几页';};
    const title=h('strong',{},select?'只看几页':p.title);
    bar.replaceChildren(title,...(select?[cwButton('算了',cwHide),done]:[cwButton('只看几页',()=>cwDirectory(true),'cw-primary'),cwButton('关上',cwHide)]));
    const numbers=select?CW.pages:p.sheets.map(s=>s.n);
    grid.replaceChildren(...numbers.map(n=>{
      const b=cwButton('',()=>{
        if (select) {
          if (chosen.has(n)) chosen.delete(n);else chosen.add(n);
          b.setAttribute('aria-pressed',String(chosen.has(n)));count();return;
        }
        BP.go={day:String(n),n:(BP.go?.n || 0)+1};cwHide();lsShow();
      });
      if (select) b.setAttribute('aria-pressed',String(chosen.has(n)));
      else if (n===CW.n) b.setAttribute('aria-current','page');
      b.setAttribute('aria-label','第 '+n+' 页');
      b.append(h('img',{alt:'',loading:'lazy',decoding:'async',src:'/api/kid/courseware/thumb?'+new URLSearchParams({tutor:p.tutor,id:p.src,p:n,v:p.revision})}),String(n));
      return b;
    }));count();
    const current=grid.children[numbers.indexOf(CW.n)];
    if(current) current.scrollIntoView({block:'nearest'});
  };
  const cwPut = async () => {
    const t=PS.owner;PS.busy=true;psUi();
    try {
      const data=new FormData();data.set('tutor',t.name);data.set('key',PS.key);
      for (const [i,it] of PS.items.entries()) {
        const blob=await (await fetch(await psExport(it))).blob();
        data.append('files',blob,(i+1)+'.jpg');
      }
      const res=await fetch('/api/kid/courseware/upload',{method:'POST',body:data});
      if (!res.ok) return;
      const {id}=await res.json();await loadHome();
      const b=S.home.pages.find(p=>p.tutor===t.name)?.buttons.find(b=>b.courseware===id);
      if (b && PS.owner===t) {psClose();cwEnter(t,b);}
    } catch {} finally {if (PS.owner===t) {PS.busy=false;psUi();}}
  };
`;
