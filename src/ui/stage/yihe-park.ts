/**
 * 《颐和园》原照没有俯瞰时脚下的屋顶、湖中的画舫和桥柱特写。
 * 画在小图层里，船与倒影、狮与桥栏共用各自的投影，避免靠近时各自漂动。
 */
import { layer } from './garden-art.ts';
import { crown, dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

export function palace(c:Pen,x:number,y:number,w:number,green=false) {
  c.save(); c.translate(x,y); c.scale(w/190,w/190);
  c.fillStyle='#953421'; c.fillRect(-73,-43,146,46);
  c.fillStyle='#e5954a'; c.fillRect(-60,-41,120,28);
  for (let j=-4;j<=4;j++) {
    const u=j*14;
    c.fillStyle='#363f37'; c.fillRect(u-5,-36,10,29);
    c.fillStyle='#c8773d'; c.fillRect(u-7,-36,1,34);
    c.fillStyle='#dbb565'; c.fillRect(u-5,-17,10,2);
  }
  c.fillStyle='#255a4c'; c.fillRect(-77,-46,154,11);
  stroke(c,'M-71 -37 H72 M-75 -1 H75','#ecbf6b',2);
  shape(c,'M-97 -56 Q-66 -50 -43 -73 H43 Q66 -50 97 -56 Q85 -40 64 -39 H-64 Q-85 -40 -97 -56',
    green?wash(c,-73,-39,'#bad4a1','#387f69','#78ad84'):wash(c,-73,-39,'#f9c44a','#c86c2c','#efab3f'),'#85492c',1.7);
  for (let j=-15;j<=15;j++) stroke(c,`M${j*2.75} -71 L${j*5.7} ${-40-6*Math.pow(j/15,6)}`,'#ffe8a560',1.37);
  stroke(c,'M-52 -79 Q-50 -73 -44 -73 H44 Q50 -73 52 -79 M-100 -58 Q-90 -43 -62 -42 H62 Q90 -43 100 -58',
    green?'#a0be79':'#ffdb72',3.2);
  c.restore();
}

export function pleasureBoat() {
  const c=layer(326,142);
  c.translate(163,111);
  shape(c,'M-155 -21 Q-58 -2 0 -9 L154 -18 Q146 12 111 18 H-109 Q-144 10 -155 -21',
    wash(c,-18,19,'#8a3921','#c17939','#653329'),'#4e442d',3);
  palace(c,0,-10,209);
  for (let j=-9;j<=9;j++) {
    c.fillStyle='#9b3720'; c.fillRect(j*13,-29,4,19);
    c.fillStyle='#edc76e'; c.fillRect(j*13,-29,1,19);
  }
  stroke(c,'M-121 -30 H121 M-153 -18 Q-41 2 151 -16','#ffd389',3.9);
  return c.canvas;
}

export function park() {
  const crowns=[
    crown(178,['#9eae6a','#728f53','#365d44']),
    crown(175,['#79a469','#396750','#163f3b']),
    crown(150,['#adc054','#559264','#2b614a']),
  ];
  function grove(p:Pen,x:number,y:number,w:number,h:number,n:number,offset:number) {
    for (let i=0;i<n;i++) {
      const m=offset+i;
      const size=h*(.54+.8*seed(m+3));
      p.drawImage(crowns[m%3],x+w*seed(m)-size*.5,y-size+seed(m*31)*h*.34,size,size*.98);
    }
  }
  const b=layer(1320,416);
  grove(b,0,204,1320,149,68,17);
  for (const [x,w] of [[105,217],[370,266],[586,196],[907,328],[1174,252]]) {
    const y=166+37*seed(x);
    b.fillStyle='#c27d50'; b.fillRect(x-w*.5,y,w,59);
    palace(b,x,y,w,x===586||x===1174);
  }
  grove(b,0,309,1320,123,77,96);
  grove(b,0,418,1320,181,76,204);
  const island=layer(585,258);
  island.translate(80,64);
  grove(island,91,145,301,97,26,13);
  palace(island,215,137,166);
  grove(island,8,165,419,53,43,52);
  grove(island,1,157,130,112,23,4);
  return { boughs: b.canvas, island:island.canvas, trees:crowns };
}

// 三根柱子投向水面。一个回首，一个抱球，另一个低头。用相同的石色和卷鬃把它们连起来。
export function guardian(i:number) {
  const c=layer(300,495);
  c.scale(1.5,1.5); c.translate(100,0); c.lineJoin=c.lineCap='round';
  const stone=wash(c,13,172,'#fff9e2','#d5c9a9','#aaa791','#7b806f');
  const edge='#67695b', pale='#efe6cf';
  shape(c,'M-62 166 H62 V341 H-62Z',wash(c,159,327,'#8f917d','#cecab3','#e6dfc9'),edge,2.8);
  c.fillStyle='#a3a48e'; c.fillRect(27,174,35,160);
  for (let f=-1;f<=1;f+=2) stroke(c,`M${f*47-8} 184 v146`,'#777d68',2.6);
  shape(c,'M-73 143 H73 L69 158 H58 V171 H-58 V158 H-69Z',stone,edge,2.6);
  stroke(c,'M-69 149 H69 M-58 165 H55','#fff4d2',3.5);
  c.save(); if(i===1) c.scale(-1,1);
  shape(c,'M-46 137 C-75 114 -49 74 -25 82 Q-2 83 -1 62 Q34 54 49 105 L48 139Z',stone,edge,2.4);
  stroke(c,'M-36 98 Q-67 107 -69 88 Q-77 69 -64 69 Q-55 69 -61 78',edge,8.6);
  stroke(c,'M-36 96 Q-65 107 -68 88 Q-73 70 -64 70 Q-57 69 -61 77',pale,4.2);
  shape(c,'M-53 132 Q-60 98 -39 94 Q-11 85 -21 123 Q-7 122 -6 140 H-47Z',stone,edge,2.5);
  shape(c,'M-4 78 Q-13 106 1 126 Q-4 136 2 140 H33 Q33 130 22 124 L18 94',stone,edge,2.4);
  if (i!==1) {
    dot(c,56,123,20,20,edge); dot(c,56,122,18.5,18.5,stone);
    stroke(c,'M44 110 Q63 120 61 140 M37 123 Q54 133 74 118','#696f5f',2.2);
  }
  shape(c,i===1?'M25 91 L43 139 H64 Q63 129 51 122 L48 84':'M25 92 Q33 109 66 113 L68 103 Q65 94 52 94 L46 78',stone,edge,2.7);
  c.translate(i===1?4:17,i===2?62:58); c.rotate(i===0?-.23:i===1?.08:.54);
  if (i===1) c.scale(-1,1);
  dot(c,0,3,48,46,edge); dot(c,0,1,46,46,stone);
  for (let j=0;j<18;j++) {
    const a=1.16+j*.285,x=42*Math.cos(a),y=41*Math.sin(a);
    c.save(); c.translate(x,y); c.rotate(a);
    dot(c,0,0,12.5,11.1,edge); dot(c,-.5,-1,11.2,9.6,pale);
    stroke(c,'M7 0 Q5 -8 -3 -6 Q-9 -5 -6 1 Q-2 7 2 2 Q3 -2 -1 -1','#797960',2.4); c.restore();
  }
  shape(c,'M-18 -22 Q-5 -34 8 -24 Q30 -36 41 -16 L49 -3 Q64 8 48 27 Q24 41 -2 29 Q-23 18 -18 -22',
    wash(c,-28,39,'#fff3cc','#cbc3ac','#939888'),edge,2.2);
  for(const x of [-1,33]) {
    dot(c,x,-8,9,10,pale); dot(c,x+2,-7,5,6,'#424e46'); dot(c,x+3,-9,1.5,2,pale);
    stroke(c,`M${x-11} -15 q3 -9 19 -5`,edge,3.6);
  }
  dot(c,21,17,27,15,edge);
  stroke(c,'M3 22 Q27 34 42 19',pale,3.1);
  dot(c,12,9,15,8,pale); dot(c,37,9,14,8,pale);
  shape(c,'M10 2 Q23 -4 36 3 Q21 19 10 2','#5c6051');
  c.restore();
  return c.canvas;
}
