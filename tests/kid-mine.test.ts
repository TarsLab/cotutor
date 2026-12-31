/**
 * 孩子首页右下角「我的」(src/app/http/kid-mine.ts、src/ui/kid/mine.ts):能挑的样子随首页下发;换样子、换老师站哪边写进 cotutor.json,家长端跟着变;
 * 家长自己填的头像换走了还在(avatarOwn),去 figshot 搭之前也记;别的一概不收;设了 PIN 孩子照样能换。页面上的点按走 scripts/probe-home.mjs。
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { check, done } from './_check.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-mine-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { createAccess, setPin } = await import('../src/app/http/access.ts');

interface Face { value: string | null; shown: string; label: string; on: boolean }
interface Home { hand: string; tutors: { name: string; avatar: string | null; faces: Face[] }[] }

const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const file = join(root, 'cotutor.json');
const cfg = (): { kid: { hand?: string }; tutors: Record<string, { avatar?: string; avatarOwn?: string; display?: string }> } => JSON.parse(readFileSync(file, 'utf8'));
const c0 = cfg();
c0.tutors['science-tutor'] = { display: '科学老师', subject: '科学', avatar: '🔬' } as never;
c0.tutors['art-tutor'] = { display: '美术老师', subject: '美术', hidden: true } as never;
writeFileSync(file, JSON.stringify(c0, null, 2));
const ctx = createContext(loadWorkspace(root), { access: createAccess() });
const call = (method: string, p: string, body?: unknown) => route(method, p, ctx, body);
const put = async (body: unknown): Promise<number> => (await call('PUT', '/api/kid/mine', body)).status;
const kid = async (): Promise<Home> => (await call('GET', '/api/kid/home')).json as Home;
const tutor = async (name: string) => (await kid()).tutors.find((t) => t.name === name)!;
const on = (t: { faces: Face[] }): string => t.faces.filter((f) => f.on).map((f) => f.shown).join();

// ---- 能挑的 ----
const cn = await tutor('chinese-tutor');
check('没写头像的主科:木钉娃娃排第一、亮着,后面是学科字和六个小图', on(cn) === 'factory:chinese.webp' && cn.faces[0].value === null && cn.faces.map((f) => f.shown).join() === 'factory:chinese.webp,语,📖,✏️,🌱,🦉,🐼,⭐', JSON.stringify(cn.faces));
const sc = await tutor('science-tutor');
check('家长自己填的补在最前、亮着;没有出厂图的没有娃娃', on(sc) === '🔬' && sc.faces[0].shown === '🔬' && sc.faces[1].shown === '科' && sc.faces.length === 8, JSON.stringify(sc.faces));

// ---- 换样子 ----
check('换成小熊猫:写进 cotutor.json,首页马上是它', (await put({ tutor: 'chinese-tutor', avatar: '🐼' })) === 200 && cfg().tutors['chinese-tutor'].avatar === '🐼' && (await tutor('chinese-tutor')).avatar === '🐼' && on(await tutor('chinese-tutor')) === '🐼');
check('本来就在表里的,换走不另记', !('avatarOwn' in cfg().tutors['chinese-tutor']));
check('家长端「样子与声音」跟着变', ((await call('GET', '/api/parent/tutors/chinese-tutor/look')).json as { avatar: { current: string } }).avatar.current === '🐼');
check('换回木钉娃娃:删掉那一项', (await put({ tutor: 'chinese-tutor', avatar: null })) === 200 && !('avatar' in cfg().tutors['chinese-tutor']));
check('科学换走 🔬:记下来,还在最前', (await put({ tutor: 'science-tutor', avatar: '科' })) === 200 && cfg().tutors['science-tutor'].avatarOwn === '🔬' && (await tutor('science-tutor')).faces[0].shown === '🔬' && on(await tutor('science-tutor')) === '科');
check('再换一张也还在,换得回去', (await put({ tutor: 'science-tutor', avatar: '⭐' })) === 200 && (await put({ tutor: 'science-tutor', avatar: '🔬' })) === 200 && on(await tutor('science-tutor')) === '🔬' && (await tutor('science-tutor')).faces.filter((f) => f.shown === '🔬').length === 1);

// ---- 自己搭一个:figshot 存盘直接改 avatar ----
const c1 = cfg(); delete c1.tutors['science-tutor'].avatarOwn; writeFileSync(file, JSON.stringify(c1, null, 2)); await ctx.reload();
check('去搭之前记下自己填的那张', (await call('POST', '/api/kid/mine/build', { tutor: 'science-tutor' })).status === 200 && cfg().tutors['science-tutor'].avatarOwn === '🔬' && cfg().tutors['science-tutor'].avatar === '🔬');
const before = readFileSync(file, 'utf8');
check('没有要记的就不动文件', (await call('POST', '/api/kid/mine/build', { tutor: 'chinese-tutor' })).status === 200 && readFileSync(file, 'utf8') === before);
mkdirSync(join(root, 'avatars'), { recursive: true });
writeFileSync(join(root, 'avatars', 'science-tutor.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
const c2 = cfg(); c2.tutors['science-tutor'].avatar = 'avatars/science-tutor.png'; writeFileSync(file, JSON.stringify(c2, null, 2)); await ctx.reload();
const built = await tutor('science-tutor');
check('搭好回来:人仔亮着,🔬 还在', on(built) === 'avatars/science-tutor.png' && built.faces[0].shown === '🔬', JSON.stringify(built.faces));

// ---- 每张图各有地址 ----
const pic = (name: string, shown: string) => call('GET', `/api/kid/avatar/${name}?a=${encodeURIComponent(shown)}`);
check('没换上的也取得到图:娃娃、人仔', (await pic('chinese-tutor', 'factory:chinese.webp')).contentType === 'image/webp' && (await pic('science-tutor', 'avatars/science-tutor.png')).file === join(root, 'avatars', 'science-tutor.png'));
for (const subject of ['chinese', 'math', 'english']) {
  const turn = await call('GET', `/api/kid/avatar/${subject}-tutor?a=factory:${subject}.webp&turn=1`);
  const strip = turn.file ? await loadImage(readFileSync(turn.file)) : null;
  const c = createCanvas(320, 320).getContext('2d');
  // 头发盖着半边，露出额头的那半边就是脸朝的方向
  const brow = (frame: number): number => {
    c.clearRect(0, 0, 320, 320);
    c.drawImage(strip!, -320 * frame, 0);
    const { data } = c.getImageData(0, 105, 320, 30);
    let sum = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200 && data[i] > 175 && data[i + 2] > 120 && data[i] > data[i + 2] + 25) { sum += (i / 4) % 320; n++; }
    return sum / n;
  };
  check(subject + ' 的转身图：九格，第一格脸朝右，最后一格脸朝左', turn.contentType === 'image/webp' && strip?.width === 2880 && strip.height === 320 && brow(0) > 175 && brow(8) < 145, `${strip?.width}×${strip?.height} ${strip && brow(0)} ${strip && brow(8)}`);
}
check('没有两面的头像取不到转身图', (await call('GET', '/api/kid/avatar/science-tutor?a=avatars/science-tutor.png&turn=1')).status === 404 && (await call('GET', '/api/kid/avatar/science-tutor?turn=1')).status === 404);
writeFileSync(join(root, 'avatars', 'secret.png'), 'x');
check('不在可挑里的图、别位老师的、越界的都 404', (await Promise.all([pic('chinese-tutor', 'avatars/secret.png'), pic('chinese-tutor', 'avatars/science-tutor.png'), pic('chinese-tutor', 'factory:../../package.json'), pic('chinese-tutor', '../x.png'), pic('nobody-tutor', '🐼')])).every((r) => r.status === 404));

// ---- 老师站哪边 ----
check('站右边:写 kid.hand,首页和家长端设置都跟着变', (await put({ hand: 'left' })) === 200 && cfg().kid.hand === 'left' && (await kid()).hand === 'left' && ((await call('GET', '/api/parent/settings')).json as { hand: string }).hand === 'left');
check('站回左边:缺省的不留在文件里', (await put({ hand: 'right' })) === 200 && !('hand' in cfg().kid));

// ---- 只收这两样 ----
const same = readFileSync(file, 'utf8');
const bad = [undefined, [], {}, { hand: 'up' }, { hand: 'left', resumeHours: 9 }, { tutor: 'chinese-tutor' }, { tutor: 'chinese-tutor', avatar: '💣' }, { tutor: 'chinese-tutor', avatar: 'avatars/secret.png' },
  { tutor: 'chinese-tutor', avatar: '🐼', voice: 'x' }, { tutor: 'nobody-tutor', avatar: '🐼' }, { tutor: 'art-tutor', avatar: '🐼' }, { tutor: 'chinese-tutor', avatar: '🐼', hand: 'left' }];
check('别的都 400,文件不动:不认的值、没列出来的脸、多带的键、没有的或藏着的老师', (await Promise.all(bad.map(put))).every((s) => s === 400) && (await call('POST', '/api/kid/mine/build', { tutor: 'art-tutor' })).status === 400 && readFileSync(file, 'utf8') === same);
check('方法不对 405', (await call('GET', '/api/kid/mine')).status === 405 && (await call('PUT', '/api/kid/mine/build', {})).status === 405);

// ---- 设了 PIN ----
await setPin('1234');
check('设了 PIN:孩子的平板照样能换,家长端的设置要凭证', (await route('PUT', '/api/kid/mine', ctx, { hand: 'left' }, 'anon')).status === 200 && (await route('PATCH', '/api/parent/settings', ctx, { kid: { hand: 'right' } }, 'anon', { secure: true })).status === 401 && cfg().kid.hand === 'left');

done();
