import { NextResponse } from 'next/server';
import { TEAM_PASS_COOKIE_NAME } from '@/lib/auth/team-pass';

export async function POST() {
  const response = NextResponse.json({ left: true });
  response.cookies.set(TEAM_PASS_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
