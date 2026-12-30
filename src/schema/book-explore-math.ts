/** 读图时使用除法题的教具参数，计算与示范由制稿端生成。 */
import type { ExploreTool } from './book-explore-source.ts';

export type DivisionTool = Extract<ExploreTool, { kind: 'divide' }>;
