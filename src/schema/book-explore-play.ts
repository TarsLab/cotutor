/**
 * 翻卡和转盘按一次操作一条记录保存。两人共用同一副牌，摆好后可以取下重排。
 * 只保留实际翻到的牌、摆放顺序和每次转出的格子，次数与和从记录随时重算。
 */
const digits = '0123456789';
export const spinValues = [1, 1000, 10, 100];
export const tableValues = [1000, 100, 10, 1];
export type Cards = { deck: string; turned: string; rows: [string, string] };

export function shuffle(random = Math.random) {
  const items = [...digits];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.join('');
}

export function hand(game: Cards, player: number) {
  return [...game.turned.slice(player * 4, player * 4 + 4)].map(i => game.deck[Number(i)]).join('');
}

export function readCards(saved: string): Cards {
  const [deck, turned, a, b, ...rest] = saved.split('/');
  if (b !== undefined && !rest.length && [...deck].sort().join('') === digits &&
      /^\d{0,8}$/u.test(turned) && new Set(turned).size === turned.length) {
    const game: Cards = { deck, turned, rows: [a, b] };
    if (game.rows.every((row, player) => !row || hand(game, player).length === 4 &&
        row[0] !== '0' && new Set(row).size === row.length && [...row].every(d => hand(game, player).includes(d)))) return game;
  }
  return { deck: '', turned: '', rows: ['', ''] };
}

export function saveCards({ deck, turned, rows }: Cards) {
  return [deck, turned, ...rows].join('/');
}

export function flipCard(game: Cards, index: number) {
  if (!Number.isInteger(index) || index < 0 || index > 9 || game.turned.length >= 8 || game.turned.includes(String(index))) return game;
  return { ...game, deck: game.deck || shuffle(), turned: game.turned + index };
}

export function placeCard(game: Cards, player: 0 | 1, digit: string) {
  const row = game.rows[player], held = hand(game, player);
  if (digit.length !== 1 || held.length !== 4 || !held.includes(digit) || !row && digit === '0') return game;
  const rows: Cards['rows'] = [...game.rows];
  if (row.includes(digit)) {
    const left = row.replace(digit, '');
    // 千位取下后若会以零开头，零也退回手里。
    rows[player] = left.replace(/^0/u, '');
  } else rows[player] += digit;
  return { ...game, rows };
}

export function readSpins(saved: string) {
  return /^[0-3]{0,20}$/u.test(saved) ? saved : '';
}

export function spinRecord(spins: string, player: number) {
  const values = [...spins.slice(player * 10, player * 10 + 10)].map(i => spinValues[Number(i)]);
  return { values, counts: tableValues.map(n => values.filter(v => v === n).length),
    sum: values.reduce((sum, n) => sum + n, 0) };
}
