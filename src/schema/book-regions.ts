/**
 * 一道数学题在底页上负责的格子。制稿、跟学和交卷都照原树取格，点读仍用原小块。
 * 旧稿把图表留给点读，只核对直属格。新稿显式选入子块，遇到另一整题或栏目便止步。
 */
import type { ZoneKind, ZoneRegion } from './zones.ts';

export interface ExerciseTree {
  kind?: ZoneKind;
  regions?: ZoneRegion[];
  children?: ExerciseTree[];
  explanation?: { nested?: true };
}

export function exerciseRegions(zone: ExerciseTree, nested = zone.explanation?.nested): ZoneRegion[] {
  const regions = zone.regions ?? [];
  if (!nested) return regions;
  return regions.concat((zone.children ?? []).flatMap(child =>
    child.kind === 'example' || child.kind === 'problem' || child.kind === 'column' ? [] : exerciseRegions(child, true)));
}
