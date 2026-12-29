/**
 * 填绘格直接在格内操作。制稿、安装和舞台以题面和实际格型共同选控件。
 * 同一分数教具也能只写数字，分割题还会先写宽再画线，不能假设第一格就是图。
 */
export const shapeEntries = {
  fraction: 'shade', straight: 'trace', angle: 'angles', corners: 'tags', snip: 'cut',
  wall: 'bricks', polygon: 'outline', mosaic: 'mosaicTiles', border: 'paint', partition: 'dividers',
} as const;
export type ShapeLayout = keyof typeof shapeEntries;
export const shapeLayouts = Object.keys(shapeEntries) as ShapeLayout[];
export const shapeCompanions = ['digits', 'choice', 'text', 'fraction'] as const;

export function shapeLayout(tool: { kind: string }, blanks: readonly { kind: string }[]): ShapeLayout | undefined {
  const layout = shapeLayouts.find(k => k === tool.kind);
  if (!layout || !blanks.some(b => b.kind === shapeEntries[layout])) return;
  if (blanks.every(b => b.kind === shapeEntries[layout] || shapeCompanions.some(k => k === b.kind))) return layout;
}
