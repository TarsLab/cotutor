/**
 * 英文词卡的自然拼读拆分(V8 朗读,长按一个英文词弹的卡):tall → t · all,short → sh · or · t,nice → n · i · ce。
 * 谁用:孩子端的词卡(kid-page 内联,录像同一份);只拆二年级常见的规则拼读,拆不开(不规则的高频词、带撇号的、一个字母的)回空,卡上只写词。
 * 规则表照小学自然拼读课的顺序:先认整块的(all、igh、tch…),再认两个字母一个音的(辅音组合、元音组合、双写),
 * 词尾「辅音 + e」(magic e)把 e 粘在那个辅音上,别的一个字母一块。不写音标、不写中文谐音(2026-12-05 家长定的)。
 * 内联进页面:只用这个文件自己的东西。
 */

/** 拼不出规则读音的高频词:只写词 */
const PHONICS_SIGHT = new Set(['the', 'a', 'an', 'of', 'to', 'do', 'does', 'you', 'your', 'are', 'was', 'were', 'said', 'what', 'who', 'one', 'two', 'once', 'they', 'there', 'where', 'here', 'come', 'some', 'have', 'love', 'give', 'live', 'many', 'any', 'eye', 'i', 'four', 'eight', 'friend', 'school', 'people', 'water', 'again', 'could', 'would', 'should']);

/** 一块一个音的字母组合,长的先认 */
const PHONICS_CHUNKS = [
  'eigh', 'tch', 'dge', 'igh', 'all', 'air', 'ear', 'are', 'ore', 'oor',
  'sh', 'ch', 'th', 'wh', 'ph', 'ck', 'ng', 'nk', 'qu', 'wr', 'kn',
  'ee', 'ea', 'oa', 'ai', 'ay', 'oo', 'ou', 'ow', 'oi', 'oy', 'ar', 'er', 'ir', 'or', 'ur', 'aw', 'au', 'ew', 'ue',
  'll', 'ss', 'ff', 'zz', 'tt', 'pp', 'dd', 'bb', 'mm', 'nn', 'rr', 'gg',
];

/** 一个词拆成几块(照原来的大小写);拆不开、只有一块回 [] */
export function phonicsParts(word: string): string[] {
  const w = String(word || '');
  if (!/^[A-Za-z]{2,12}$/.test(w) || PHONICS_SIGHT.has(w.toLowerCase())) return [];
  const low = w.toLowerCase();
  const out: string[] = [];
  let i = 0;
  while (i < low.length) {
    // 词尾的 magic e:元音 + 一个辅音 + e(nice、cake、home),e 跟着那个辅音
    if (i === low.length - 2 && low[i + 1] === 'e' && /[bcdfgklmnprstvz]/.test(low[i]) && /[aeiou]/.test(low[i - 1] ?? '')) {
      out.push(w.slice(i, i + 2)); i += 2; continue;
    }
    const chunk = PHONICS_CHUNKS.find((c) => low.startsWith(c, i));
    const n = chunk ? chunk.length : 1;
    out.push(w.slice(i, i + n));
    i += n;
  }
  return out.length > 1 ? out : [];
}
