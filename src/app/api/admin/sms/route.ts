import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import {
  getSmsProvider,
  listSmsLogsForAdmin,
  listSmsTemplates,
} from '@/modules/sms';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;

    const [logs, templates] = await Promise.all([
      listSmsLogsForAdmin(session, cycleId),
      session.role === 'SUPER_ADMIN' ? listSmsTemplates() : Promise.resolve([]),
    ]);

    return jsonOk({
      providerName: getSmsProvider().name,
      hasApiKeyConfigured: Boolean(process.env.SMS_API_KEY),
      logs,
      templates,
    });
  } catch (err) {
    return jsonError(err);
  }
}
