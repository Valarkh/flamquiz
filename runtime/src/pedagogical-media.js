import { getNearTransferCheck } from "./pedagogical-feedback.js";

export const PEDAGOGICAL_CONTRACT_VERSION = 1;
export const MAX_MEDIA_BYTES = 16384;
export const MAX_QUIZ_MEDIA_BYTES = 24576;
export const MAX_MEDIA_WIDTH = 1600;
export const MAX_MEDIA_HEIGHT = 1200;

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MEDIA_KEYS = ["mediaId", "questionId", "questionVersion", "mimeType", "width", "height", "bytes", "sha256", "dataBase64", "alt"];
const SVG_TAGS = new Set(["svg", "title", "desc", "g", "rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text"]);
const SVG_ATTRIBUTES = new Set([
  "xmlns", "width", "height", "viewBox", "role", "aria-label", "x", "y", "rx", "ry", "cx", "cy", "r",
  "x1", "x2", "y1", "y2", "points", "d", "fill", "stroke", "stroke-width", "stroke-linecap",
  "stroke-linejoin", "font-family", "font-size", "font-weight", "text-anchor", "transform", "opacity",
  "data-cube", "data-view", "data-height"
]);
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function identifier(value) {
  return typeof value === "string" && IDENTIFIER.test(value);
}

function text(value, maximum) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum;
}

function rotateRight(value, bits) {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const bitLength = bytes.length * 8;
  const paddedLength = (((bytes.length + 9) + 63) >> 6) << 6;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
  view.setUint32(paddedLength - 4, bitLength >>> 0, false);
  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const words = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) words[index] = view.getUint32(offset + index * 4, false);
    for (let index = 16; index < 64; index += 1) {
      const s0 = rotateRight(words[index - 15], 7) ^ rotateRight(words[index - 15], 18) ^ (words[index - 15] >>> 3);
      const s1 = rotateRight(words[index - 2], 17) ^ rotateRight(words[index - 2], 19) ^ (words[index - 2] >>> 10);
      words[index] = (words[index - 16] + s0 + words[index - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let index = 0; index < 64; index += 1) {
      const s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choice = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + choice + K[index] + words[index]) >>> 0;
      const s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + majority) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    hash[0] = (hash[0] + a) >>> 0; hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0; hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0; hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0; hash[7] = (hash[7] + h) >>> 0;
  }
  return Array.from(hash, value => value.toString(16).padStart(8, "0")).join("");
}

function decodeBase64(value) {
  if (typeof value !== "string" || !value || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return null;
  try {
    const binary = atob(value);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    let canonical = "";
    for (const byte of bytes) canonical += String.fromCharCode(byte);
    return btoa(canonical) === value ? bytes : null;
  } catch {
    return null;
  }
}

function attributesOf(source) {
  const attributes = new Map();
  const pattern = /([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*"([^"]*)"/g;
  let match;
  while ((match = pattern.exec(source))) {
    if (attributes.has(match[1])) return null;
    attributes.set(match[1], match[2]);
  }
  const remainder = source.replace(pattern, "").replace(/[\s/]/g, "");
  return remainder ? null : attributes;
}

function validSvg(bytes, width, height) {
  let source;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return false;
  }
  if (!source.startsWith("<svg") || !source.endsWith("</svg>") || /<!|<!--|\?/.test(source)) return false;
  const tags = source.match(/<[^>]*>/g) || [];
  const withoutTags = source.replace(/<[^>]*>/g, "");
  if (withoutTags.includes("<") || withoutTags.includes(">")) return false;
  let root = null;
  for (const tag of tags) {
    const match = /^<(\/?)([A-Za-z][A-Za-z0-9:-]*)([\s\S]*?)\/?>$/.exec(tag);
    if (!match || !SVG_TAGS.has(match[2])) return false;
    const attributes = attributesOf(match[3]);
    if (!attributes) return false;
    for (const [name, value] of attributes) {
      if (!SVG_ATTRIBUTES.has(name) || /[<>]/.test(value) || /url\s*\(|https?:|\/\/|data:/i.test(value)) {
        if (name !== "xmlns" || value !== "http://www.w3.org/2000/svg") return false;
      }
    }
    if (!match[1] && !root) root = { name: match[2], attributes };
  }
  if (!root || root.name !== "svg" || root.attributes.get("xmlns") !== "http://www.w3.org/2000/svg") return false;
  return root.attributes.get("width") === String(width)
    && root.attributes.get("height") === String(height)
    && root.attributes.get("viewBox") === `0 0 ${width} ${height}`;
}

function validPng(bytes, width, height) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 24 || signature.some((byte, index) => bytes[index] !== byte)) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return view.getUint32(16, false) === width && view.getUint32(20, false) === height;
}

function validMedia(media, question, seenIds) {
  if (!isRecord(media) || Object.keys(media).some(key => !MEDIA_KEYS.includes(key))) return false;
  if (!identifier(media.mediaId) || seenIds.has(media.mediaId)) return false;
  if (media.questionId !== question.questionId || media.questionVersion !== question.questionVersion) return false;
  if (!["image/svg+xml", "image/png"].includes(media.mimeType)) return false;
  if (!Number.isSafeInteger(media.width) || media.width < 1 || media.width > MAX_MEDIA_WIDTH
    || !Number.isSafeInteger(media.height) || media.height < 1 || media.height > MAX_MEDIA_HEIGHT
    || !Number.isSafeInteger(media.bytes) || media.bytes < 1 || media.bytes > MAX_MEDIA_BYTES
    || !SHA256.test(media.sha256) || !text(media.alt, 500)) return false;
  const bytes = decodeBase64(media.dataBase64);
  if (!bytes || bytes.length !== media.bytes || sha256Bytes(bytes) !== media.sha256) return false;
  const dimensionsValid = media.mimeType === "image/svg+xml"
    ? validSvg(bytes, media.width, media.height)
    : validPng(bytes, media.width, media.height);
  if (!dimensionsValid) return false;
  seenIds.add(media.mediaId);
  return true;
}

function validFeedback(question) {
  if (question.feedbackByChoice === undefined) return true;
  const feedback = question.feedbackByChoice;
  if (!isRecord(feedback) || Object.keys(feedback).length === 0) return false;
  return Object.entries(feedback).every(([key, value]) => {
    const index = Number(key);
    return String(index) === key && Number.isSafeInteger(index) && index >= 0 && index < question.choices.length
      && index !== question.answer && text(value, 240);
  });
}

function validSourceRefs(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) return false;
  return value.every(reference => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && value.length <= 500;
    } catch {
      return false;
    }
  });
}

function validTransfer(question) {
  if (question.transferCheck === undefined) {
    return question.hasTransferCheck === undefined && question.transferCheckId === undefined
      || question.hasTransferCheck === true && identifier(question.transferCheckId);
  }
  if (question.hasTransferCheck !== undefined || question.transferCheckId !== undefined) return false;
  const transfer = question.transferCheck;
  if (!isRecord(transfer) || !identifier(transfer.id) || !validFeedback(transfer)) return false;
  return getNearTransferCheck(question) !== null;
}

function hasContractFields(quiz) {
  return quiz.pedagogicalContractVersion !== undefined || quiz.questions?.some(question => isRecord(question)
    && ["questionId", "questionVersion", "mediaRequired", "media", "feedbackByChoice", "transferCheck", "hasTransferCheck", "transferCheckId", "sourceRefs", "provenance"]
      .some(key => question[key] !== undefined));
}

export function isValidPedagogicalContract(quiz) {
  if (!isRecord(quiz) || !Array.isArray(quiz.questions) || !hasContractFields(quiz)) return true;
  if (quiz.pedagogicalContractVersion !== PEDAGOGICAL_CONTRACT_VERSION) return false;
  const questionIds = new Set();
  const mediaIds = new Set();
  let mediaBytes = 0;
  for (const question of quiz.questions) {
    if (!isRecord(question) || !identifier(question.questionId) || questionIds.has(question.questionId)
      || !identifier(question.questionVersion) || !validSourceRefs(question.sourceRefs)
      || !text(question.provenance, 1000) || !validFeedback(question) || !validTransfer(question)) return false;
    questionIds.add(question.questionId);
    if (question.mediaRequired !== undefined && typeof question.mediaRequired !== "boolean") return false;
    if (question.media === undefined) {
      if (question.mediaRequired === true) return false;
      continue;
    }
    if (!Array.isArray(question.media) || question.media.length < 1 || question.media.length > 2) return false;
    for (const media of question.media) {
      if (!validMedia(media, question, mediaIds)) return false;
      mediaBytes += media.bytes;
      if (mediaBytes > MAX_QUIZ_MEDIA_BYTES) return false;
    }
  }
  return true;
}

export function createChildQuiz(quiz) {
  const child = clone(quiz);
  for (const question of child.questions || []) {
    if (question.transferCheck !== undefined) {
      question.transferCheckId = question.transferCheck.id;
      question.hasTransferCheck = true;
      delete question.transferCheck;
    }
  }
  return child;
}

export function mediaDataUrl(media) {
  if (!isRecord(media) || !["image/svg+xml", "image/png"].includes(media.mimeType) || typeof media.dataBase64 !== "string") {
    throw new TypeError("invalid pedagogical media");
  }
  return `data:${media.mimeType};base64,${media.dataBase64}`;
}
