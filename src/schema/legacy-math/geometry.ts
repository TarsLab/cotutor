/** 竖式、数砖和条形图的共用坐标。逐问画面可单独取几何信息，无需重新生成整套手势。 */
export const calcPitch = (n: number) => Math.min(62, 650 / n);
export const calcX = (i: number, n: number) => 400 + (i - (n - 1) / 2) * calcPitch(n);
export const calcY = (i: number, rows: number) => 170 + (i - rows / 2) * Math.min(93, 252 / rows);
export const tileX = (index: number, size: number) => 400 + (index - (size - 1) / 2) * (740 / size);
export const barY = (i: number, n: number) => 170 + (i - (n - 1) / 2) * 94;
