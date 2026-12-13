// Command-line API test for Campusly AI.
//
//   pnpm campusly:test            run every check (Groq, Gemini, Nemotron Super VL, Embed, Rerank, Parse)
//   pnpm campusly:test groq       run one check: groq | gemini | nvidia | embed | rerank | parse
//
// It reads supabase/functions/.env and uses the SAME configuration and test code as the deployed
// "campusly-admin-test" function. Keys are never printed.

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_TARGETS, runAllTests, runTest, type TargetId, type TestReport } from '../supabase/functions/_shared/campusly/selftest.ts';

const here = dirname(fileURLToPath(import.meta.url));
const envFile = resolve(here, '../supabase/functions/.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#') && m[2] && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
} else {
  console.log(`(No ${envFile} found. Only environment variables already set will be used.)\n`);
}

function print(r: TestReport): void {
  const yn = (v: boolean | null) => (v === null ? 'not tested' : v ? 'yes' : 'NO');
  console.log(`${r.passed ? 'PASS' : 'FAIL'}  ${r.label}`);
  console.log(`      model:            ${r.model}`);
  console.log(`      endpoint:         ${r.endpoint}`);
  console.log(`      key:              ${r.key}`);
  console.log(`      authenticated:    ${yn(r.authenticated)}`);
  console.log(`      endpoint replied: ${yn(r.endpointResponded)}`);
  console.log(`      model accessible: ${yn(r.modelAccessible)}`);
  console.log(`      response time:    ${r.responseMs === null ? '-' : `${r.responseMs} ms`}`);
  for (const c of r.checks) console.log(`      ${c.ok ? '[ok]  ' : '[FAIL]'} ${c.name}: ${c.detail}`);
  if (r.error) console.log(`      error:            ${r.error}`);
  console.log('');
}

const arg = process.argv[2];
let reports: TestReport[];
if (arg && arg !== 'all') {
  if (!ALL_TARGETS.includes(arg as TargetId)) {
    console.error(`Unknown test "${arg}". Use one of: ${ALL_TARGETS.join(', ')}, all`);
    process.exit(2);
  }
  reports = [await runTest(arg as TargetId)];
} else {
  const all = await runAllTests();
  console.log(`Provider order: ${all.order.join(' -> ')}\n`);
  reports = all.reports;
}
reports.forEach(print);
const failed = reports.filter((r) => !r.passed).length;
console.log(failed === 0 ? 'All checks passed.' : `${failed} of ${reports.length} checks did not pass.`);
process.exit(failed === 0 ? 0 : 1);
