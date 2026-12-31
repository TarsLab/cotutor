/**
 * 语文第一单元的家庭话题和首课小挑战，供家庭服务按原件指纹取用。独立于书上的题，换讲稿不影响挑战。
 * 目录键用篇题和起始 PDF 页。同一课的单篇共用一个话题。answer、ask 和 recall 留在服务端或家长端。
 */
export type FirstUnit = {
  source: string;
  term: string;
  lessons: { entry: string; parts?: string[]; ask: string }[];
  game: {
    title: string;
    prompt: string;
    kind: 'order' | 'pair' | 'group';
    cards: { id: string; text?: string; art?: string }[];
    targets?: string[];
    /** 排序题按先后列出卡片 id。配对和分类题按 cards 的原始次序列出每张卡对应的目标。 */
    answer: string[];
    hint: string;
    recall: string;
  };
};

export const firstUnits: FirstUnit[] = [
  {
    term: '一上',
    source: 'f8a9bba537d1925c16eced2ff79c6a2ae28804a12caf3ea362c5bbe51062013b',
    lessons: [
      { entry: '天地人@13', ask: '咱俩到窗边找一找，天、地、人都在哪儿？' },
      { entry: '金木水火土@14', ask: '我念“一二三四五”，你能接着往下念吗？' },
      { entry: '口耳目手足@16', ask: '我来做动作，你猜猜我用的是口、耳、目、手、足里的哪一个？' },
      { entry: '日月山川@18', ask: '你挑一个像画的字，能用手在空中画给我猜吗？' },
    ],
    game: {
      title: '给图找个字',
      prompt: '看一看，哪幅图是天，哪幅是地，哪幅是人？',
      kind: 'pair',
      cards: [{ id: 'person', art: 'person' }, { id: 'sky', art: 'sky' }, { id: 'earth', art: 'earth' }],
      targets: ['天', '地', '人'],
      answer: ['人', '天', '地'],
      hint: '抬头看看，再低头看看。',
      recall: '把天、地、人三个字和图画配成对',
    },
  },
  {
    term: '一下',
    source: 'a503884e543a48d0a9763a42c37425665b7893897662b3f029f368ddb1b92269',
    lessons: [
      { entry: '春夏秋冬@7', ask: '要是用手演一演，春风怎么吹，冬雪怎么飘？' },
      { entry: '姓氏歌@9', ask: '咱俩学着《姓氏歌》一问一答，怎么介绍自己的姓？' },
      { entry: '小青蛙@11', ask: '你来当小青蛙，告诉我今天在田里帮了禾苗什么忙？' },
      { entry: '猜字谜@13', ask: '挑一条字谜让我猜，你觉得哪句提示最有用？' },
    ],
    game: {
      title: '四季在哪里',
      prompt: '课文里的风、雨、霜、雪，各在哪个季节？',
      kind: 'pair',
      cards: [
        { id: 'snow', art: 'snow' }, { id: 'frost', art: 'frost' },
        { id: 'breeze', art: 'breeze' }, { id: 'rain', art: 'rain' },
      ],
      targets: ['春', '夏', '秋', '冬'],
      answer: ['冬', '秋', '春', '夏'],
      hint: '看着图，把课文里的四个词慢慢念一遍。',
      recall: '按课文把风、雨、霜、雪配给四季',
    },
  },
  {
    term: '二上',
    source: '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a',
    lessons: [
      { entry: '小蝌蚪找妈妈@6', ask: '小蝌蚪从遇见鲤鱼阿姨到找到妈妈，身上发生了哪些变化？' },
      { entry: '我是什么@10', ask: '要是你是池塘里的一滴水，太阳一晒，你会去哪儿，又怎么回来？' },
      { entry: '植物妈妈有办法@13', ask: '挑一位植物妈妈讲给我听，她的孩子是怎么出门旅行的？' },
    ],
    game: {
      title: '小蝌蚪长大了',
      prompt: '从小蝌蚪到小青蛙，给五幅图排排队。',
      kind: 'order',
      cards: [
        { id: 'legs', art: 'legs' }, { id: 'frog', art: 'frog' }, { id: 'hind', art: 'hind' },
        { id: 'tadpole', art: 'tadpole' }, { id: 'tail', art: 'tail' },
      ],
      answer: ['tadpole', 'hind', 'legs', 'tail', 'frog'],
      hint: '数数有几条腿，再比比尾巴的长短。',
      recall: '按顺序排出小蝌蚪成长的五个阶段',
    },
  },
  {
    term: '二下',
    source: '86f5a17b3d3703e7a49c1f44aab3612d58590070753fbe80b6dd09953cf0fa19',
    lessons: [
      { entry: '古诗二首@6', parts: ['咏柳@6', '村居@7'], ask: '诗里的春风一吹，你眼前的什么东西动起来了？' },
      { entry: '找春天@9', ask: '孩子们把小草当作春天的眉毛，你还记得他们找到了什么吗？' },
      { entry: '开满鲜花的小路@11', ask: '包裹明明空了，小路上怎么开出了这么多花？' },
      { entry: '邓小平爷爷植树@14', ask: '邓爷爷为什么要退后几步看看树苗，后来又做了什么？' },
    ],
    game: {
      title: '诗里的春天',
      prompt: '读读《咏柳》和《村居》，哪一句写到了图上的东西？',
      kind: 'pair',
      cards: [
        { id: 'kite', art: 'kite' }, { id: 'scissors', art: 'scissors' },
        { id: 'willow', art: 'willow' }, { id: 'leaf', art: 'leaf' },
      ],
      targets: ['万条垂下绿丝绦', '不知细叶谁裁出', '二月春风似剪刀', '忙趁东风放纸鸢'],
      answer: ['忙趁东风放纸鸢', '二月春风似剪刀', '万条垂下绿丝绦', '不知细叶谁裁出'],
      hint: '找找诗里的“万条”和“细叶”，再比比两幅柳树图。',
      recall: '给柳枝、柳叶、剪刀和风筝找出对应的诗句',
    },
  },
  {
    term: '三上',
    source: '35169d6d9646a87be2ea84ea5b01de38a92774e26338d43810e8d8f22a558ac3',
    lessons: [
      { entry: '大青树下的小学@7', ask: '要是我也在大青树下，铜钟敲响前后，我会听见什么？' },
      { entry: '花的学校@10', ask: '雨一来，花孩子们就放假了，你能给我讲讲他们怎么过假期吗？' },
      { entry: '不懂就要问@12', ask: '孙中山把书背得那么熟，为什么还要壮着胆子问先生？' },
    ],
    game: {
      title: '大青树下的一天',
      prompt: '想一想，课文里的同学们分别在什么时候做这些事？',
      kind: 'pair',
      cards: [
        { id: 'dance', text: '在大青树下跳孔雀舞' },
        { id: 'salute', text: '向国旗敬礼' },
        { id: 'read', text: '在教室里一起朗读课文' },
      ],
      targets: ['早晨到校', '上课时', '下课后'],
      answer: ['下课后', '早晨到校', '上课时'],
      hint: '想想铜钟敲响前，校园里有哪些声音和动作。',
      recall: '把敬礼、朗读和跳舞放回课文里的校园场景',
    },
  },
  {
    term: '三下',
    source: 'af911d41b10c46908fd82610ecb0ec0f2c62fa8f609947b9748d00ab0d58e141',
    lessons: [
      { entry: '古诗三首@7', parts: ['绝句@7', '惠崇春江晚景@7', '三衢道中@8'], ask: '选一首给我讲讲，诗里的小动物在哪儿，在做什么？' },
      { entry: '燕子@9', ask: '小燕子掠过水面后，湖面上有什么变化？' },
      { entry: '荷花@11', ask: '假如你站在荷花池边，能给我描一描两朵样子不同的荷花吗？' },
      { entry: '昆虫备忘录@13', ask: '要给我写一条昆虫备忘录，你最想记下哪只虫子的什么秘密？' },
    ],
    game: {
      title: '跟着小动物读诗',
      prompt: '三幅画面各藏在哪首诗里？',
      kind: 'pair',
      cards: [
        { id: 'duck', text: '鸭子先觉出江水暖了' },
        { id: 'oriole', text: '绿阴里多了几声黄鹂叫' },
        { id: 'sand', text: '鸳鸯睡在暖暖的沙上' },
      ],
      targets: ['绝句', '惠崇春江晚景', '三衢道中'],
      answer: ['惠崇春江晚景', '三衢道中', '绝句'],
      hint: '读到小动物的名字时，留心它身边的景物。',
      recall: '把鸳鸯、鸭子和黄鹂所在的画面配给三首古诗',
    },
  },
  {
    term: '四上',
    source: 'a79c9ef08600c799c5fe455c27cf5c79437cbc668a86aec2cce6b15fdf9f7981',
    lessons: [
      { entry: '观潮@7', ask: '从听见第一声响到潮头过去，江面在你眼前是怎么变的？' },
      { entry: '繁星@10', ask: '躺在船上看星星时，作者觉得星星在跟他做什么？' },
      { entry: '现代诗二首@12', parts: ['秋晚的江上@12', '花牛歌@13'], ask: '挑一只诗里的动物，讲讲它一动，周围的画面怎么变了？' },
    ],
    game: {
      title: '江潮来了',
      prompt: '从等潮到潮头过去，把听到的、看到的按先后排好。',
      kind: 'order',
      cards: [
        { id: 'line', text: '水天相接处出现白线' },
        { id: 'wake', text: '潮头西去，余波涌来' },
        { id: 'rumble', text: '远处传来闷雷般的响声' },
        { id: 'mist', text: '江面平静，笼着薄雾' },
        { id: 'wall', text: '白浪翻成高高的水墙' },
      ],
      answer: ['mist', 'rumble', 'line', 'wall', 'wake'],
      hint: '人们听见响声时，已经能看见白浪了吗？',
      recall: '按潮来前、潮来时、潮头过后的顺序整理江上的声响和景象',
    },
  },
  {
    term: '四下',
    source: 'b5fd20a972e18a63c6e1f76ab03f9f189d25b8326ed1b5650358e2cab3e8dac1',
    lessons: [
      {
        entry: '古诗词三首@7', parts: ['四时田园杂兴（其二十五）@7', '宿新市徐公店@7', '清平乐·村居@8'],
        ask: '选一句你喜欢的诗词，给我讲讲这幅乡村图里什么在动，什么很安静？',
      },
      { entry: '乡下人家@9', ask: '假如我跟你去乡下做客，你最想带我去房前屋后看哪一处？' },
      { entry: '天窗@12', ask: '从小小的天窗里，孩子们看见了什么，又想象出了什么？' },
      { entry: '三月桃花水@15', ask: '要是闭上眼睛听，三月的桃花水这把“竖琴”会弹出哪些声音？' },
    ],
    game: {
      title: '田园画配诗',
      prompt: '这三幅乡村小景，各是哪一句诗词写的？',
      kind: 'pair',
      cards: [
        { id: 'lotus', text: '小儿子躺在水边剥莲子' },
        { id: 'blossom', text: '麦花白得像雪，菜花稀了' },
        { id: 'chase', text: '孩子追着黄蝴蝶飞跑' },
      ],
      targets: ['麦花雪白菜花稀', '儿童急走追黄蝶', '溪头卧剥莲蓬'],
      answer: ['溪头卧剥莲蓬', '麦花雪白菜花稀', '儿童急走追黄蝶'],
      hint: '把“急走”和“卧”换成平时说的话，想想孩子的姿势。',
      recall: '给田里的花、追蝶的孩子和溪边的小儿各配一句诗词',
    },
  },
  {
    term: '五上',
    source: '86303735a78bed9df039cfb2183c354642d93a5bd6faa2366d94e4196a95b438',
    lessons: [
      { entry: '桂花雨@7', ask: '杭州的桂花也很香，母亲为什么还是惦记着家里那棵树？' },
      { entry: '落花生@10', ask: '父亲为什么拿花生和桃子、石榴、苹果放在一起说？' },
      { entry: '珍珠鸟@12', ask: '小珍珠鸟从怕人到敢趴在“我”肩头睡觉，中间发生了哪些小事？' },
    ],
    game: {
      title: '一场桂花雨',
      prompt: '从家乡到杭州，按课文顺序排好“我”和桂花的故事。',
      kind: 'order',
      cards: [
        { id: 'box', text: '桂花晒干，收进铁盒' },
        { id: 'storm', text: '阴云密布，母亲催着摇花' },
        { id: 'gift', text: '在杭州捡桂花送给母亲' },
        { id: 'shower', text: '抱树使劲摇，花落满身' },
        { id: 'wait', text: '缠着母亲问何时摇花' },
      ],
      answer: ['wait', 'storm', 'shower', 'box', 'gift'],
      hint: '想想母亲起初为什么说还早，后来又为什么着急。',
      recall: '按课文顺序串起盼摇花、摇花、收花和在杭州捡花的往事',
    },
  },
  {
    term: '五下',
    source: '8fb0db8d5364c8118eefada554b90182ec7f6de923e43779eaa7c98efca20f47',
    lessons: [
      {
        entry: '古诗三首@7', parts: ['四时田园杂兴（其三十一）@7', '稚子弄冰@7', '村晚@8'],
        ask: '要是你也能走进诗里，想跟哪个孩子一起玩？他是怎么玩的？',
      },
      { entry: '祖父的园子@9', ask: '“我”跟着祖父干活时闹了什么笑话，祖父又是怎么说的？' },
      { entry: '月是故乡明@13', ask: '看着别处的月亮，作者想起了故乡的哪些童年趣事？' },
      { entry: '梅花魂@15', ask: '外祖父那么珍爱那幅墨梅图，为什么临别时又把它送给了“我”？' },
    ],
    game: {
      title: '诗里的童年',
      prompt: '想象孩子们的动作，给每个孩子找到他所在的古诗。',
      kind: 'pair',
      cards: [
        { id: 'flute', text: '横坐牛背，随口吹笛' },
        { id: 'melon', text: '在桑树荫下学种瓜' },
        { id: 'ice', text: '用彩线穿起冰块，敲着玩' },
      ],
      targets: ['四时田园杂兴（其三十一）', '稚子弄冰', '村晚'],
      answer: ['村晚', '四时田园杂兴（其三十一）', '稚子弄冰'],
      hint: '留心每首诗最后两句，找找写动作和声音的字。',
      recall: '把学种瓜、敲冰和吹笛的孩子配给三首古诗',
    },
  },
  {
    term: '六上',
    source: 'e148a13518a9f081d1faa296c88f349ebceb81d426aa3d357958e93cbe752bd4',
    lessons: [
      { entry: '草原@7', ask: '如果只能选一个场面讲给我听，你会怎么让我感受到草原主人的热情？' },
      { entry: '丁香结@10', ask: '从眼前的丁香花苞，作者怎么就想到了生活里的“结”？' },
      {
        entry: '古诗词三首@13', parts: ['宿建德江@13', '六月二十七日望湖楼醉书@13', '西江月·夜行黄沙道中@14'],
        ask: '挑一首讲给我听，你从哪一处景色猜到了诗人当时的心情？',
      },
    ],
    game: {
      title: '草原上的六个镜头',
      prompt: '每个镜头主要在写草原的景色，还是人们的活动？',
      kind: 'group',
      cards: [
        { id: 'riders', text: '主人们拨转马头引路' },
        { id: 'sheep', text: '羊群像绿毯上的白花' },
        { id: 'river', text: '河水像一条明亮的带子' },
        { id: 'wrestling', text: '小伙子们表演套马、摔跤' },
        { id: 'hills', text: '小丘的翠色流入云际' },
        { id: 'song', text: '姑娘们为客人唱民歌' },
      ],
      targets: ['草原景色', '人物活动'],
      answer: ['人物活动', '草原景色', '草原景色', '人物活动', '草原景色', '人物活动'],
      hint: '先找出每句话主要写的是谁或什么，再看它在做什么。',
      recall: '分辨《草原》里描写景色和人物活动的六个画面',
    },
  },
  {
    term: '六下',
    source: '878f8d7fba64b1f1277be9a5729952ecccbe1cb2c4ba135f9eb668724d20a683',
    lessons: [
      { entry: '北京的春节@7', ask: '要带我逛一回老舍笔下的北京春节，你会选哪一天？那天有什么特别的？' },
      { entry: '腊八粥@13', ask: '粥还没煮好，八儿就盘算着怎么分了，他后来又改了什么主意？' },
      { entry: '古诗三首@16', parts: ['寒食@16', '迢迢牵牛星@16', '十五夜望月@17'], ask: '选一首讲讲，哪个画面最能让你感受到诗里的气氛？' },
      { entry: '藏戏@18', ask: '要是咱俩第一次去看藏戏，你会提醒我留意面具上哪些有意思的地方？' },
    ],
    game: {
      title: '老北京的年历',
      prompt: '按老舍笔下的北京老规矩，把年俗放到年历里。',
      kind: 'pair',
      cards: [
        { id: 'lantern', text: '看各式花灯，吃元宵' },
        { id: 'gather', text: '吃团圆饭，守岁' },
        { id: 'garlic', text: '用醋泡蒜，留着过年吃' },
        { id: 'stove', text: '过小年，送灶王上天' },
        { id: 'visit', text: '上午到亲友家拜年' },
      ],
      targets: ['腊八', '腊月二十三', '除夕', '正月初一', '元宵节'],
      answer: ['元宵节', '除夕', '腊八', '腊月二十三', '正月初一'],
      hint: '想一想，哪些事是为过年做准备，哪些要等到新年才做。',
      recall: '把从腊八到元宵的五种北京年俗配到相应的日子',
    },
  },
];
