/**
 * 家长选在学、首页进门和听写共用的课本清单。一次列全家的 PDF、读一次档案，再按老师取。
 * 书在八月先换，档案里的暑假和课程入口仍留在原年级。配置只记册名，打开的话题认完整文件名。
 */
import { bookEdition, canonicalSubject, englishSeriesTitle, type Workspace } from '../schema/index.ts';
import { localDate } from '../shared/time.ts';
import { bookHalf, listBooks, pickBook } from './textbook-pdf.ts';
import { scanVault } from './vault.ts';
import { gradeNumber, pickNotes, semesterAt } from './vault-notes.ts';

export const bookTitle = (file: string) => file.replace(/\.pdf$/i, '');

export function volume(file: string) {
  const name = bookTitle(file);
  const m = /([一二三四五六七八九十]+)年级\s*([上下])册(?:-(.+))?/.exec(name);
  if (!m || gradeNumber(m[1]) < 1) return { term: null, order: Infinity, label: englishSeriesTitle(name) ?? name, version: '', edition: '' };
  const term = m[1] + '年级' + m[2], version = m[3] ?? '';
  return { term, order: gradeNumber(m[1]) * 2 + Number(m[2] === '下'),
    label: term + '册', version, edition: bookEdition(file)?.edition ?? version };
}

export function bookSeason(now: Date, profile?: Record<string, string>) {
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const date = month === 8 ? year + '-09-01' : localDate(now);
  const semester = profile?.semester?.trim().replace(/册$/, '') || semesterAt(profile?.school_start ?? '', date);
  const grade = semester?.match(/^(.+年级)/)?.[1] ?? null;
  const half = semester?.endsWith('下') ? '下册' : semester?.endsWith('上') ? '上册' : bookHalf(now);
  const term = grade ? grade + half.slice(0, 1) : null;
  // 没有年级的家庭也能在换学期时结束手选。手填 semester 时尊重家长指定的学期。
  const season = term ?? String(year - Number(month === 1)) + '-' + half;
  return { grade, half, term, season };
}

type Preference = { book?: string; bookTerm?: string; shelf?: string[] };

export function selectBooks(files: string[], now: Date, date: ReturnType<typeof bookSeason>, prefs: Preference) {
  const records = files.map(file => ({ file, ...volume(file) })).sort((a, b) => a.order - b.order);
  const all = records.map(r => r.file);
  const series = all.filter(file => englishSeriesTitle(file) !== null);
  const current = records.filter(r => date.term ? r.term === date.term : r.file.includes(date.half));
  const books = current.map(r => r.file);
  const choice = prefs.book && bookTitle(prefs.book);
  const preferred = choice && all.find(file => bookTitle(file) === choice);
  // 旧配置没有选择日期。有明确的档案学期时，只在这一册仍是当期教材时沿用。
  // 校外系列按级别进阶。只要还在书架上，手选这一册就一直有效。
  const chosen = preferred && (series.includes(preferred) || (prefs.bookTerm ? prefs.bookTerm === date.season : !date.term || books.includes(preferred)));
  const edition = choice && volume(choice).edition;
  const same = edition ? current.filter(r => r.edition === edition) : [];
  const pool = same.length ? same : current;
  const unambiguous = date.term || new Set(pool.map(r => r.term ?? r.file)).size === 1;
  const automatic = all.length === 1 ? all[0] : unambiguous ? pickBook(pool.map(r => r.file), now) : null;
  const active = chosen ? preferred : automatic;
  const shelf = new Set(prefs.shelf?.map(bookTitle));
  const extra = all.filter(f => f !== active && shelf.has(bookTitle(f)));
  const visible = active ? [active, ...extra] : extra;
  const labels = new Map(records.map(r => [r.file, r]));
  const choices = visible.map(file => {
    const { label, version } = labels.get(file)!;
    const clash = visible.some(f => f !== file && labels.get(f)?.label === label);
    return { file, label: clash && version ? label + ' · ' + version : label };
  });
  return { ...date, all, books, series, active: active || null, chosen: Boolean(chosen), extra, choices };
}

export async function bookShelf(ws: Workspace, now: Date) {
  const [vault, files] = await Promise.all([scanVault(ws), listBooks(ws.paths.textbooks, null)]);
  const { profile } = pickNotes(vault.notes, vault.files, { date: localDate(now) });
  const season = bookSeason(now, profile?.props);
  return (tutor: string) => {
    const t = ws.config.tutors[tutor];
    const subject = canonicalSubject(t?.subject);
    return selectBooks(files.filter(f => !subject || f.includes(subject)), now, season, t ?? {});
  };
}

export async function tutorBooks(ws: Workspace, tutor: string, now: Date) {
  return (await bookShelf(ws, now))(tutor);
}
