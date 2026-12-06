import { NextResponse } from 'next/server';

export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { ok: false, error: err.message, code: err.code },
      { status: err.statusCode }
    );
  }
  console.error('[API Error]', err);
  return NextResponse.json(
    { ok: false, error: 'خطای داخلی سرور رخ داد. لطفاً دوباره تلاش کنید.', code: 'INTERNAL_ERROR' },
    { status: 500 }
  );
}
