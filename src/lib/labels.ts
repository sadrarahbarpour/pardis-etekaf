export const PROGRAM_TYPE_LABELS: Record<string, string> = {
  PUBLIC_MEN: 'اعتکاف عمومی برادران',
  PUBLIC_WOMEN: 'اعتکاف عمومی خواهران',
  MOTHER_CHILD: 'اعتکاف مادر و فرزند',
  FATHER_CHILD: 'اعتکاف پدر و فرزند',
  STUDENT_BOYS: 'اعتکاف دانش‌آموزی پسران',
  STUDENT_GIRLS: 'اعتکاف دانش‌آموزی دختران',
};

export const GENDER_LABELS: Record<string, string> = {
  MALE: 'مرد / پسر',
  FEMALE: 'زن / دختر',
};

export const ACCEPTED_GENDER_LABELS: Record<string, string> = {
  MALE: 'برادران',
  FEMALE: 'خواهران',
  BOTH: 'برادران و خواهران (خانوادگی)',
};

export const REGISTRATION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'در انتظار تأیید',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  CANCELLED: 'لغوشده',
};

export const FAMILY_ROLE_LABELS: Record<string, string> = {
  PARENT: 'والد',
  CHILD: 'فرزند',
};

export const USER_ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'مدیر اصلی شهرستان',
  MOSQUE_ADMIN: 'مدیر مسجد',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD_TO_CARD: 'کارت‌به‌کارت (ارسال رسید)',
  AT_MOSQUE: 'پرداخت درب مسجد هنگام ورود',
  FREE: 'رایگان',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PAY_AT_MOSQUE: 'پرداخت درب مسجد',
  RECEIPT_SUBMITTED: 'در انتظار تأیید رسید',
  PAID: 'پرداخت‌شده',
  RECEIPT_REJECTED: 'رسید ردشده (نیاز به ارسال مجدد)',
  FREE: 'رایگان',
};
