/**
 * 第 76 页三图随动作播放的短句。服务端只合成这张表，舞台按原句取单声道 PCM16。
 * 预备一整份声音让划过一排时每数一格都能立即出声，列式时把得数留给孩子。
 */
export const GRID_EQUATIONS = {
  rows: '四个八相加，可以写成八乘四。',
  slide: '只挪了位置，个数没变，也写成八乘四。',
  stair: '每排五个，有五排，可以写成五乘五。',
};
export const GRID_CUES = [
  ...'一二三四五六七八', '两个八', '三个八', '四个八',
  '排齐了，还是四个八。', '转了四分之一圈。', '拼成了正方形，五个五。',
  ...Object.values(GRID_EQUATIONS),
];
export const GRID_HZ = 24000;
