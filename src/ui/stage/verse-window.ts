/**
 * 六下卷末古诗词的画幅。正文和右边的小注保留原纸坐标。
 * 横屏共读时把地平线抬到当前句下方，远近物体各自重新取景，不压扁整幅插图。
 */
import { softEdge } from './scene-edge.ts';
import { brush, grain, seed, type Pen } from './scene-watercolor.ts';

export function verseWindow(canvas:HTMLCanvasElement) {
  const sheet=brush(canvas),paper=grain(sheet);
  const bank=softEdge(1000,944,[[0,0],[.11,.16],[.23,.88],[.33,1],[.9,1],[.99,0]]);
  bank.reserve(829,5,229,163,.16);
  const p=bank.pen;
  return {
    p,
    start(foot:number) {
      sheet.fillStyle='#fff';sheet.fillRect(0,0,1000,1414);
      p.clearRect(0,0,1000,944);
      return 866-452*foot;
    },
    finish() {
      sheet.drawImage(bank.finish(),0,474);
      sheet.fillStyle=paper;sheet.fillRect(0,0,1000,1373);
    },
  };
}

// 雨滴按离视点的远近分成三层。用经过的时间落雨，遇到某一句停下来仍能细看。
export function drizzle(p:Pen,t:number,amount:number,wind:number,tone:string) {
  if(amount<=0)return;
  p.save();p.strokeStyle=tone;
  for(let j=0;j<3;j++){
    const speed=247+174*j;
    p.lineWidth=.64+.38*j;p.globalAlpha=amount*(.28+.12*j);
    p.beginPath();
    for(let i=0;i<114-24*j;i++){
      const u=i+172*j,y=(seed(u)*974+t*speed)%974-18;
      const x=(seed(u+700)*1220+wind*y+1200)%1220-110;
      const l=5+seed(u+818)*10+6*j;
      p.moveTo(x,y);p.lineTo(x+wind*l,y+l);
    }
    p.stroke();
  }
  p.restore();
}
