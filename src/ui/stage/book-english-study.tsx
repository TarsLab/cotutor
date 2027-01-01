/**
 * 课本旁可独立翻看的英语纸卡。选中和翻页是两次动作，停多久都留在当前页。
 * 只用已铺好的公开页和词框。关掉抽页即可在原位置点读或写画，不插入播放队列。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Geo } from './book-geometry.ts';
import { englishStudies, type EnglishStudy } from './english-kb2.ts';
import { Cabinet, Conversation, FishPond } from './english-paper-art.tsx';
import { EnglishOral } from './english-practice.tsx';
import './book-english-study.css';

type Scan = { canvas: HTMLCanvasElement; fullHeight: number };
type Study<K> = Extract<EnglishStudy, { kind: K }>;

function BookPicture({ study, scan, step, picked, select }: {
  study: Study<'point'>; scan: Scan; step: number; picked: number; select(i: number): void;
}) {
  const image = useRef<HTMLCanvasElement>(null);
  const [left, top, right, bottom] = study.crop, w = right - left, h = bottom - top;
  useLayoutEffect(() => {
    const target = image.current!, x = scan.canvas.width / 1000, y = scan.fullHeight / 1000;
    target.width = Math.round(w * x);
    target.height = Math.round(h * y);
    target.getContext('2d')?.drawImage(scan.canvas, left * x, top * y, w * x, h * y, 0, 0, target.width, target.height);
  }, [scan.canvas, scan.fullHeight, left, top, w, h]);
  return <div className="en-point">
    <div className="en-point-frame" style={{ '--aspect': w * scan.canvas.width / (h * scan.fullHeight) } as React.CSSProperties}>
      <canvas ref={image} aria-label="课本上的教室"/>
      {study.items.flatMap((item, i) => [item.picture, item.label].map(([x,y,r,b], j) =>
        <button type="button" aria-pressed={picked === i} key={item.text + j}
          aria-label={item.text + (j ? ' 单词' : ' 插图')} data-target={step === i ? '' : undefined}
          onClick={() => select(i)} style={{
            left: (x - left) * 100 / w + '%', top: (y - top) * 100 / h + '%',
            width: (r - x) * 100 / w + '%', height: (b - y) * 100 / h + '%',
          }}/>))}
    </div>
  </div>;
}

function cardCount(study: EnglishStudy) {
  switch (study.kind) {
    case 'practice': return study.cards.length;
    case 'talk': return study.lines.length;
    case 'point': return study.items.length;
    case 'sounds': return 3;
    case 'words': return study.words.length + 1;
  }
}

export function EnglishSheet({ study, scan, onClose }: {
  study: EnglishStudy; scan?: Scan; onClose?(): void;
}) {
  const [step, setStep] = useState(0), [seen, setSeen] = useState(0);
  const count = cardCount(study), last = step === count - 1;
  const flip = (to: number) => { setSeen(0); setStep(to); };
  const show = (i: number) => setSeen(old => old | (1 << i));
  const has = (i: number) => !!(seen & (1 << i));
  const all = (n: number) => seen === (1 << n) - 1;
  let prompt: string, hint: string, ready: boolean, scene: JSX.Element;
  switch (study.kind) {
    case 'practice': {
      const card = study.cards[step];
      prompt = card.question;
      // 翻过一次就能继续。盖回去再练时，提示和回答一起撤下。
      const open = seen === 1;
      ready = seen !== 0;
      hint = open ? '点一下示例，盖住再说一遍。' : '';
      scene = <EnglishOral card={card} open={open} toggle={() => setSeen(open ? 2 : 1)}/>;
      break;
    }
    case 'words': {
      const cards = last ? [...study.words].reverse() : [study.words[step]];
      ready = all(cards.length);
      prompt = last ? '哪一个是 bookcase？' : step ? '有柜门的这个呢？' : '这个书架用英语怎么说？';
      hint = ready ? '遮住单词，自己再说一遍。' : last ? '先指给老师看，再翻开两张词卡。' : '看图说一说，再点开词卡。';
      scene = <div className="en-cabinets">{cards.map((word, i) =>
        <button className="en-word" key={word} type="button" disabled={has(i)} onClick={() => show(i)}>
          <Cabinet closed={word === 'cupboard'}/>
          <span data-open={has(i)} lang={has(i) ? 'en' : 'zh'}>{has(i) ? word : '翻开词卡'}</span>
        </button>
      )}</div>;
      break;
    }
    case 'sounds': {
      const { parts, examples } = study;
      const cards = last ? examples : step ? ['fish'] : parts;
      ready = all(cards.length);
      prompt = last ? '找找相同的短音' : step ? '把三块拼到一起' : '从左到右，拼一拼';
      hint = last ? '点每个词，找出发相同短音的字母。' : step ? '试着读完整个词，再点一下。' : '一块一块读，把 sh 放在一起。';
      scene = <div className="en-pond">
        <FishPond six={last}/>
        <div className="en-pieces" data-many={last} lang="en">
          {cards.map((word, i) =>
            <button key={word} type="button" disabled={has(i) || (!last && i > 0 && !has(i - 1))} data-open={has(i)}
              onClick={() => show(i)}>
              {step === 1 && !has(i) ? parts.map(part => <span className="en-piece" key={part}>{part}</span>)
                : step && has(i) ? word.split(/(i)/).map((s, j) => s === 'i' ? <mark key={j}>{s}</mark> : s) : word}
            </button>)}
        </div>
      </div>;
      break;
    }
    case 'talk': {
      const answering = step % 2 === 1;
      ready = true;
      prompt = answering ? '她是怎么回答的？' : step ? '轮到你说年龄了' : '轮到你说名字了';
      hint = answering ? '换成自己的回答，再说一遍。' : '先替小伙伴回答，再点继续。';
      const question = study.lines[answering ? step - 1 : step], reply = answering ? study.lines[step] : undefined;
      scene = <div className="en-talk" lang="en">
        <div className="en-lines" aria-hidden="true"><span>{question}</span>{reply && <span>{reply}</span>}</div>
        <Conversation question={question} reply={reply}/>
      </div>;
      break;
    }
    case 'point': {
      ready = seen === step + 1;
      prompt = 'Point to the ' + study.items[step].text + '.';
      hint = ready ? '看看图和单词，试着读一读。' : '点一点课本里的图或单词。';
      scene = scan ? <BookPicture study={study} scan={scan} step={step} picked={seen - 1} select={i => setSeen(i + 1)}/> : <></>;
    }
  }
  return <section className="en-study" aria-label={study.title} data-kind={study.kind} data-step={step}>
    <header>
      {onClose && <button type="button" className="en-back" onClick={onClose}>收起</button>}
      <strong>{study.title}</strong>
      <span className="en-step" aria-label={`第 ${step + 1} 步，共 ${count} 步`}>{step + 1} / {count}</span>
    </header>
    <div className="en-body">
      <div className="en-prompt" aria-live="polite" lang={/^[A-Za-z]/.test(prompt) ? 'en' : 'zh'}>{prompt}</div>
      <div className="en-scene" key={step}>{scene}</div>
      <div className="en-hint">{hint}</div>
    </div>
    <footer>
      <button type="button" className="en-prev" onClick={() => flip(step - 1)} disabled={!step}>上一步</button>
      <div className="en-progress" aria-hidden="true">{Array.from({ length: count }, (_, i) =>
        <i key={i} data-step={i === step ? 'here' : i < step ? 'past' : ''}/>)}</div>
      <button type="button" className="en-next" disabled={!ready} onClick={() => flip(last ? 0 : step + 1)}>
        {last ? '再来一次' : '继续'}
      </button>
    </footer>
  </section>;
}

/** 标记跟纸滚动，跟学页面固定在视窗中。弹出和收起都不移动原书。 */
export function EnglishActivities({ geo, host, fingerprint, onOpen, onFocus }: {
  geo: Geo; host: HTMLDivElement; fingerprint?: string; onOpen(): void; onFocus(active: boolean): void;
}) {
  const studies = useMemo(() => englishStudies(fingerprint, geo.zones ?? []), [fingerprint, geo.zones]);
  const [open, setOpen] = useState<EnglishStudy>();
  const dialog = useRef<HTMLDialogElement>(null);
  const focus = useRef(onFocus);
  focus.current = onFocus;
  useEffect(() => {
    if (!open) return;
    const notify = focus.current, d = dialog.current!;
    notify(true);
    if (d.showModal) d.showModal();
    else d.setAttribute('open', '');
    return () => { notify(false); d.close?.(); };
  }, [open]);
  return <>
    {createPortal(studies.map(study => {
      const sheet = geo.sheets.find(s => s.n === study.page);
      if (!sheet || !geo.drawn.has(study.page)) return null;
      return <button type="button" key={study.page + study.kind} className="en-mark" aria-label={study.title}
        style={{ left: study.at[0], top: sheet.top + sheet.h * sheet.s * study.at[1] / 1000 }}
        onClick={() => { onOpen(); setOpen(study); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4Q7 2 12 6Q17 2 22 4V20Q17 18 12 22Q7 18 2 20Z" fill="#fff9df"/>
          <path d="M12 6V22" stroke="#73b2a7" strokeWidth="2"/></svg>{study.mark}
      </button>;
    }), host)}
    {open && <dialog className="en-dialog" ref={dialog} aria-label={open.title} onCancel={() => setOpen(undefined)}>
      <EnglishSheet study={open} onClose={() => setOpen(undefined)}
        scan={open.kind === 'point' ? scanOf(geo, open.page) : undefined}/>
    </dialog>}
  </>;
}

function scanOf(geo: Geo, page: number): Scan {
  const canvas = geo.base.get(page)!, sheet = geo.sheets.find(s => s.n === page)!;
  // 纸面可能切掉了页脚。分块始终相对完整原页，不能用裁过的画布高度算 y。
  return { canvas, fullHeight: canvas.width * sheet.h / sheet.w };
}
