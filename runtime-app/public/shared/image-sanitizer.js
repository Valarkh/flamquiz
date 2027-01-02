export const IMAGE_REJECTED = 'image_rejected';
export const MAX_IMAGE_DIMENSION = 1280;
export const MAX_SOURCE_DIMENSION = 12000;
export const MAX_SOURCE_PIXELS = 40000000;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const IMAGE_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);
export const JPEG_QUALITY = 0.82;

export class ImageRejectedError extends Error {
  constructor() {
    super(IMAGE_REJECTED);
    this.name = 'ImageRejectedError';
    this.code = IMAGE_REJECTED;
  }
}

function rejected() {
  return new ImageRejectedError();
}

function hasJpegSignature(bytes) {
  return bytes.length >= 4
    && bytes[0] === 0xff
    && bytes[1] === 0xd8
    && bytes[2] === 0xff
    && bytes[bytes.length - 2] === 0xff
    && bytes[bytes.length - 1] === 0xd9;
}

export async function sanitizeImage(file, environment = {}) {
  let bitmap = null;
  try {
    const createBitmap = environment.createImageBitmap === undefined
      ? globalThis.createImageBitmap?.bind(globalThis)
      : environment.createImageBitmap;
    const documentObject = environment.document === undefined ? globalThis.document : environment.document;
    const BlobClass = environment.Blob === undefined ? globalThis.Blob : environment.Blob;
    if (!file || typeof createBitmap !== 'function' || !documentObject || typeof documentObject.createElement !== 'function'
      || typeof BlobClass !== 'function' || !(file instanceof BlobClass)
      || !IMAGE_TYPES.includes(file.type) || !Number.isFinite(file.size)
      || file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      throw rejected();
    }
    bitmap = await createBitmap(file);
    if (!bitmap || !Number.isInteger(bitmap.width) || !Number.isInteger(bitmap.height)
      || bitmap.width <= 0 || bitmap.height <= 0
      || bitmap.width > MAX_SOURCE_DIMENSION || bitmap.height > MAX_SOURCE_DIMENSION
      || bitmap.width * bitmap.height > MAX_SOURCE_PIXELS) {
      throw rejected();
    }
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = documentObject.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!context || typeof context.drawImage !== 'function' || typeof canvas.toBlob !== 'function') {
      throw rejected();
    }
    context.drawImage(bitmap, 0, 0, width, height);
    const output = await new Promise((resolve, reject) => {
      try {
        canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY);
      } catch (error) {
        reject(error);
      }
    });
    if (!output || output === file || !(output instanceof BlobClass) || output.size <= 0
      || output.size > MAX_IMAGE_BYTES || output.type !== 'image/jpeg' || typeof output.arrayBuffer !== 'function') {
      throw rejected();
    }
    const bytes = new Uint8Array(await output.arrayBuffer());
    if (!hasJpegSignature(bytes)) throw rejected();
    return output;
  } catch {
    throw rejected();
  } finally {
    if (bitmap) {
      try {
        if (typeof bitmap.close !== 'function') throw rejected();
        bitmap.close();
      } catch {
        throw rejected();
      }
    }
  }
}
