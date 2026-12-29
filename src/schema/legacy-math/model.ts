/** 旧制稿工具、回看测试和已有纯类型引用的兼容入口。新代码直接引题面、解码器或兼容编排。 */
export * from './geometry.ts';
export type { MathPart, MathTool, MathBlank, MathPicture } from '../book-lesson-part.ts';
export { mathMapping } from '../book-lesson-part.ts';
export { mathMark } from './mark.ts';
export { mathRows, localMathBlank, mathSelections, mathChoice, toggleChoice, mathPrintedText } from './options.ts';
export { mathDrawing } from './lesson.ts';
