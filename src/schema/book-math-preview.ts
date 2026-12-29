/**
 * 制稿、安装和舞台共用的联动预览名单。只从公开题面和格型判断是否需要预览，
 * 不把同一种教具的普通填写问、观察问也切到预览。具体格序和算法由各题面复核。
 */
const entries = {
  exchangeSheet: ['decimalKeys'],
  tryValues: ['digits', 'decimalKeys', 'letterKeys'],
  measureTrap: ['text', 'decimalKeys'],
  surveyProduct: ['decimalKeys'],
  decimalProduct: ['digits', 'decimalKeys'],
  boundProduct: ['choice', 'digits'],
  crease: ['choice'],
  decimalColumn: ['columnSeat', 'decimalKeys', 'choice'],
  decimalPuzzle: ['decimalKeys'],
  integerRings: ['digits'],
  fold: ['faces', 'digits', 'choice'],
  operationLaw: ['decimalKeys'],
} as const;

export type PreviewLayout = keyof typeof entries;
export const previewLayouts = Object.keys(entries) as PreviewLayout[];
export const previewEntries = [...new Set(Object.values(entries).flat())];
export const PREVIEW_LIMIT = 9;

type Kind = { kind: string };
type PreviewTool = Kind & {
  arrange?: unknown; verify?: unknown; work?: unknown; mode?: unknown;
  decimal?: unknown; numbers?: unknown; other?: unknown;
};

export function previewLayout(tool: PreviewTool, blanks: readonly Kind[]): PreviewLayout | undefined {
  if (!blanks.length || blanks.length > PREVIEW_LIMIT) return;
  switch (tool.kind) {
    case 'decimalColumn': if (!tool.arrange && !tool.verify) return; break;
    case 'decimalProduct': if (!tool.work && tool.mode !== '变倍' && tool.mode !== '验算') return; break;
    case 'operationLaw': if (!tool.decimal || tool.numbers) return; break;
    case 'integerRings': if (!tool.other) return; break;
  }
  const layout = previewLayouts.find(k => k === tool.kind);
  if (layout && blanks.every(b => entries[layout].some(e => e === b.kind))) return layout;
}
