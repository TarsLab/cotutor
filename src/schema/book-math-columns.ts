/**
 * 竖式答卷与制稿检查共用的布局判定。乘除题中有只写横式的普通问，
 * 也有带草稿或交换验算的整行问，不能只凭教具名称或答格数选择控件。
 */
import { divisionDraft } from './book-math-division.ts';
import { byDigit, productDraft } from './book-math-long-product.ts';
import type { MathTool } from './book-math-part.ts';

export function columnLayout(tool: MathTool) {
  switch (tool.kind) {
    case 'longDivision': if (tool.paper === 'digits' || divisionDraft(tool)) return tool.kind; break;
    case 'longProduct': if (byDigit(tool) || productDraft(tool)) return tool.kind; break;
    case 'product': case 'placeSum': if (tool.paper) return tool.kind; break;
    case 'divisionPuzzle': case 'productPuzzle': case 'lattice': return tool.kind;
  }
}
