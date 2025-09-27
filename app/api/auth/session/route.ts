import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    // Generate session ID from user ID and timestamp
    const sessionId = `session_${session.user.id}_${Date.now()}`;

    return NextResponse.json(
      {
        user: {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          role: session.user.role || 'free',
          emailVerified: null, // NextAuth v5 doesn't include this in session by default
        },
        sessionId,
        expiresAt: session.expires || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get session error:', error);
    return NextResponse.json(
      { error: 'Failed to get session' },
      { status: 500 }
    );
  }
}