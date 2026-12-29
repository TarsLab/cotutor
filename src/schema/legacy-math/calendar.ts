/** 数学课公历工具。用 UTC 的整天序号跨月、跨年，不让设备时区或夏令时改变相隔天数。 */
export type CivilDate=[number,number,number];
export const leapYear=(y:number)=>y%4===0&&(y%100!==0||y%400===0);
export function monthLength(y:number,m:number){
  return m===2?leapYear(y)?29:28:[4,6,9,11].includes(m)?30:31;
}
export const daySerial=([y,m,d]:CivilDate)=>Date.UTC(y,m-1,d)/86400000;
export function calendarDate(serial:number):CivilDate{
  const date=new Date(serial*86400000);
  return [date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate()];
}
export const weekLabels=['一','二','三','四','五','六','日'];
export function monthCells(year:number,month:number){
  const first=daySerial([year,month,1]);
  // 零号日是星期四，课本的月历从星期一开始排。
  const offset=((first+3)%7+7)%7;
  return Array.from({length:monthLength(year,month)},(_,i)=>({
    day:i+1,serial:first+i,row:Math.floor((i+offset)/7),col:(i+offset)%7,
  }));
}
