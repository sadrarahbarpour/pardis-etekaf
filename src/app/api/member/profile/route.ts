import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireMemberAuth, updateMemberProfile } from '@/modules/members/service';

const profileSchema = z.object({
  firstName: z.string().min(2, 'لطفاً نام خود را وارد کنید.'),
  lastName: z.string().min(2, 'لطفاً نام خانوادگی خود را وارد کنید.'),
  nationalCode: z.string().min(10, 'کد ملی باید ۱۰ رقم باشد.'),
  birthDateJalali: z.string().min(8, 'تاریخ تولد را به صورت کامل وارد کنید.'),
  gender: z.enum(['MALE', 'FEMALE']),
  phaseId: z.string().uuid('لطفاً فاز محل سکونت خود را انتخاب کنید.'),
  parentMobile: z.string().optional().nullable(),
});

export async function PATCH(req: Request) {
  try {
    const session = await requireMemberAuth();
    const body = await req.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات پروفایل کامل نیست.');
    }

    const updated = await updateMemberProfile(session.memberId, parsed.data);
    return jsonOk({
      member: {
        memberId: updated.id,
        mobile: updated.mobile,
        fullName: updated.fullName,
        firstName: updated.firstName,
        lastName: updated.lastName,
        nationalCode: updated.nationalCode,
        birthDateJalali: updated.birthDateJalali,
        gender: updated.gender,
        phaseId: updated.phaseId,
        phaseName: updated.phaseName,
        parentMobile: updated.parentMobile,
        profileCompleted: updated.profileCompleted,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
