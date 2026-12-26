/** 第 61 页试点曾发布的两版公开签名清单，供家庭更新和运行故障模拟共用。测试不需要签名私钥。 */
import { MATH_2B_SOURCE } from '../src/schema/book-squares.ts';
import type { ProgramPatch } from '../src/schema/program-patch.ts';

export const record: ProgramPatch = {
  v: 1, source: MATH_2B_SOURCE, extractor: 20, zone: '61-1.4', revision: 14, bytes: 420116,
  sha256: 'bcbd65a4cb81ffed293ca522466b3434c5249e041904572d547a7c526b757956', minCotutor: '0.6.6',
  signature: 'GEILepto5rEG3I0DFoXJlfHuRQggMrMIBVeO+dkHRAzG2W0OVg+81/vzGvAwThztb26ZGxkrqyIoDT7m9/o1CA==',
};
export const next: ProgramPatch = { ...record, revision: 15, bytes: 412057,
  sha256: '3caaca29745c3eb155dd959f6ea06e1b948aca8b42cd9854fbce83d6758bd034',
  signature: 'vqB0RQyn637ddQ0BxsepQI9YoG35Vly07ODLuLEs6gx7aqQEPAgbylea6aCCBs0VacBRpwQY5DFWzpRkYTLKAw==',
};
