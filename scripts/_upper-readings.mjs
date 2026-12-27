/**
 * 高年级原页动景的浏览器实测位置，给 probe-book-prose-scenes.mjs 同时验两种屏向。
 * mid 是手动观察的景深、截图名和页内纵坐标。wide 标出横屏随读时要和高亮同框的画面。
 * stops 的二元组按单篇截号取帧，三元组按段、截、页核对一句中间的翻页。
 */
const volumes = {
  '--fifth-spring': {
    grade:5, lessons:[
      { title:'威尼斯的小艇', n:99, renderer:'gondola', sides:['登艇','入夜'], sheets:2, y:0.737, read:1,
        tracks:2, rate:0.75, bottom:565, mid:[0.29,'船头过拱桥',1055],
        wide:{两岸倒退:[0,1050],月影:[1,516]},
        stops:[[7,'新月形'],[13,'过桥'],[22,'穿过船群'],[29,'两岸倒退'],[44,'散去'],[48,'月影'],[53,'水城入睡']] },
      { title:'祖父的园子', n:9, renderer:'honeybee', sides:['花旁','云下'], sheets:3, y:0.129, read:1,
        tracks:2, rate:1.25, bottom:990, mid:[0.157,'落花心',159],
        wide:{落花:[0,151],追蜻蜓:[1,1278],睡着了:[2,936],大小草帽:[0,1270],两种穗:[1,595]},
        stops:[[15,'蜂鸣'],[17,'落花'],[43,'叶子发光'],[47,'大小草帽'],[95,'两种穗'],[106,'追蜻蜓'],[125,'扬水'],[154,'瓜蔓'],[178,'压到草帽'],[183,'睡着了']] },
      { title:'田忌赛马', n:90, renderer:'racehorse', sides:['看马','赛后'], sheets:2, y:0.144, read:1,
        tracks:2, rate:0.5, bottom:513, mid:[0.343,'跑开距离',218],
        wide:{第一场:[0,1240],第二场:[1,61]},
        stops:[[8,'三等马'],[17,'不用换'],[36,'第一场'],[37,'遥遥领先'],[43,'第二场'],[44,'微微一笑'],[47,'第三场'],[48,'又胜一场'],[51,'三场之后']] },
      { title:'村晚', n:8, renderer:'oxbow', sides:['满陂','归去'], sheets:1, y:0.128, read:0,
        tracks:2, rate:1, keep:[[0,518,776]], opening:0.176, mid:[0.421,'山口',142],
        wide:{落日:[0,164]},
        stops:[[2,'池塘'],[3,'落日'],[4,'牛背'],[5,'归去']] },
    ], groups:[[7,8,5,null,'古诗三首',[1,2,4,2,4,2,4]]],
  },
};

export function upperReadings(args) {
  return volumes[args.find(arg=>Object.hasOwn(volumes,arg))];
}
