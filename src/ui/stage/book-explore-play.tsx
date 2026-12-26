/**
 * 两人共用屏幕的翻卡和转盘。操作直接存进本题记录，重排卡片不重新发牌。
 * 转盘先给两人看顺序与次数，按需展开总数，留出自己算和解释的机会。
 */
import { useEffect, useRef, useState } from 'react';
import { flipCard, hand, placeCard, readCards, readSpins, saveCards, spinRecord, spinValues,
  tableValues } from '../../schema/book-explore-play.ts';
import './book-explore-play.css';

type Props = { saved: string; save(s: string): void };
const players = ['小树', '小鱼'];

function Cards({ saved, save }: Props) {
  const game = readCards(saved);
  const count = game.turned.length;
  const ready = game.rows.every(row => row.length === 4);
  return <div className="bk-play-cards">
    <strong aria-live="polite">{count < 8 ? '请' + players[Math.floor(count / 4)] + '翻第' + (count % 4 + 1) + '张牌' :
      ready ? '谁的数大？从哪一位看出来的？' : '点手里的牌，从千位开始摆。千位不能放零。'}</strong>
    <div className="bk-card-deck" aria-label="桌上的牌" role="group">
      {Array.from({ length: 10 }, (_, i) => {
        const at = game.turned.indexOf(String(i));
        return <button key={i} type="button" disabled={at >= 0 || count === 8} data-flip={i}
          data-who={at < 0 ? undefined : Math.floor(at / 4)}
          aria-label={at < 0 ? '翻第' + (i + 1) + '张' : '已交给' + players[Math.floor(at / 4)]}
          onClick={() => save(saveCards(flipCard(game, i)))}>{at < 0 ? '？' : game.deck[i]}</button>;
      })}
    </div>
    <div className="bk-card-players">
      {([0, 1] as const).map(p => {
        const held = hand(game, p), row = game.rows[p];
        return <div key={p} className="bk-hand" data-who={p} data-held={held} data-row={row}>
          <b>{players[p]} · 翻到 {held.length} 张</b>
          <div className="bk-play-row">{Array.from({ length: 4 }, (_, i) => {
            const d = held[i];
            return <button type="button" key={i} data-digit={d}
              disabled={held.length < 4 || !row && d === '0' || row.includes(d)}
              aria-label={d ? '摆' + d : '等着翻牌'} data-placed={d && row.includes(d)}
              onClick={() => save(saveCards(placeCard(game, p, d)))}>{d}</button>;
          })}</div>
          <div className="bk-play-row">{[...'千百十个'].map((mark, i) =>
            <button type="button" key={mark} data-take={mark} disabled={!row[i]}
              aria-label={row[i] ? '拿回' + row[i] : mark + '位'}
              onClick={() => save(saveCards(placeCard(game, p, row[i])))}>{row[i] || mark}</button>)}</div>
        </div>;
      })}
    </div>
    <span>点摆好的牌就能拿回来，再试另一种摆法。</span>
  </div>;
}

function Spinner({ saved, save, lock }: Props & { lock(v: boolean): void }) {
  const spins = readSpins(saved);
  const [show, reveal] = useState(false);
  const [turning, setTurning] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const n = spins.length, last = Number(spins.at(-1) ?? 0);
  // 顺时针从正上方量角。重复落在同一格也要走满两圈。
  const angle = (n * 720) + 45 + last * 90;
  const visible = turning ? spins.slice(0, -1) : spins;
  const spin = () => {
    if (timer.current !== undefined || n >= 20) return;
    if (!n) reveal(false);
    const next = String(Math.floor(Math.random() * 4));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lock(true);
      setTurning(true);
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        setTurning(false);
        lock(false);
      }, 850);
    }
    save(spins + next);
  };
  return <div className="bk-play-spinner">
    <div className="bk-turn">
      <svg viewBox="-112 -112 224 224" aria-label="四格转盘" role="img">
        {['#bae6da', '#ffdfa8', '#bcdffa', '#e5d4f4'].map((color, i) =>
          <path key={i} d="M0,0V-104A104,104 0 0 1 104,0Z" fill={color} stroke="white"
            strokeWidth="2" transform={'rotate(' + i * 90 + ')'}/>)}
        <circle r="106" fill="none" stroke="#497980" strokeWidth="3"/>
        {spinValues.map((v, i) => <text key={v} textAnchor="middle" x={i < 2 ? 49 : -49}
          y={i === 1 || i === 2 ? 62 : -46} fontSize="19" fontWeight="700" fill="#163f4e">{v}</text>)}
        <path className="bk-spinner-arrow" d="M0,-52L11,-30H5V10H-5V-30H-11Z"
          fill="#b73250" stroke="#fff" strokeWidth="1.5" style={{ transform: 'rotate(' + angle + 'deg)' }}/>
        <circle r="6" fill="#74223a"/>
      </svg>
      <button type="button" data-spin={visible} aria-live="polite" disabled={turning || n >= 20} onClick={spin}>
        {turning ? '转一转…' : n === 20 ? '两人各转了十次' : players[Math.floor(n / 10)] + '转第' + (n % 10 + 1) + '次'}</button>
    </div>
    <div className="bk-turn-tables">
      {players.map((player, i) => {
        const row = spinRecord(visible, i);
        return <div key={i} data-who={i} className="bk-spin-player">
          <b>{player} · {row.values.length} 次</b>
          <div>{row.values.map((v, j) => <span key={j}>{v}</span>)}</div>
          <table aria-label={player + '的记录'}>
            <thead><tr><th>指到</th>{tableValues.map(v => <th key={v}>{v}</th>)}</tr></thead>
            <tbody><tr><th>次数</th>{row.counts.map((n, j) => <td key={j}>{n}</td>)}</tr></tbody>
          </table>
          {show && <output>和是 {row.sum}</output>}
        </div>;
      })}
      {visible.length === 20 && <button type="button" onClick={() => reveal(!show)}>{show ? '藏起和' : '算好后看和'}</button>}
    </div>
  </div>;
}

export function Play({ kind, saved, save, lock, busy }: Props & {
  kind: 'cards' | 'spinner'; lock(v: boolean): void; busy: boolean;
}) {
  const [confirm, ask] = useState(false);
  return <div className="bk-play" data-play={kind}>
    {kind === 'cards' ? <Cards saved={saved} save={save}/> : <Spinner saved={saved} save={save} lock={lock}/>}
    <div className="bk-play-again">
      {confirm ? <>
        <span>换一局会清掉这局的{kind === 'cards' ? '牌' : '转盘记录'}。</span>
        <button type="button" disabled={busy} onClick={() => ask(false)}>接着玩</button>
        <button type="button" disabled={busy} onClick={() => { save(''); ask(false); }}>换一局</button>
      </> : <button type="button" disabled={!saved || busy} onClick={() => ask(true)}>再来一局</button>}
    </div>
  </div>;
}

export function GameNumbers({ kind, saved }: { kind: 'cards' | 'spinner'; saved: string }) {
  return <div className="bk-game-notes">
    {players.map((player, i) => {
      const record = kind === 'cards' ? readCards(saved).rows[i] :
        spinRecord(readSpins(saved), i).values.join(' ＋ ');
      return <div key={player}>{player}　{record || '…'}</div>;
    })}
  </div>;
}
