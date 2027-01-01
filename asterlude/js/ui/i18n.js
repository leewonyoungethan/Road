let lang = 'ko';
export const setLang = l => { lang = l === 'en' ? 'en' : 'ko'; document.documentElement.lang = lang; };
export const getLang = () => lang;
export const L = (ko, en) => Array.isArray(ko) ? ko[lang === 'ko' ? 0 : 1] : lang === 'ko' ? ko : en;
export function num(n) {
  n = Math.floor(n); if (n < 1e6) return n.toLocaleString('en-US');
  if (lang === 'ko') { const U = [[1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']]; for (const [v, u] of U) if (n >= v) { if (n >= v * 1e5) break; const x = n / v; return (x >= 100 ? Math.floor(x).toLocaleString('en-US') : x.toFixed(x >= 10 ? 1 : 2)) + u; } return n.toExponential(2).replace('e+', 'e'); }
  const U = [[1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']]; for (const [v, u] of U) if (n >= v && n < v * 1e4) return (n / v).toFixed(n / v >= 100 ? 0 : 2) + u; return n.toExponential(2).replace('e+', 'e');
}
export const rnum = x => x >= 1e4 ? num(x) : (Math.round(x * 100) / 100).toLocaleString('en-US');
