/** 教材讲解的题区和触点。孩子舞台、家长「当孩子点」和原页审稿共用同一套命中顺序。 */
import { walkZones, zoneRegions, type BookExplanation, type Box, type ZonePage, type ZoneRegion } from '../../schema/index.ts';

export interface BookGuideArea {
  id: string; label: string; depth: number; page: number; top: number; sy: number;
  box: Box; script: BookExplanation; regions: ZoneRegion[];
  /** 示范会引用下层的格，传统教具核对本层原格时则不能计入表里涂花等自由作画区。 */
  ownRegions?: ZoneRegion[];
}

/** 默认使用整页千分比。舞台提供页在场景里的起点和纵向比例。 */
export function bookGuideAreas(page: ZonePage, top = 0, sy = 1): BookGuideArea[] {
  const guides: BookGuideArea[] = [];
  walkZones(page.zones, (z, depth) => {
    if (!z.explanation) return;
    const regions = zoneRegions(z), own = z.regions ?? [];
    guides.push({ id: z.id, label: z.label, depth, page: page.page, top, sy, box: z.box, script: z.explanation,
      regions, ...(regions.length > own.length ? { ownRegions: own } : {}) });
  });
  const area = (g: BookGuideArea) => (g.box[2] - g.box[0]) * (g.box[3] - g.box[1]);
  return guides.sort((a, b) => b.depth - a.depth || area(a) - area(b));
}

const inside = (b: Box, x: number, y: number) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
export function guideHit(guides: readonly BookGuideArea[], x: number, sceneY: number) {
  for (const g of guides) {
    const y = (sceneY - g.top) / g.sy;
    if (!inside(g.box, x, y)) continue;
    const method = g.script.methods.find(m => !m.topic || g.script.targets?.[m.topic]?.some(b => inside(b, x, y)));
    if (!method) continue;
    const start = method.steps.findIndex(s => s.hit && g.script.targets?.[s.hit]?.some(b => inside(b, x, y)));
    return { id: g.id, label: g.label, method: method.id, name: method.name, start: Math.max(start, 0) };
  }
  return null;
}
