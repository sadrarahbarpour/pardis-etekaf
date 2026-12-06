import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'storage', 'uploads');
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // ۲ مگابایت

type AllowedMime = 'image/png' | 'image/jpeg' | 'image/webp';

function detectImageType(buffer: Buffer): { mime: AllowedMime; ext: string } | null {
  if (buffer.length < 12) return null;
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export async function saveUploadedImage(
  file: File,
  folder: 'photos' | 'logos' | 'backgrounds'
): Promise<string> {
  if (file.size === 0) {
    throw new Error('فایل انتخاب‌شده خالی است.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const detected = detectImageType(buffer);
  if (!detected) {
    throw new Error('فرمت تصویر باید PNG، JPG یا WebP معتبر باشد.');
  }

  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });

  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const fullPath = path.join(dir, filename);
  await fs.writeFile(fullPath, buffer);

  return `${folder}/${filename}`;
}

export async function readUploadedFile(relativePath: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(UPLOAD_ROOT, normalized);
  if (!fullPath.startsWith(UPLOAD_ROOT + path.sep)) {
    return null;
  }

  try {
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    return { buffer, contentType };
  } catch {
    return null;
  }
}
