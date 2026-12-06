import { toAsciiDigits } from './jalali';

export function normalizeIranMobile(input: string): string {
  const clean = toAsciiDigits(input).replace(/[\s-]/g, '');
  if (/^\+989\d{9}$/.test(clean)) {
    return `0${clean.slice(3)}`;
  }
  if (/^989\d{9}$/.test(clean)) {
    return `0${clean.slice(2)}`;
  }
  return clean;
}

export function isValidIranMobile(input: string): boolean {
  const normalized = normalizeIranMobile(input);
  return /^09\d{9}$/.test(normalized);
}

export function normalizeNationalCode(input: string): string {
  return toAsciiDigits(input).replace(/[\s-]/g, '');
}

/**
 * اعتبارسنجی استاندارد کد ملی ۱۰ رقمی ایران
 */
export function isValidIranNationalCode(input: string): boolean {
  const code = normalizeNationalCode(input);
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;

  const check = Number(code[9]);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(code[i]) * (10 - i);
  }
  const remainder = sum % 11;
  return remainder < 2 ? check === remainder : check === 11 - remainder;
}

export function maskNationalCode(code: string): string {
  const clean = normalizeNationalCode(code);
  if (clean.length !== 10) return clean;
  return `${clean.slice(0, 3)}****${clean.slice(7)}`;
}

export function maskMobile(mobile: string): string {
  const clean = normalizeIranMobile(mobile);
  if (clean.length !== 11) return clean;
  return `${clean.slice(0, 4)}***${clean.slice(7)}`;
}
