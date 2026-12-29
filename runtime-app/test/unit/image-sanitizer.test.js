import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ImageRejectedError,
  JPEG_QUALITY,
  MAX_IMAGE_DIMENSION,
  sanitizeImage
} from '../../public/legacy/image-sanitizer.js';

const JPEG_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0x00, 0x00, 0xff, 0xd9]);

function jpegBlob(bytes = JPEG_BYTES, type = 'image/jpeg') {
  return new Blob([bytes], { type });
}

function makeHarness(options = {}) {
  const state = { closes: 0, draws: [], toBlobCalls: [], input: null, canvas: null };
  const bitmap = options.bitmap || {
    width: options.width ?? 640,
    height: options.height ?? 480,
    close() { state.closes += 1; }
  };
  const context = options.context === undefined ? {
    drawImage(...args) { state.draws.push(args); }
  } : options.context;
  const canvas = {
    width: 0,
    height: 0,
    getContext() { return context; },
    toBlob(callback, type, quality) {
      state.toBlobCalls.push({ type, quality });
      if (options.toBlobThrow) throw new Error('canvas private detail');
      callback(options.output === undefined ? jpegBlob() : options.output);
    }
  };
  state.canvas = canvas;
  const document = {
    createElement(name) {
      assert.equal(name, 'canvas');
      return canvas;
    }
  };
  const createImageBitmap = options.createImageBitmap === undefined
    ? async input => { state.input = input; return bitmap; }
    : options.createImageBitmap;
  return { state, bitmap, env: { document, createImageBitmap, Blob } };
}

async function assertImageRejected(promise) {
  await assert.rejects(promise, error => {
    assert.ok(error instanceof ImageRejectedError);
    assert.equal(error.name, 'ImageRejectedError');
    assert.equal(error.code, 'image_rejected');
    assert.equal(error.message, 'image_rejected');
    assert.equal(error.cause, undefined);
    return true;
  });
}

test('L1 JPEG et PNG sont décodés puis retournés uniquement comme Blob JPEG neuf et valide', async t => {
  for (const type of ['image/jpeg', 'image/png']) {
    await t.test(type, async () => {
      const input = new Blob([type === 'image/png' ? 'png fixture' : 'jpeg fixture'], { type });
      const harness = makeHarness();
      const output = await sanitizeImage(input, harness.env);
      assert.notStrictEqual(output, input);
      assert.ok(output instanceof Blob);
      assert.equal(output.type, 'image/jpeg');
      assert.ok(output.size > 0);
      assert.strictEqual(harness.state.input, input);
      assert.deepEqual(harness.state.toBlobCalls, [{ type: 'image/jpeg', quality: JPEG_QUALITY }]);
      assert.equal(harness.state.closes, 1);
      const bytes = new Uint8Array(await output.arrayBuffer());
      assert.deepEqual([...bytes], [...JPEG_BYTES]);
    });
  }
});

test('L1 une image surdimensionnée est ramenée à 1600 px sans déformation du ratio', async () => {
  const harness = makeHarness({ width: 3200, height: 1800 });
  const output = await sanitizeImage(jpegBlob(), harness.env);
  assert.ok(output instanceof Blob);
  assert.equal(harness.state.canvas.width, MAX_IMAGE_DIMENSION);
  assert.equal(harness.state.canvas.height, 900);
  assert.deepEqual(harness.state.draws[0].slice(1), [0, 0, 1600, 900]);
  assert.equal(harness.state.closes, 1);
});

test('L1 une image portrait est limitée sur son plus long côté', async () => {
  const harness = makeHarness({ width: 1200, height: 2400 });
  await sanitizeImage(jpegBlob(), harness.env);
  assert.equal(harness.state.canvas.width, 800);
  assert.equal(harness.state.canvas.height, 1600);
});

test('L1 une petite image conserve ses dimensions et n’est pas agrandie', async () => {
  const harness = makeHarness({ width: 320, height: 200 });
  await sanitizeImage(jpegBlob(), harness.env);
  assert.equal(harness.state.canvas.width, 320);
  assert.equal(harness.state.canvas.height, 200);
  assert.deepEqual(harness.state.draws[0].slice(1), [0, 0, 320, 200]);
});

test('L1 un fichier corrompu est refusé sans retourner l’original', async () => {
  const input = jpegBlob();
  const harness = makeHarness({
    createImageBitmap: async () => { throw new Error('corrupt private detail'); }
  });
  await assertImageRejected(sanitizeImage(input, harness.env));
  assert.equal(harness.state.closes, 0);
  assert.equal(harness.state.toBlobCalls.length, 0);
});

test('L1 createImageBitmap indisponible produit image_rejected', async () => {
  const harness = makeHarness({ createImageBitmap: null });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.toBlobCalls.length, 0);
});

test('L1 des dimensions décodées invalides sont refusées et le Bitmap est fermé', async () => {
  const harness = makeHarness({ width: 0, height: 480 });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
  assert.equal(harness.state.toBlobCalls.length, 0);
});

test('L1 un contexte canvas absent produit image_rejected et ferme le Bitmap', async () => {
  const harness = makeHarness({ context: null });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
  assert.equal(harness.state.toBlobCalls.length, 0);
});

test('L1 une exception drawImage produit image_rejected et ferme le Bitmap', async () => {
  const harness = makeHarness({
    context: { drawImage() { throw new Error('draw private detail'); } }
  });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 toBlob null produit image_rejected et ferme le Bitmap', async () => {
  const harness = makeHarness({ output: null });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
  assert.equal(harness.state.toBlobCalls.length, 1);
});

test('L1 toBlob qui lève une exception produit image_rejected et ferme le Bitmap', async () => {
  const harness = makeHarness({ toBlobThrow: true });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 un Blob vide est refusé et le Bitmap est fermé', async () => {
  const harness = makeHarness({ output: new Blob([], { type: 'image/jpeg' }) });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 un type de sortie incorrect est refusé', async () => {
  const harness = makeHarness({ output: jpegBlob(JPEG_BYTES, 'image/png') });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 une signature JPEG incorrecte est refusée', async () => {
  const harness = makeHarness({ output: jpegBlob(Uint8Array.from([1, 2, 3, 4])) });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 un JPEG tronqué sans marqueur de fin est refusé', async () => {
  const harness = makeHarness({ output: jpegBlob(JPEG_BYTES.slice(0, -2)) });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 le fichier original ne peut jamais être retourné comme sortie toBlob', async () => {
  const input = jpegBlob();
  const harness = makeHarness({ output: input });
  await assertImageRejected(sanitizeImage(input, harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 un objet qui n’est pas un Blob est refusé', async () => {
  const harness = makeHarness({
    output: { size: 10, type: 'image/jpeg', arrayBuffer: async () => JPEG_BYTES.buffer }
  });
  await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
  assert.equal(harness.state.closes, 1);
});

test('L1 close est appelé en succès et une erreur de close reste structurée', async t => {
  await t.test('succès', async () => {
    const harness = makeHarness();
    await sanitizeImage(jpegBlob(), harness.env);
    assert.equal(harness.state.closes, 1);
  });
  await t.test('échec de close', async () => {
    const harness = makeHarness();
    harness.bitmap.close = () => {
      harness.state.closes += 1;
      throw new Error('close private detail');
    };
    await assertImageRejected(sanitizeImage(jpegBlob(), harness.env));
    assert.equal(harness.state.closes, 1);
  });
});

test('L1 les erreurs ne divulguent ni nom de fichier ni détail interne', async () => {
  const input = jpegBlob();
  Object.defineProperty(input, 'name', { value: 'enfant-secret.jpg' });
  const harness = makeHarness({
    createImageBitmap: async () => { throw new Error('GPS secret and child name'); }
  });
  await assert.rejects(sanitizeImage(input, harness.env), error => {
    assert.equal(error.code, 'image_rejected');
    assert.equal(error.message, 'image_rejected');
    assert.ok(!String(error).includes('enfant-secret'));
    assert.ok(!String(error).includes('GPS secret'));
    assert.equal(error.cause, undefined);
    return true;
  });
});
