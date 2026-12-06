import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { jsonError } from '@/lib/http';
import { getSystemSettings } from '@/modules/settings/service';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const format = url.searchParams.get('format') === 'svg' ? 'svg' : 'png';
    const settings = await getSystemSettings();
    const targetUrl = `${settings.publicBaseUrl.replace(/\/+$/, '')}/register`;

    if (format === 'svg') {
      const svg = await QRCode.toString(targetUrl, {
        type: 'svg',
        width: 360,
        margin: 2,
        errorCorrectionLevel: 'M',
      });
      return new NextResponse(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': 'inline; filename="pardis-etekaf-qr.svg"',
        },
      });
    }

    const pngBuffer = await QRCode.toBuffer(targetUrl, {
      type: 'png',
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': 'inline; filename="pardis-etekaf-qr.png"',
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
