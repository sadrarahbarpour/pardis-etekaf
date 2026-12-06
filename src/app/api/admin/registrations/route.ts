import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import {
  createPublicRegistration,
  listRegistrationsForAdmin,
} from '@/modules/registrations/service';

const adminCreateSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  nationalCode: z.string().min(10),
  birthDateJalali: z.string().min(8),
  gender: z.enum(['MALE', 'FEMALE']),
  mobile: z.string().min(10),
  phaseId: z.string().uuid(),
  parentMobile: z.string().optional().nullable(),
  cycleMosqueId: z.string().uuid(),
  allowDuplicateOverride: z.boolean().optional(),
  familyRole: z.enum(['PARENT', 'CHILD']).optional().nullable(),
  parentNationalCode: z.string().optional().nullable(),
});

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const mosqueId = url.searchParams.get('mosqueId') || undefined;
    const statusParam = url.searchParams.get('status') || undefined;
    const genderParam = url.searchParams.get('gender') || undefined;
    const search = url.searchParams.get('search') || undefined;

    const registrations = await listRegistrationsForAdmin(session, {
      cycleId,
      mosqueId,
      status:
        statusParam && ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(statusParam)
          ? (statusParam as 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED')
          : undefined,
      gender:
        genderParam && ['MALE', 'FEMALE'].includes(genderParam)
          ? (genderParam as 'MALE' | 'FEMALE')
          : undefined,
      search,
    });

    return jsonOk({ registrations });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    // ثبت‌نام استثنایی (مانند کد ملی تکراری) مخصوص مدیر اصلی است
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = adminCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات ثبت‌نام معتبر نیست.');
    }

    const res = await createPublicRegistration(parsed.data, {
      allowDuplicateOverride: Boolean(parsed.data.allowDuplicateOverride),
      bypassWindowCheck: true,
      actorSession: session,
    });
    return jsonOk(res, 201);
  } catch (err) {
    return jsonError(err);
  }
}
