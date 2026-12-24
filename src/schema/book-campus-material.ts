/**
 * 校园小导游的图例和选项。跟学、独立作答和家庭服务用同一套顺序。
 * 地点按第 49 页原图从上到下逐行排，九宫格表示大致方位，不表示实际路程。
 */
export const directions = ['北', '东', '南', '西'];
export const sides = ['上', '右', '下', '左'];
export const hands = ['左', '右'];
export const places = ['大门', '操场', '教学楼', '多功能厅', '图书馆'];
export const campusMap = ['食堂', '教学楼', '多功能厅', '体育馆', '操场', '图书馆', '科技馆', '大门', '存车处'];

// 正面或上边为第 0 位，沿顺时针找右、后、左。转纸牌和转身的换算见 book-route-moves.ts。
export const directionAt = (top: number, side: number) => directions[(top + side) % 4];

export const clues = [
  { ask: '在北半球，面向认准的北极星，前面大约是哪边？', options: ['北', '南'] },
  { ask: '只看树叶哪边长得密，能认准南边吗？', options: ['能认准', '还得核对'] },
  { ask: '只看这张照片，能比出哪边的雪化得快吗？', options: ['能比出来', '还要看别的时候'] },
  { ask: '石头的一面长了青苔，怎样判断方向？', options: ['再用指南针核对', '有青苔就一定是北'] },
];

// 只读课本给出的一楼图。标北的三角与走廊里的路线箭头用处不同。
export const floor = [
  { ask: '只写着“教室”的房间在走廊哪一边？', options: ['下边', '上边'] },
  { ask: '哪个记号表示北？', options: ['右上角的红三角', '走廊里的红箭头'] },
  { ask: '教室门外走廊里的红箭头指向哪边？', options: ['右边', '左边'] },
  { ask: '沿这排箭头读到走廊左端，门旁写着什么？', options: ['南门', '西门'] },
  { ask: '西门外面标的是什么地方？', options: ['校门口空旷地带', '图书馆'] },
  { ask: '打印室和水房之间的红箭头指向哪扇门？', options: ['西门', '南门'] },
];

export const campusPosition = (i: number) => ['上', '中', '下'][Math.floor(i / 3)] + '排' + ['左', '中', '右'][i % 3] + '格';
