// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, test } from 'vitest';

// Decision 0027: "today" and "this month" are the user's, not UTC's. Read them through
// todayIso() / currentPeriod() in src/lib/format.ts, which use the user's stored time zone.
const UTC_CLOCK_READ = /new Date\(\)\s*\.toISOString\(\)\s*\.slice\(\s*0\s*,\s*(?:7|10)\s*\)/;

function sourceFiles(directory: string): Array<string> {
  const files: Array<string> = [];
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      files.push(path);
    }
  }
  return files;
}

describe('the browser never reads the UTC clock for a calendar day or month', () => {
  test('src has no new Date().toISOString().slice(0, 7|10)', () => {
    const offenders = sourceFiles(join(process.cwd(), 'src'))
      .filter((file) => UTC_CLOCK_READ.test(readFileSync(file, 'utf8')))
      .map((file) => relative(process.cwd(), file));
    expect(offenders, 'Use todayIso() or currentPeriod() from @/lib/format (decision 0027).').toEqual([]);
  });
});
