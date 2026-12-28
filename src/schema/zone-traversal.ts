/** 舞台和审稿页只走已校验的页树取题区与作答格，避免同时引入整套制稿校验和题面规则。 */
import type { Zone, ZoneRegion } from './zones.ts';

/** 一页上的块按树走一遍(先自己后小块),depth 从 0 起 */
export function walkZones(zones: readonly Zone[], f: (z: Zone, depth: number, parent: Zone | null) => void, depth = 0, parent: Zone | null = null): void {
  for (const z of zones) {
    f(z, depth, parent);
    if (z.children) walkZones(z.children, f, depth + 1, z);
  }
}

interface RegionTree { regions?: ZoneRegion[]; children?: RegionTree[] }
/** 一题里能写的格，连同小块里的 */
export function zoneRegions(zone: RegionTree): ZoneRegion[] {
  return [...zone.regions ?? [], ...(zone.children ?? []).flatMap(zoneRegions)];
}
/** 一页上能写的格，连同各题里的 */
export const pageRegions = (page?: { regions?: ZoneRegion[]; zones: RegionTree[] }): ZoneRegion[] =>
  page ? [...page.regions ?? [], ...page.zones.flatMap(zoneRegions)] : [];
