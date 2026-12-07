/** 家长选页和课件笔记共用原件页号。解析失败交给调用方处理，绝不退回全选。可内联到家长页。 */
export function courseRange(pages: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const start = pages[i];
    while (pages[i + 1] === pages[i] + 1) i++;
    parts.push(start === pages[i] ? String(start) : start + '–' + pages[i]);
  }
  return parts.join(', ');
}

export function courseNumbers(range: string, total: number): number[] | null {
  const result = new Set<number>();
  for (const part of range.split(/[,，、]/)) {
    const m = /^\s*(\d+)(?:\s*[-–—至~～]\s*(\d+))?\s*$/.exec(part);
    if (!m) return null;
    const start = Number(m[1]), end = Number(m[2] ?? m[1]);
    if (start < 1 || end < start || end > total || end - start > 20000) return null;
    for (let n = start; n <= end; n++) result.add(n);
  }
  return [...result].sort((a, b) => a - b);
}
