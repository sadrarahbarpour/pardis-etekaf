import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { saveUploadedImage } from '@/lib/storage';
import { requireMemberAuth } from '@/modules/members/service';
import { createServantRegistration } from '@/modules/servants/service';

const servantSchema = z.object({
  firstName: z.string().min(2, 'نام الزامی است.'),
  lastName: z.string().min(2, 'نام خانوادگی الزامی است.'),
  nationalCode: z.string().min(10, 'کد ملی باید ۱۰ رقم باشد.'),
  gender: z.enum(['MALE', 'FEMALE']),
  mobile: z.string().min(10, 'شماره همراه الزامی است.'),
  mosqueId: z.string().uuid('انتخاب مسجد محل خدمت الزامی است.'),
  roleTitle: z.string().min(2, 'عنوان مسئولیت خدمت الزامی است.'),
  notes: z.string().optional().nullable(),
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
        photoPath = await saveUploadedImage(photo, 'photos');
      }
      payload = {
        firstName: String(formData.get('firstName') || ''),
        lastName: String(formData.get('lastName') || ''),
        nationalCode: String(formData.get('nationalCode') || ''),
        gender: String(formData.get('gender') || ''),
        mobile: String(formData.get('mobile') || ''),
        mosqueId: String(formData.get('mosqueId') || ''),
        roleTitle: String(formData.get('roleTitle') || ''),
        notes: formData.get('notes') ? String(formData.get('notes')) : null,
      };
    } else {
      payload = (await req.json()) as Record<string, unknown>;
    }

    const parsed = servantSchema.safeParse(payload);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات فرم کامل نیست.');
    }

    const result = await createServantRegistration({
      ...parsed.data,
      mobile: member.mobile,
      photoPath,
    });
    return jsonOk(result, 201);
  } catch (err) {
    return jsonError(err);
  }
}
