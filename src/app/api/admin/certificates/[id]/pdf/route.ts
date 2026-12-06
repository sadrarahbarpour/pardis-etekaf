import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { renderCertificatePdf } from '@/modules/certificates/service';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const { buffer, certificateNumber } = await renderCertificatePdf(id, session);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="certificate-${certificateNumber}.pdf"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
