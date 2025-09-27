import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

// GET /api/history - Get user's domain search history
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const status = searchParams.get('status') as 'active' | 'completed' | 'all' | null;

    // Validate pagination
    if (page < 1 || limit < 1 || limit > 100) {
      return NextResponse.json(
        { error: 'Invalid pagination parameters' },
        { status: 400 }
      );
    }

    const skip = (page - 1) * limit;

    // Build where clause
    const where: { userId: string; status?: string } = {
      userId: session.user.id,
    };

    if (status && status !== 'all') {
      where.status = status;
    }

    // Get sessions with pagination
    const [sessions, totalCount] = await Promise.all([
      prisma.domainSession.findMany({
        where,
        include: {
          suggestions: {
            select: {
              id: true,
              baseName: true,
              score: true,
            },
            orderBy: {
              score: 'desc',
            },
            take: 5,
          },
          foundDomains: {
            include: {
              suggestion: {
                select: {
                  baseName: true,
                },
              },
            },
            take: 5,
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.domainSession.count({ where }),
    ]);

    // Format response
    const formattedSessions = sessions.map((session) => ({
      id: session.id,
      description: session.description,
      targetTlds: JSON.parse(session.selectedTlds),
      targetCount: session.targetCount,
      status: session.status,
      createdAt: session.createdAt.toISOString(),
      topSuggestions: session.suggestions.map((s) => ({
        id: s.id,
        baseName: s.baseName,
        score: s.score,
      })),
      foundDomains: session.foundDomains.map((f) => ({
        id: f.id,
        baseName: f.suggestion.baseName,
        availableTlds: JSON.parse(f.availableTlds),
        recommendedTld: f.recommendedTld,
      })),
      stats: {
        totalSuggestions: session.suggestions.length,
        totalAvailable: session.foundDomains.length,
      },
    }));

    return NextResponse.json(
      {
        sessions: formattedSessions,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('History endpoint error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch history' },
      { status: 500 }
    );
  }
}