import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { listCardTemplates, upsertCardTemplate } from '@/modules/cards/service';

const templateSchema = z.object({
  id: z.string().uuid().optional(),
  cycleId: z.string().uuid().optional().nullable(),
  mosqueId: z.string().uuid().optional().nullable(),
  cardType: z.enum(['MOTAKAF', 'KHADEM']).optional(),
  name: z.string().min(2, 'نام قالب الزامی است.'),
  logoPath: z.string().optional().nullable(),
  backgroundImagePath: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  config: z.object({
    primaryColor: z.string().min(4),
    accentColor: z.string().min(4),
    textColor: z.string().min(4),
    headerTitle: z.string().min(2),
    subtitle: z.string().min(2),
    footerText: z.string(),
    showPhoto: z.boolean(),
    showProgramType: z.boolean(),
  }),
});

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const templates = await listCardTemplates(cycleId);
    return jsonOk({ templates });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = templateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات قالب نامعتبر است.');
    }

    const template = await upsertCardTemplate(parsed.data);
    await logAudit({
      session,
      mosqueId: template.mosqueId,
      action: parsed.data.id ? 'CARD_TEMPLATE_UPDATED' : 'CARD_TEMPLATE_CREATED',
      entityType: 'card_template',
      entityId: template.id,
      afterData: { name: template.name, mosqueId: template.mosqueId, cycleId: template.cycleId },
    });
    return jsonOk({ template }, parsed.data.id ? 200 : 201);
  } catch (err) {
    return jsonError(err);
  }
}
