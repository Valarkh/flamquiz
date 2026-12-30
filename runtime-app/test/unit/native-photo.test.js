import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_NATIVE_PHOTOS,
  MAX_NATIVE_PHOTO_BYTES,
  validateNativePhotoFiles,
  sanitizeNativePhotoFiles,
  nativePhotoPrompt,
  nativePhotoErrorMessage
} from "../../src/native-photo.js";

function file(type = "image/png", size = 1024) {
  return { type, size };
}

test("photo native : 1 à 3 fichiers JPEG, PNG ou WebP de 4 Mio maximum", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp"]) {
    assert.equal(validateNativePhotoFiles([file(type)]), true);
  }
  assert.equal(validateNativePhotoFiles(Array.from({ length: MAX_NATIVE_PHOTOS }, () => file())), true);
  assert.equal(validateNativePhotoFiles([file("image/png", MAX_NATIVE_PHOTO_BYTES)]), true);
  const invalid = [
    [],
    Array.from({ length: MAX_NATIVE_PHOTOS + 1 }, () => file()),
    [file("image/gif")],
    [file("image/png", 0)],
    [file("image/png", MAX_NATIVE_PHOTO_BYTES + 1)],
    [null]
  ];
  for (const files of invalid) assert.throws(() => validateNativePhotoFiles(files), error => error.code === "AI_IMAGES_INVALID" || error.code === "AI_IMAGE_INVALID");
});

test("photo native : toutes les images sont assainies avant de retourner une quelconque donnée", async () => {
  const files = [file("image/png"), file("image/jpeg"), file("image/webp")];
  const calls = [];
  const images = await sanitizeNativePhotoFiles(files, async input => {
    calls.push(input);
    return new Blob(["jpeg"], { type: "image/jpeg" });
  });
  assert.equal(calls.length, 3);
  assert.equal(images.length, 3);
  assert.ok(images.every(image => image.type === "image/jpeg"));
  await assert.rejects(
    sanitizeNativePhotoFiles(files, async input => {
      if (input === files[1]) {
        const error = new Error("private-file-name.png");
        error.code = "image_rejected";
        throw error;
      }
      return new Blob(["jpeg"], { type: "image/jpeg" });
    }),
    error => error.code === "image_rejected"
  );
});

test("photo native : une sortie non JPEG, vide ou trop grande est refusée", async () => {
  for (const output of [
    new Blob(["png"], { type: "image/png" }),
    new Blob([], { type: "image/jpeg" }),
    { type: "image/jpeg", size: MAX_NATIVE_PHOTO_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(0) }
  ]) {
    await assert.rejects(
      sanitizeNativePhotoFiles([file()], async () => output),
      error => error.code === "AI_IMAGE_INVALID"
    );
  }
});

test("photo native : prompt D-B conservé et erreurs sans nom de fichier ni détail interne", () => {
  const prompt = nativePhotoPrompt("6e");
  assert.match(prompt, /élève de 6e\. Crée 8 questions/);
  assert.doesNotMatch(prompt, /1 à 8 questions/);
  assert.match(prompt, /"choiceIds"|"choices"/);
  const message = nativePhotoErrorMessage({ code: "image_rejected", message: "secret-file-name.png" });
  assert.doesNotMatch(message, /secret-file-name|private|createImageBitmap|toBlob/);
  assert.match(nativePhotoErrorMessage({ code: "AI_GENERATION_OUTCOME_UNKNOWN" }), /incertain/);
});
