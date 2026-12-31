#!/usr/bin/env node
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { LESSON_CATALOGUE } from "../src/lesson-catalogue.js";
import {
  EDITORIAL_IMPORT_CONTRACT_VERSION,
  EditorialImportError,
  compileEditorialBatch,
  submissionForCandidate
} from "../../runtime/src/editorial-import.js";

const USAGE = `Usage:
  backend/scripts/import-editorial.mjs <batch.json> [--output report.json] [--bindings bindings.json] [--previous previous.json] [--require-submission-ready]

Validate and compile an editorial batch without network, AI, submission or publication.
Bindings must be a JSON array of published M174 resource identities.`;

function usageError(message) {
  const error = new Error(message);
  error.exitCode = 1;
  throw error;
}

async function readJson(path, label) {
  let source;
  try {
    source = await readFile(path, "utf8");
  } catch (error) {
    usageError(`Unable to read ${label}: ${error.message}`);
  }
  try {
    return JSON.parse(source);
  } catch (error) {
    usageError(`Invalid JSON in ${label}: ${error.message}`);
  }
}

function parseArguments(argv) {
  if (argv.includes("--help") || argv.includes("-h")) return { help: true };
  const result = { batchPath: null, output: null, bindings: null, previous: null, requireReady: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      if (result.batchPath) usageError("Exactly one batch JSON path is required");
      result.batchPath = argument;
      continue;
    }
    if (argument === "--require-submission-ready") {
      result.requireReady = true;
      continue;
    }
    const key = { "--output": "output", "--bindings": "bindings", "--previous": "previous" }[argument];
    if (!key) usageError(`Unknown option: ${argument}`);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) usageError(`${argument} requires a path`);
    result[key] = value;
    index += 1;
  }
  if (!result.batchPath) usageError("Exactly one batch JSON path is required");
  return result;
}

function serializedCandidate(candidate) {
  return {
    contentId: candidate.contentId,
    contentVersion: candidate.contentVersion,
    kind: candidate.kind,
    lessonId: candidate.lessonId,
    editorialKey: candidate.editorialKey,
    editorialStatus: candidate.editorialStatus,
    title: candidate.title,
    payload: candidate.payload,
    submission: candidate.submissionReady ? submissionForCandidate(candidate) : null,
    rightsEvidence: candidate.rightsEvidence,
    reviewSources: candidate.reviewSources,
    sourceQuestionMap: candidate.sourceQuestionMap,
    submissionReady: candidate.submissionReady,
    blockingReasons: candidate.blockingReasons,
    submissionBytes: candidate.submissionBytes
  };
}

async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function run(argv) {
  const args = parseArguments(argv);
  if (args.help) return { exitCode: 0, output: USAGE };
  const batchPath = resolve(args.batchPath);
  const outputPath = args.output ? resolve(args.output) : null;
  const bindingPath = args.bindings ? resolve(args.bindings) : null;
  const previousPath = args.previous ? resolve(args.previous) : null;
  const inputs = [batchPath, bindingPath, previousPath].filter(Boolean);
  if (outputPath && inputs.includes(outputPath)) usageError("The output path must differ from every input path");
  const batch = await readJson(batchPath, "batch");
  const resourceBindings = bindingPath ? await readJson(bindingPath, "bindings") : undefined;
  if (resourceBindings !== undefined && !Array.isArray(resourceBindings)) usageError("Bindings JSON must be an array");
  const previousBatch = previousPath ? await readJson(previousPath, "previous batch") : undefined;
  try {
    const compiled = compileEditorialBatch(batch, {
      lessonCatalogue: LESSON_CATALOGUE,
      resourceBindings,
      previousBatch
    });
    const candidates = compiled.candidates.map(serializedCandidate);
    const notReady = candidates.flatMap(candidate => candidate.blockingReasons.map(reason => ({ ...reason, field: `candidates.${candidate.contentId}.${reason.field}` })));
    if (args.requireReady && notReady.length > 0) {
      const error = new EditorialImportError(notReady, compiled.report);
      error.exitCode = 1;
      throw error;
    }
    const output = {
      contractVersion: EDITORIAL_IMPORT_CONTRACT_VERSION,
      batchId: compiled.batchId,
      valid: true,
      submissionReady: candidates.every(candidate => candidate.submissionReady),
      report: compiled.report,
      candidates,
      publication: compiled.publication
    };
    if (outputPath) await writeJson(outputPath, output);
    return { exitCode: 0, output: outputPath ? "" : `${JSON.stringify(output, null, 2)}\n`, outputValue: output };
  } catch (error) {
    if (!(error instanceof EditorialImportError)) throw error;
    const output = {
      contractVersion: EDITORIAL_IMPORT_CONTRACT_VERSION,
      valid: false,
      errors: error.errors,
      report: error.report,
      publication: { submitted: false, published: false, aiCalls: 0 }
    };
    if (outputPath) await writeJson(outputPath, output);
    return { exitCode: 1, output: outputPath ? "" : `${JSON.stringify(output, null, 2)}\n`, outputValue: output };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await run(process.argv.slice(2));
    if (result.output) {
      const stream = result.exitCode === 0 ? process.stdout : process.stderr;
      stream.write(result.output);
    }
    process.exitCode = result.exitCode;
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ valid: false, errors: [{ code: "CLI_INVALID", contentId: "batch", field: "arguments", message: error.message }] }, null, 2)}\n`);
    process.exitCode = 1;
  }
}
