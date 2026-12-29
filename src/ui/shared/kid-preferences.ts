/**
 * 首页、课页和两种听写页内联同一份本机偏好。一个选择存一项，别的标签页改另一项不会互相覆盖。
 * localStorage 在受限浏览器里可能连读取都抛错。写不进去时，仍照这次打开期间孩子最后选的来。
 */
export const KID_PREFERENCES_JS = String.raw`
  const kidPrefs = (() => {
    const prefix = 'cotutor.kid.preference.';
    const rates = [0.5, 0.75, 1, 1.25], repeats = [1, 2, 3];
    // [默认值, 允许的选择]。环境声未选过时，按每篇课文的原设计。
    const choices = {
      directAnswers: [true, [false, true]],
      zhRate: [1, rates], enRate: [1, rates], scienceRate: [1, rates],
      animation: [false, [false, true]], sound: [null, [null, false, true]],
      dictTable: ['ci', ['ci', 'zi']], zhRepeat: [2, repeats], enRepeat: [2, repeats],
    };
    const memory = new Map();
    const get = key => {
      const [fallback, allowed] = choices[key];
      if (memory.has(key)) return memory.get(key);
      try {
        const raw = localStorage.getItem(prefix + key);
        if (raw !== null) {
          const value = JSON.parse(raw);
          if (allowed.includes(value)) return value;
        }
      } catch {}
      return fallback;
    };
    const set = (key, value) => {
      const [fallback, allowed] = choices[key];
      if (!allowed.includes(value)) return;
      try {
        if (value === fallback) localStorage.removeItem(prefix + key);
        else localStorage.setItem(prefix + key, JSON.stringify(value));
        memory.delete(key);
      } catch { memory.set(key, value); }
    };
    const reset = () => { for (const key of Object.keys(choices)) set(key, choices[key][0]); };
    // 用当前教材的版式区分学科。同一位老师也可以开不同的书。
    const rateKey = (page, lang) => {
      if (page?.kind === 'photo') return page.read && lang === 'en' ? 'enRate' : null;
      if (page?.kind !== 'book') return null;
      return ({ prose: 'zhRate', english: 'enRate', science: 'scienceRate' })[page.layout] ?? null;
    };
    return { get, set, reset, rates, rateKey };
  })();
`;
