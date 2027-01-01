import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTapSummary } from './ci-command.mjs';

export const SCENARIOS = {
  'b1-l3': {
    normal: {
      executed: ['M170-B1 L3: guest separation, atomic bootstrap, permissions, real conversion and revocation'],
      skipped: ['M170-B1 L3: autoconfirmation never grants adult rights without OTP proof']
    },
    autoconfirm: {
      executed: ['M170-B1 L3: autoconfirmation never grants adult rights without OTP proof'],
      skipped: [
        'M170-B1 L3: guest separation, atomic bootstrap, permissions, real conversion and revocation',
        'M170-B1 L3: conversionStatus refuse un appareil révoqué pendant une lecture concurrente'
      ]
    }
  },
  'b1-e2e': {
    normal: {
      executed: ['M170-B1 Chromium+backend réel : invité, niveau, refus parental, reprise et conversion OTP'],
      skipped: ['M170-B1 Chromium+backend réel : autoconfirmation sans preuve OTP reste invitée']
    },
    autoconfirm: {
      executed: ['M170-B1 Chromium+backend réel : autoconfirmation sans preuve OTP reste invitée'],
      skipped: ['M170-B1 Chromium+backend réel : invité, niveau, refus parental, reprise et conversion OTP']
    }
  },
  'b2-l3': {
    normal: {
      executed: ['M170-B2 L3 — quota total, concurrence, récupération et transfert adulte réel'],
      skipped: []
    }
  },
  'b2-e2e': {
    normal: {
      executed: [
        'M170-B2 Chromium+backend réel : solde invité, publication, erreurs et épuisement',
        'P9-R2 L3 : assainissement fail-closed, zéro effet SQL sur refus et octets provider assainis'
      ],
      skipped: []
    }
  }
};

function testEntries(text) {
  const entries = [];
  for (const line of String(text).split(/\r?\n/)) {
    const match = /^\s*(not\s+)?ok\s+\d+\s+-\s+(.*?)\s*(?:#\s*(SKIP|TODO)\b(.*))?$/i.exec(line);
    if (!match) continue;
    entries.push({
      name: match[2],
      failed: Boolean(match[1]),
      skipped: Boolean(match[3]),
      reason: match[4]?.trim() || null
    });
  }
  return entries;
}

export function evaluateCoverage(text, kind, mode = 'normal') {
  const scenario = SCENARIOS[kind]?.[mode];
  if (!scenario) throw new Error(`Unknown coverage scenario: ${kind}/${mode}`);
  const summary = parseTapSummary(text);
  const entries = testEntries(text);
  const missingExecuted = scenario.executed.filter(required => !entries.some(entry => !entry.skipped && !entry.failed && entry.name.includes(required)));
  const missingSkipped = scenario.skipped.filter(required => !entries.some(entry => entry.skipped && entry.name.includes(required)));
  const unjustifiedSkips = entries.filter(entry => entry.skipped && !entry.reason).map(entry => entry.name);
  const expectedSkips = scenario.skipped.length;
  const failures = [];
  if ((summary.tests || 0) === 0) failures.push('no-test-result');
  if ((summary.fail || 0) !== 0) failures.push('tap-failure');
  if ((summary.skipped || 0) !== expectedSkips) failures.push(`expected-${expectedSkips}-skips`);
  if (missingExecuted.length > 0) failures.push('missing-executed-scenario');
  if (missingSkipped.length > 0) failures.push('missing-expected-skip');
  if (unjustifiedSkips.length > 0) failures.push('missing-skip-justification');
  return {
    ok: failures.length === 0,
    kind,
    mode,
    summary,
    expectedSkips,
    missingExecuted,
    missingSkipped,
    unjustifiedSkips,
    failures
  };
}

function main(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    if (!['--tap', '--kind', '--mode'].includes(key)) throw new Error(`Unknown argument: ${key}`);
    options[key.slice(2)] = args[index + 1];
  }
  if (!options.tap || !options.kind) throw new Error('Usage: check-m170-coverage.mjs --tap <file> --kind <b1-l3|b1-e2e|b2-l3|b2-e2e> [--mode normal|autoconfirm]');
  const result = evaluateCoverage(readFileSync(resolve(options.tap), 'utf8'), options.kind, options.mode || 'normal');
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`M170 coverage check failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}
