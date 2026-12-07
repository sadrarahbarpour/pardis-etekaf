import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { getSystemSettings, updateSystemSettings } from '@/modules/settings/service';

const settingsSchema = z.object({
  systemTitle: z.string().min(2).optional(),
  publicBaseUrl: z.string().url('نشانی عمومی باید یک URL معتبر باشد.').optional(),
  capacityMode: z.enum(['RESERVED_ON_SUBMIT', 'APPROVED_ONLY']).optional(),
  enableApplicantPhoto: z.boolean().optional(),
  certificateRequireAttendance: z.boolean().optional(),
  certificateOfficialText: z.string().min(10).optional(),
  paymentCardNumber: z.string().max(40).optional(),
  paymentCardOwner: z.string().max(100).optional(),
  paymentBankName: z.string().max(80).optional(),
  paymentInstructions: z.string().max(500).optional(),
});

export async function GET() {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const settings = await getSystemSettings();
    return jsonOk({ settings });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'تنظیمات نامعتبر است.');
    }

    const before = await getSystemSettings();
    const settings = await updateSystemSettings(parsed.data, session.userId);
    await logAudit({
      session,
      action: 'SYSTEM_SETTINGS_UPDATED',
      entityType: 'system_settings',
      entityId: 'global',
      beforeData: before as unknown as Record<string, unknown>,
      afterData: settings as unknown as Record<string, unknown>,
    });

    return jsonOk({ settings });
  } catch (err) {
    return jsonError(err);
  }
}
