// File: src/app/api/health/route.ts
import { NextResponse } from 'next/server';
import type { HealthStatusContract } from '@nusamarket/contracts';

export async function GET() {
  const payload: HealthStatusContract = {
    status: 'ok',
    service: 'nusamarket-capstone',
    milestone: 'M4',
  };
  return NextResponse.json(payload, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
