// Client-side image validation and compression before upload.
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ACCEPT_ATTR = 'image/jpeg,image/png,image/webp';
export const MAX_INPUT_BYTES = 15 * 1024 * 1024; // what we accept from the device
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // what we store (matches bucket limit)
const MAX_DIMENSION = 2000;

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return `"${file.name}" is not a supported image. Please use JPG, PNG or WebP.`;
  }
  if (file.size > MAX_INPUT_BYTES) {
    return `"${file.name}" is too large (${(file.size / 1048576).toFixed(1)} MB). The limit is 15 MB.`;
  }
  return null;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function decode(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* fall through */ }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This image could not be read.'));
    img.src = URL.createObjectURL(file);
  });
}

/** Resize to max 2000px and re-encode as WebP (or JPEG). Returns a Blob with .type set. */
export async function compressImage(file) {
  const src = await decode(file);
  const w = src.width, h = src.height;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
  const cw = Math.round(w * scale), ch = Math.round(h * scale);
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cw, ch);
  if (src.close) src.close();

  let blob = await canvasToBlob(canvas, 'image/webp', 0.84);
  if (!blob || blob.type !== 'image/webp') blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
  // Keep the original if it was already small and our version is not smaller.
  if (blob && blob.size >= file.size && file.size <= MAX_UPLOAD_BYTES && scale === 1) return file;
  if (!blob) throw new Error('This image could not be processed.');
  if (blob.size > MAX_UPLOAD_BYTES) {
    const smaller = await canvasToBlob(canvas, 'image/jpeg', 0.7);
    if (smaller && smaller.size <= MAX_UPLOAD_BYTES) return smaller;
    throw new Error('This image is still larger than 5 MB after compression.');
  }
  return blob;
}

export function extensionFor(type) {
  return { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[type] || 'jpg';
}
