import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { saveUploadedImage } from '@/lib/storage';
import { requireMemberAuth } from '@/modules/members/service';
import { createPublicRegistration } from '@/modules/registrations/service';
import { getSystemSettings } from '@/modules/settings/service';

const selfRegisterSchema = z.object({
  registerFor: z.literal('SELF').default('SELF'),
  cycleMosqueId: z.string().uuid('انتخاب مسجد الزامی است.'),
  familyRole: z.enum(['PARENT', 'CHILD']).optional().nullable(),
  parentNationalCode: z.string().optional().nullable(),
  familyGroupId: z.string().uuid().optional().nullable(),
  paymentMethod: z.enum(['CARD_TO_CARD', 'AT_MOSQUE']).optional(),
  paymentReceiptData: z.string().optional().nullable(),
  paymentReference: z.string().max(60).optional().nullable(),
});

const companionRegisterSchema = z.object({
  registerFor: z.literal('COMPANION'),
  firstName: z.string().min(2, 'نام باید حداقل ۲ حرف باشد.'),
  lastName: z.string().min(2, 'نام خانوادگی باید حداقل ۲ حرف باشد.'),
  nationalCode: z.string().min(10, 'کد ملی باید ۱۰ رقم باشد.'),
  birthDateJalali: z.string().min(8, 'تاریخ تولد الزامی است.'),
  gender: z.enum(['MALE', 'FEMALE']),
  mobile: z.string().min(10, 'شماره همراه الزامی است.'),
  phaseId: z.string().uuid('محل سکونت باید انتخاب شود.'),
  parentMobile: z.string().optional().nullable(),
  cycleMosqueId: z.string().uuid('انتخاب مسجد الزامی است.'),
  familyRole: z.enum(['PARENT', 'CHILD']).optional().nullable(),
  parentNationalCode: z.string().optional().nullable(),
  familyGroupId: z.string().uuid().optional().nullable(),
  paymentMethod: z.enum(['CARD_TO_CARD', 'AT_MOSQUE']).optional(),
  paymentReceiptData: z.string().optional().nullable(),
  paymentReference: z.string().max(60).optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const member = await requireMemberAuth();
    const contentType = req.headers.get('content-type') || '';
    let payload: Record<string, unknown>;
    let photoPath: string | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const photo = formData.get('photo');
      if (photo instanceof File && photo.size > 0) {
        const settings = await getSystemSettings();
        if (!settings.enableApplicantPhoto) {
          throw new AppError('بارگذاری عکس برای معتکفین در این دوره فعال نیست.');
        }
        photoPath = await saveUploadedImage(photo, 'photos');
      }
      payload = {
        registerFor: formData.get('registerFor') ? String(formData.get('registerFor')) : 'SELF',
        firstName: String(formData.get('firstName') || ''),
        lastName: String(formData.get('lastName') || ''),
        nationalCode: String(formData.get('nationalCode') || ''),
        birthDateJalali: String(formData.get('birthDateJalali') || ''),
        gender: String(formData.get('gender') || ''),
        mobile: String(formData.get('mobile') || ''),
        phaseId: String(formData.get('phaseId') || ''),
        parentMobile: formData.get('parentMobile') ? String(formData.get('parentMobile')) : null,
        cycleMosqueId: String(formData.get('cycleMosqueId') || ''),
        familyRole: formData.get('familyRole') ? String(formData.get('familyRole')) : null,
        parentNationalCode: formData.get('parentNationalCode')
          ? String(formData.get('parentNationalCode'))
          : null,
        familyGroupId: formData.get('familyGroupId')
          ? String(formData.get('familyGroupId'))
          : null,
        paymentMethod: formData.get('paymentMethod')
          ? String(formData.get('paymentMethod'))
          : 'AT_MOSQUE',
        paymentReceiptData: formData.get('paymentReceiptData')
          ? String(formData.get('paymentReceiptData'))
          : null,
        paymentReference: formData.get('paymentReference')
          ? String(formData.get('paymentReference'))
          : null,
      };
    } else {
      payload = (await req.json()) as Record<string, unknown>;
    }

    const mode = payload.registerFor === 'COMPANION' ? 'COMPANION' : 'SELF';

    if (mode === 'SELF') {
      if (
        !member.profileCompleted ||
        !member.firstName ||
        !member.lastName ||
        !member.nationalCode ||
        !member.birthDateJalali ||
        !member.gender ||
        !member.phaseId
      ) {
        throw new AppError(
          'لطفاً ابتدا اطلاعات فردی خود را در صفحه حساب کاربری تکمیل کنید.',
          400,
          'PROFILE_INCOMPLETE'
        );
      }

      const parsed = selfRegisterSchema.safeParse({ ...payload, registerFor: 'SELF' });
      if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات انتخاب مسجد کامل نیست.');
      }

      const res = await createPublicRegistration({
        firstName: member.firstName,
        lastName: member.lastName,
        nationalCode: member.nationalCode,
        birthDateJalali: member.birthDateJalali,
        gender: member.gender,
        mobile: member.mobile,
        phaseId: member.phaseId,
        parentMobile: member.parentMobile,
        cycleMosqueId: parsed.data.cycleMosqueId,
        familyRole: parsed.data.familyRole,
        parentNationalCode: parsed.data.parentNationalCode,
        familyGroupId: parsed.data.familyGroupId,
        paymentMethod: parsed.data.paymentMethod,
        paymentReceiptData: parsed.data.paymentReceiptData,
        paymentReference: parsed.data.paymentReference,
        memberId: member.memberId,
        photoPath,
      });
      return jsonOk(res, 201);
    }

    const parsedCompanion = companionRegisterSchema.safeParse({
      ...payload,
      registerFor: 'COMPANION',
    });
    if (!parsedCompanion.success) {
      throw new AppError(parsedCompanion.error.issues[0]?.message || 'اطلاعات فرم ثبت‌نام کامل نیست.');
    }

    const res = await createPublicRegistration({
      firstName: parsedCompanion.data.firstName,
      lastName: parsedCompanion.data.lastName,
      nationalCode: parsedCompanion.data.nationalCode,
      birthDateJalali: parsedCompanion.data.birthDateJalali,
      gender: parsedCompanion.data.gender,
      mobile: parsedCompanion.data.mobile,
      phaseId: parsedCompanion.data.phaseId,
      parentMobile: parsedCompanion.data.parentMobile,
      cycleMosqueId: parsedCompanion.data.cycleMosqueId,
      familyRole: parsedCompanion.data.familyRole,
      parentNationalCode: parsedCompanion.data.parentNationalCode,
      familyGroupId: parsedCompanion.data.familyGroupId,
      paymentMethod: parsedCompanion.data.paymentMethod,
      paymentReceiptData: parsedCompanion.data.paymentReceiptData,
      paymentReference: parsedCompanion.data.paymentReference,
      memberId: member.memberId,
      photoPath,
    });
    return jsonOk(res, 201);
  } catch (err) {
    return jsonError(err);
  }
}
