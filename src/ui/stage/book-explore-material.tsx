/** 每小问一份临时尝试。草稿和跟学进度由舞台保管，操作局面只交还本问的试做脚本。 */
import type { Scratch } from './book-explore-scratch.tsx';

export interface TryDraft {
  scratch?: Scratch;
  resume?: number;
  model?: Record<string, unknown>;
}
