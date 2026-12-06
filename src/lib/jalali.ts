const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toAsciiDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function toPersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatToman(amount: number): string {
  const formatted = new Intl.NumberFormat('fa-IR').format(amount);
  return `${formatted} تومان`;
}

// الگوریتم دقیق جلالی ↔ میلادی (مبتنی بر الگوریتم استاندارد Jalaali)
function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192,
  2262, 2324, 2394, 2456, 3178,
];

function jalCal(jy: number, withoutLeap = false): { leap: number; gy: number; march: number } {
  const bl = JALALI_BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jm = 0;
  let jump = 0;

  if (jy < jp || jy >= JALALI_BREAKS[bl - 1]) {
    throw new Error(`سال شمسی نامعتبر است: ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (withoutLeap) {
    return { leap: 0, gy, march };
  }

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

export function isLeapJalaliYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaliYear(jy) ? 30 : 29;
}

export function isValidJalaliDate(jy: number, jm: number, jd: number): boolean {
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return false;
  if (jy < 1300 || jy > 1499) return false;
  if (jm < 1 || jm > 12) return false;
  if (jd < 1 || jd > jalaliMonthLength(jy, jm)) return false;
  return true;
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy, true);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): { jy: number; jm: number; jd: number } {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy, false);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  if (!isValidJalaliDate(jy, jm, jd)) {
    throw new Error('تاریخ شمسی معتبر نیست.');
  }
  return d2g(j2d(jy, jm, jd));
}

export function gregorianToJalali(
  gy: number,
  gm: number,
  gd: number
): { jy: number; jm: number; jd: number } {
  return d2j(g2d(gy, gm, gd));
}

/**
 * تبدیل تاریخ/ساعت شمسی به Date (بر مبنای منطقه زمانی تهران +03:30)
 * @param dateStr قالب YYYY/MM/DD
 * @param timeStr قالب HH:MM (اختیاری)
 */
export function parseJalaliDateTimeToUtc(dateStr: string, timeStr = '00:00'): Date {
  const cleanDate = toAsciiDigits(dateStr).trim();
  const cleanTime = toAsciiDigits(timeStr).trim();

  const dateMatch = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(cleanDate);
  if (!dateMatch) {
    throw new Error('قالب تاریخ باید به‌صورت سال/ماه/روز (مثلاً ۱۴۰۶/۱۱/۲۵) باشد.');
  }

  const jy = Number(dateMatch[1]);
  const jm = Number(dateMatch[2]);
  const jd = Number(dateMatch[3]);

  const timeMatch = /^(\d{1,2}):(\d{1,2})$/.exec(cleanTime);
  if (!timeMatch) {
    throw new Error('قالب ساعت باید به‌صورت HH:MM (مثلاً ۰۸:۰۰) باشد.');
  }
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error('ساعت یا دقیقه واردشده معتبر نیست.');
  }

  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd);
  const pad = (n: number) => String(n).padStart(2, '0');
  // زمان رسمی ایران (+03:30)
  return new Date(`${gy}-${pad(gm)}-${pad(gd)}T${pad(hour)}:${pad(minute)}:00+03:30`);
}

export function normalizeJalaliDateString(dateStr: string): string {
  const clean = toAsciiDigits(dateStr).trim();
  const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(clean);
  if (!m) {
    throw new Error('تاریخ تولد شمسی نامعتبر است.');
  }
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (!isValidJalaliDate(jy, jm, jd)) {
    throw new Error('تاریخ تولد شمسی در تقویم وجود ندارد.');
  }
  return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
}

export function getTehranDateParts(date: Date): {
  gy: number;
  gm: number;
  gd: number;
  hour: number;
  minute: number;
} {
  // تبدیل دقیق تاریخ به منطقه زمانی Asia/Tehran
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    gy: get('year'),
    gm: get('month'),
    gd: get('day'),
    hour: get('hour') === 24 ? 0 : get('hour'),
    minute: get('minute'),
  };
}

export function formatJalaliDate(date: Date | string, persianDigits = true): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const { gy, gm, gd } = getTehranDateParts(d);
  const { jy, jm, jd } = gregorianToJalali(gy, gm, gd);
  const raw = `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
  return persianDigits ? toPersianDigits(raw) : raw;
}

export function formatJalaliDateTime(date: Date | string, persianDigits = true): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const { gy, gm, gd, hour, minute } = getTehranDateParts(d);
  const { jy, jm, jd } = gregorianToJalali(gy, gm, gd);
  const raw = `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')} - ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return persianDigits ? toPersianDigits(raw) : raw;
}

export function getJalaliPartsFromDate(date: Date | string): {
  dateStr: string;
  timeStr: string;
} {
  const d = typeof date === 'string' ? new Date(date) : date;
  const { gy, gm, gd, hour, minute } = getTehranDateParts(d);
  const { jy, jm, jd } = gregorianToJalali(gy, gm, gd);
  return {
    dateStr: `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`,
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

/**
 * محاسبه دقیق سن فرد بر اساس تاریخ تولد شمسی و تاریخ مرجع (شروع دوره اعتکاف)
 */
export function calculateAgeAtDate(birthDateJalali: string, referenceDate: Date): number {
  const normalized = normalizeJalaliDateString(birthDateJalali);
  const [by, bm, bd] = normalized.split('/').map(Number);

  const { gy, gm, gd } = getTehranDateParts(referenceDate);
  const { jy: ry, jm: rm, jd: rd } = gregorianToJalali(gy, gm, gd);

  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) {
    age -= 1;
  }
  return age;
}
