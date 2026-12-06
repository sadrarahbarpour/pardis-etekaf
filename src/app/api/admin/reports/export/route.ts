import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { exportReportExcel, exportReportPdf } from '@/modules/reports/service';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const format = url.searchParams.get('format') === 'pdf' ? 'pdf' : 'xlsx';
    const datasetParam = url.searchParams.get('dataset');
    const dataset =
      datasetParam === 'servants' || datasetParam === 'summary' ? datasetParam : 'registrations';
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const mosqueId = url.searchParams.get('mosqueId') || undefined;

    if (format === 'pdf') {
      const pdfBuf = await exportReportPdf(session, { cycleId, mosqueId });
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="pardis-etekaf-report.pdf"',
        },
      });
    }

    const xlsxBuf = await exportReportExcel(session, { cycleId, mosqueId, dataset });
    return new NextResponse(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="pardis-etekaf-${dataset}.xlsx"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
