import { describe, expect, it } from 'vitest';
import {
  calculateAgeAtDate,
  formatJalaliDate,
  jalaliToGregorian,
  normalizeJalaliDateString,
  parseJalaliDateTimeToUtc,
  toAsciiDigits,
  toPersianDigits,
} from '@/lib/jalali';
import {
  isValidIranMobile,
  isValidIranNationalCode,
  normalizeIranMobile,
} from '@/lib/validation';

describe('ابزارهای تقویم شمسی و اعتبارسنجی ایران', () => {
  it('تبدیل ارقام فارسی/عربی و تاریخ شمسی را دقیق انجام می‌دهد', () => {
    expect(toAsciiDigits('۱۴۰۶/۱۱/۲۵')).toBe('1406/11/25');
    expect(toPersianDigits('1406-123456')).toBe('۱۴۰۶-۱۲۳۴۵۶');
    expect(normalizeJalaliDateString('۱۴۰۶/۵/۷')).toBe('1406/05/07');

    const g = jalaliToGregorian(1406, 1, 1);
    expect(g).toEqual({ gy: 2027, gm: 3, gd: 21 });

    const utcDate = parseJalaliDateTimeToUtc('1406/01/01', '10:30');
    expect(formatJalaliDate(utcDate, false)).toBe('1406/01/01');
  });

  it('سن دقیق معتکف را در تاریخ شروع مراسم محاسبه می‌کند', () => {
    const cycleStart = parseJalaliDateTimeToUtc('1406/10/15', '06:00');
    // متولد 1394/10/15 -> دقیقاً ۱۲ سال تمام
    expect(calculateAgeAtDate('1394/10/15', cycleStart)).toBe(12);
    // متولد 1394/10/16 -> هنوز ۱۱ سال است (یک روز مانده به ۱۲ سالگی)
    expect(calculateAgeAtDate('1394/10/16', cycleStart)).toBe(11);
    // متولد 1385/10/15 -> دقیقاً ۲۱ سال
    expect(calculateAgeAtDate('1385/10/15', cycleStart)).toBe(21);
    // متولد 1386/10/15 -> دقیقاً ۲۰ سال
    expect(calculateAgeAtDate('1386/10/15', cycleStart)).toBe(20);
  });

  it('کد ملی ایران و شماره همراه را درست اعتبارسنجی می‌کند', () => {
    expect(isValidIranNationalCode('0010350829')).toBe(true);
    expect(isValidIranNationalCode('۰۰۱۰۳۵۰۸۲۹')).toBe(true);
    expect(isValidIranNationalCode('1111111111')).toBe(false);
    expect(isValidIranNationalCode('0010350828')).toBe(false);
    expect(isValidIranNationalCode('12345')).toBe(false);

    expect(isValidIranMobile('09123456789')).toBe(true);
    expect(isValidIranMobile('+989123456789')).toBe(true);
    expect(normalizeIranMobile('+989123456789')).toBe('09123456789');
    expect(isValidIranMobile('02176240001')).toBe(false);
  });
});
