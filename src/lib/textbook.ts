/** 分块制作者的公共入口。PDF 解字、格子编号和归一化坐标与家庭端共用，同一原件可在两端定位。 */
export { buildBookIndex, pageLines, decodePinyin, type IndexProfile } from '../memory/textbook-index.ts';
export { bookFingerprint, readPdfPages } from '../memory/textbook-pdf.ts';
export { bookPageNames, type PageName } from '../memory/textbook-page-names.ts';
export { linePermille, pagesOfBlocks, NOTE, noteLabel, renameZones, ruleBlocks, ruleLessonZones, ruleZones, union, type RuleBlock } from '../memory/textbook-zones-rules.ts';
export { pdfIdentity } from '../memory/textbook-pdf.ts';
export { bindText, jsonDigest, pageSource, parseZonePack, materializePack } from '../memory/textbook-pack.ts';
export { snapZonePage, checkZonePages, candidatesOf, workGroups, leafOf, SNAP, WRITABLE, iou, type Book, type Candidates } from '../app/textbook-editor.ts';
export { lessonName, findLesson } from '../chalk/index.ts';
export { decodePng, encodePng } from '../ui/shared/png.ts';
export { withFileLock } from '../memory/textbook-disk.ts';
export { buildGuideUnit, compileGuideUnit, guideAnchor } from '../memory/textbook-guide-pack.ts';
export { combineGuideUnits } from '../memory/textbook-guide-pack.ts';
export { checkGuideRelease } from '../runtime/journal/book-guide-check.ts';
