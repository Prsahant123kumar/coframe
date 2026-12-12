// Turns a file the person picked into something safe to upload:
// checks it, shrinks it, and returns it as a Blob ready to send to the server.

export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_SIDE = 2048; // longest side, in pixels, after shrinking

export interface PreparedImage {
  blob: Blob;
  fileName: string;
  width: number;
  height: number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = url;
  });
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('Use a PNG, JPG or WebP image.');
  if (file.size > MAX_FILE_BYTES) throw new Error('That image is over 10 MB. Choose a smaller one.');

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    if (!longest) throw new Error('Could not read that image.');

    // Never enlarge: only shrink pictures bigger than MAX_SIDE.
    const ratio = Math.min(1, MAX_SIDE / longest);
    const width = Math.max(1, Math.round(img.naturalWidth * ratio));
    const height = Math.max(1, Math.round(img.naturalHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not process this image.');
    ctx.drawImage(img, 0, 0, width, height);

    // JPEG stays JPEG. PNG and WebP become PNG so transparency is kept.
    const isJpeg = file.type === 'image/jpeg';
    const mime = isJpeg ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.9));
    if (!blob) throw new Error('Your browser could not process this image.');

    return { blob, fileName: isJpeg ? 'image.jpg' : 'image.png', width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}