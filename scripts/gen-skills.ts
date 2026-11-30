/**
 * 把生成的技能文件写进包根 skills/(入库):pnpm run gen:skills。
 * cotutor-analyze 只生成 references/命令与文件.md、cotutor-tune 只生成 references/字段.md、
 * cotutor-home 只生成 references/ 下的首页语法.md / 命令.md / <首页卡>.md(SKILL.md 手写)、cotutor-workbook、cotutor-textbook、cotutor-vault 只生成 references/命令.md。tests/skills.test.ts 断言入库的和生成的一致,改了源忘了跑,测试会红。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { ANALYZE_SKILL, analyzeSkillGeneratedFiles } from '../src/app/skills/analyze-doc.ts';
import { TUNE_SKILL, tuneSkillGeneratedFiles } from '../src/app/skills/tune-doc.ts';
import { HOME_SKILL, homeSkillGeneratedFiles } from '../src/app/skills/home-doc.ts';
import { WORKBOOK_SKILL, workbookSkillGeneratedFiles } from '../src/app/skills/workbook-doc.ts';
import { TEXTBOOK_SKILL, textbookSkillGeneratedFiles } from '../src/app/skills/textbook-doc.ts';
import { commandsReference } from '../src/app/cli/usage.ts';
import { PACKAGE_SKILLS_DIR } from '../src/app/cli/skills.ts';

export const GENERATED: Record<string, () => Record<string, string>> = {
  [ANALYZE_SKILL]: analyzeSkillGeneratedFiles,
  [TUNE_SKILL]: tuneSkillGeneratedFiles,
  [HOME_SKILL]: homeSkillGeneratedFiles,
  [WORKBOOK_SKILL]: workbookSkillGeneratedFiles,
  [TEXTBOOK_SKILL]: textbookSkillGeneratedFiles,
  'cotutor-vault': () => ({ 'references/命令.md': `# 检查笔记（由命令表生成）\n\n\`\`\`\n${commandsReference(['vault'])}\n\`\`\`\n` }),
};

export function writeGeneratedSkills(base = PACKAGE_SKILLS_DIR): string[] {
  const out: string[] = [];
  for (const [name, files] of Object.entries(GENERATED)) {
    const dir = join(base, name);
    for (const [rel, content] of Object.entries(files())) {
      const file = join(dir, rel);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
      out.push(relative(process.cwd(), file));
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(relative(process.cwd(), process.argv[1]).replace(/\\/g, '/'))) {
  for (const f of writeGeneratedSkills()) process.stdout.write(`${f}\n`);
}
