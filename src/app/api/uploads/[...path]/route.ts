import { NextResponse } from 'next/server';
import { readUploadedFile } from '@/lib/storage';

export async function GET(
  _req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return NextResponse.json({ ok: false, error: 'مسیر فایل نامعتبر است.' }, { status: 400 });
  }
  const relPath = segments.join('/');
  const file = await readUploadedFile(relPath);
  if (!file) {
    return NextResponse.json({ ok: false, error: 'فایل یافت نشد.' }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
