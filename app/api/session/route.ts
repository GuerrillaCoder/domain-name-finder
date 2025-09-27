import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

// POST /api/session - Create new domain generation session
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { description, targetTlds, targetCount = 5 } = body;

    // Validate input
    if (!description || typeof description !== 'string') {
      return NextResponse.json(
        { error: 'Description is required' },
        { status: 400 }
      );
    }

    if (description.length < 10 || description.length > 500) {
      return NextResponse.json(
        { error: 'Description must be between 10 and 500 characters' },
        { status: 400 }
      );
    }

    if (!Array.isArray(targetTlds) || targetTlds.length === 0) {
      return NextResponse.json(
        { error: 'At least one TLD is required' },
        { status: 400 }
      );
    }

    if (targetTlds.length > 50) {
      return NextResponse.json(
        { error: 'Maximum 50 TLDs allowed' },
        { status: 400 }
      );
    }

    // Validate TLDs - allow a wider range of TLDs
    const validTldPattern = /^[a-z]{2,}$/;
    const invalidTlds = targetTlds.filter(tld => !validTldPattern.test(tld));
    if (invalidTlds.length > 0) {
      return NextResponse.json(
        { error: `Invalid TLDs: ${invalidTlds.join(', ')}` },
        { status: 400 }
      );
    }

    if (targetCount < 1 || targetCount > 100) {
      return NextResponse.json(
        { error: 'Target count must be between 1 and 100' },
        { status: 400 }
      );
    }

    // Create session in database
    const sessionData = await prisma.domainSession.create({
      data: {
        userId: session.user.id,
        description,
        selectedTlds: JSON.stringify(targetTlds), // Store as JSON string
        targetCount,
        status: 'active',
      },
    });

    return NextResponse.json(
      {
        sessionId: sessionData.id,
        description: sessionData.description,
        targetTlds: JSON.parse(sessionData.selectedTlds),
        targetCount: sessionData.targetCount,
        status: sessionData.status,
        createdAt: sessionData.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Session creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create session' },
      { status: 500 }
    );
  }
}