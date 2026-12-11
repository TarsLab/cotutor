/** 课本与检查作业按孩子标记的页选取教材方法。全文指纹和两种页码都对上才引用。 */
import methods from '../../assets/教材讲法.json' with { type: 'json' };
import { schoolLocation, type SchoolPosition } from '../schema/school-progress.ts';
import type { BookIndex } from '../schema/textbook.ts';

export function schoolTeaching(index: BookIndex, mark: SchoolPosition | null) {
  const at = schoolLocation(index, mark);
  if (!at) return { progress: `《${index.title}》尚未标记学校进度。`, guides: [] };

  const reached = methods.filter(method => method.source === index.sha256 && method.page <= at.page
    && index.pages.some(p => p.n === method.page && p.printed === method.printed));
  return {
    progress: `孩子标记《${index.title}》〈${at.title}〉第${at.printed}页。学校教到这里，掌握情况看这次作答。`,
    guides: reached.map(method => method.guide),
  };
}
