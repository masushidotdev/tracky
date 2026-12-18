// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, test } from 'vitest';

// Decision 0027: "today" and "this month" are the user's, not UTC's.
// Server code in convex/ must convert wall-clock instants through localDate()/localPeriod()
// in convex/lib/localDate.ts (using getUserTimeZone/resolveTimeZone), never by reading UTC
// calendar parts directly off the wall clock.
const UTC_CLOCK_READS = [
  /new Date\(\s*(?:now|Date\.now\(\))?\s*\)\s*\.toISOString\(\)\s*\.slice\(\s*0\s*,\s*(?:7|10)\s*\)/,
  /new Date\(\s*(?:now|Date\.now\(\))?\s*\)\s*\.toISOString\(\)/,
  /new Date\(\s*(?:now|Date\.now\(\))?\s*\)\s*\.getUTC(?:FullYear|Month|Date)\(\)/,
];

// Explicit allowlist of non-user-facing or foundational files:
// - convex/lib/localDate.ts: the single timezone conversion helper (UTC fallback if Intl fails).
// - convex/migrations.ts: historical one-off data repair migration.
const ALLOWLIST = new Set(['convex/lib/localDate.ts', 'convex/migrations.ts']);

function sourceFiles(directory: string): Array<string> {
  const files: Array<string> = [];
  for (const entry of readdirSync(directory)) {
    if (entry === '_generated') continue;
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.ts$/.test(entry) && !/\.test\.ts$/.test(entry)) {
      files.push(path);
    }
  }
  return files;
}

describe('the server never reads the UTC wall clock for a user calendar day, month, or year', () => {
  test('convex/ has no raw UTC wall-clock date reads outside the allowlist', () => {
    const offenders = sourceFiles(join(process.cwd(), 'convex'))
      .map((file) => ({
        rel: relative(process.cwd(), file),
        content: readFileSync(file, 'utf8'),
      }))
      .filter(({ rel }) => !ALLOWLIST.has(rel))
      .filter(({ content }) => UTC_CLOCK_READS.some((pattern) => pattern.test(content)))
      .map(({ rel }) => rel);

    expect(
      offenders,
      'Use localDate() or localPeriod() from convex/lib/localDate.ts with getUserTimeZone() (decision 0027).',
    ).toEqual([]);
  });
});
