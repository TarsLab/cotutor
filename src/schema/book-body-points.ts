/** 身体尺题面允许的单位，制稿图示与课本安装按同一组名称核对。 */
export const unitNames = ['指', '手', '脚', '肘', '拃', '庹', '步'] as const;
export type BodyName = typeof unitNames[number];
