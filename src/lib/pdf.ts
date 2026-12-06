import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

let cachedFontCss: string | null = null;

async function getEmbeddedVazirmatnCss(): Promise<string> {
  if (cachedFontCss) return cachedFontCss;
  const fontsDir = path.resolve(process.cwd(), 'public', 'fonts');
  const [regularBuf, boldBuf] = await Promise.all([
    fs.readFile(path.join(fontsDir, 'Vazirmatn-Regular.ttf')),
    fs.readFile(path.join(fontsDir, 'Vazirmatn-Bold.ttf')),
  ]);
  const regularB64 = regularBuf.toString('base64');
  const boldB64 = boldBuf.toString('base64');

  cachedFontCss = `
    @font-face {
      font-family: 'Vazirmatn';
      src: url('data:font/ttf;base64,${regularB64}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Vazirmatn';
      src: url('data:font/ttf;base64,${boldBuf.toString('base64') || boldB64}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
  `;
  return cachedFontCss;
}

export function findHeadlessBrowserPath(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function renderHtmlToPdfBuffer(innerHtml: string, title = 'سند رسمی'): Promise<Buffer> {
  const browserPath = findHeadlessBrowserPath();
  if (!browserPath) {
    throw new Error('مرورگر Headless برای تولید PDF فارسی روی سرور یافت نشد.');
  }

  const fontCss = await getEmbeddedVazirmatnCss();
  const fullHtml = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    ${fontCss}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
  </style>
</head>
<body>
  ${innerHtml}
</body>
</html>`;

  const tmpDir = path.join(os.tmpdir(), `pardis-pdf-${crypto.randomUUID()}`);
  await fs.mkdir(tmpDir, { recursive: true });
  const htmlPath = path.join(tmpDir, 'doc.html');
  const pdfPath = path.join(tmpDir, 'doc.pdf');
  const userDataDir = path.join(tmpDir, 'profile');

  try {
    await fs.writeFile(htmlPath, fullHtml, 'utf8');
    const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}`;

    await execFileAsync(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--no-pdf-header-footer',
        `--user-data-dir=${userDataDir}`,
        `--print-to-pdf=${pdfPath}`,
        fileUrl,
      ],
      { timeout: 30000 }
    );

    return await fs.readFile(pdfPath);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
