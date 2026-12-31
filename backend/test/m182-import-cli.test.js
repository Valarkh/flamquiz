import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createSyntheticBatch } from "../../tests/fixtures/m182/synthetic-batch.js";

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const script = join(root, "backend/scripts/import-editorial.mjs");
const clone = value => JSON.parse(JSON.stringify(value));

function workspace(t) {
  const directory = mkdtempSync(join(tmpdir(), "flamquiz-m182-cli-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function run(args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8" });
}

function binding(contentVersion = "content-resource-synthetique-v1") {
  return {
    contentId: "content-resource-synthetique",
    contentVersion,
    quizId: "catalogue-test-synthetique-m182-resource",
    quizVersion: "v-publication-synthetique-1"
  };
}

function nextVersion(previous) {
  const next = clone(previous);
  next.batchId = "batch-synthetique-m182-v2";
  for (const content of [...next.lessons, ...next.resources]) {
    content.previousVersion = content.contentVersion;
    content.contentVersion = `${content.contentVersion}-v2`;
  }
  next.lessons[0].questions[0].questionVersion = "source-q1-v2";
  next.lessons[0].questions[0].revisionLink.resource.contentVersion = next.resources[0].contentVersion;
  return next;
}

test("M182 CLI — le rapport local expose les candidats sans soumettre ni publier", t => {
  const directory = workspace(t);
  const input = join(directory, "batch.json");
  const output = join(directory, "report.json");
  const batch = createSyntheticBatch();
  writeJson(input, batch);
  const before = readFileSync(input, "utf8");
  const result = run([input, "--output", output]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
  assert.equal(readFileSync(input, "utf8"), before);
  const report = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(report.valid, true);
  assert.equal(report.submissionReady, false);
  assert.equal(report.candidates.length, 2);
  assert.deepEqual(report.publication, { submitted: false, published: false, aiCalls: 0 });
  const source = report.candidates.find(candidate => candidate.kind === "lesson");
  const resource = report.candidates.find(candidate => candidate.kind === "resource");
  assert.equal(source.submission, null);
  assert.equal(source.blockingReasons[0].code, "RESOURCE_BINDING_REQUIRED");
  assert.ok(resource.submission);
  assert.equal(resource.submission.payload.contentProductionVersion, 1);
  assert.equal(resource.submission.payload.questions[0].contentClassification.level, "SIMPLE");
  assert.match(resource.title, /TEST SYNTHÉTIQUE M182 — NE PAS PUBLIER/);
});

test("M182 CLI — les bindings rendent la source prête sans aucune commande de publication", t => {
  const directory = workspace(t);
  const input = join(directory, "batch.json");
  const bindings = join(directory, "bindings.json");
  writeJson(input, createSyntheticBatch());
  const blocked = run([input, "--require-submission-ready"]);
  assert.equal(blocked.status, 1);
  const blockedReport = JSON.parse(blocked.stderr);
  assert.equal(blockedReport.valid, false);
  assert.ok(blockedReport.errors.some(error => error.code === "RESOURCE_BINDING_REQUIRED"));
  writeJson(bindings, [binding()]);
  const ready = run(["--bindings", bindings, "--require-submission-ready", input]);
  assert.equal(ready.status, 0, ready.stderr);
  const report = JSON.parse(ready.stdout);
  assert.equal(report.submissionReady, true);
  const source = report.candidates.find(candidate => candidate.kind === "lesson");
  assert.equal(source.submission.payload.revisionLinks[0].resource.quizId, binding().quizId);
  assert.equal(source.submission.payload.revisionResourceContractVersion, 1);
  assert.deepEqual(report.publication, { submitted: false, published: false, aiCalls: 0 });
});

test("M182 CLI — un lot mal formé produit des erreurs stables et aucun candidat", t => {
  const directory = workspace(t);
  const input = join(directory, "batch.json");
  const output = join(directory, "errors.json");
  const batch = createSyntheticBatch();
  batch.lessons[0].questions[0].correctChoiceIds = [];
  writeJson(input, batch);
  const result = run([input, "--output", output]);
  assert.equal(result.status, 1);
  const report = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(report.valid, false);
  assert.equal(report.candidates, undefined);
  assert.ok(report.errors.some(error => error.code === "CORRECT_ANSWER_REQUIRED"
    && error.contentId === "content-source-synthetique"
    && error.field.includes("correctChoiceIds")));
  assert.deepEqual(report.publication, { submitted: false, published: false, aiCalls: 0 });
});

test("M182 CLI — le précédent lot et les nouvelles versions sont traçables", t => {
  const directory = workspace(t);
  const previous = createSyntheticBatch();
  const next = nextVersion(previous);
  const previousPath = join(directory, "previous.json");
  const nextPath = join(directory, "next.json");
  const bindingsPath = join(directory, "bindings.json");
  writeJson(previousPath, previous);
  writeJson(nextPath, next);
  writeJson(bindingsPath, [binding(next.resources[0].contentVersion)]);
  const result = run([nextPath, "--previous", previousPath, "--bindings", bindingsPath, "--require-submission-ready"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.report.preservedPreviousVersions.length, 2);
  assert.equal(report.candidates.find(candidate => candidate.kind === "lesson").submission.payload.editorialContent.previousVersion, previous.lessons[0].contentVersion);
});

test("M182 CLI — les arguments dangereusement ambigus sont refusés sans écraser les entrées", t => {
  const directory = workspace(t);
  const input = join(directory, "batch.json");
  writeJson(input, createSyntheticBatch());
  const before = readFileSync(input, "utf8");
  const same = run([input, "--output", input]);
  assert.equal(same.status, 1);
  assert.equal(readFileSync(input, "utf8"), before);
  assert.equal(JSON.parse(same.stderr).errors[0].code, "CLI_INVALID");
  const unknown = run([input, "--publish"]);
  assert.equal(unknown.status, 1);
  assert.equal(JSON.parse(unknown.stderr).errors[0].code, "CLI_INVALID");
  const help = run(["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /without network, AI, submission or publication/);
});
