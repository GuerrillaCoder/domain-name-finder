import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

interface Params {
  params: Promise<{
    id: string;
  }>;
}

// GET /api/session/[id] - Get specific domain generation session
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Get session with all related data
    const domainSession = await prisma.domainSession.findFirst({
      where: {
        id: id,
        userId: session.user.id,
      },
      include: {
        suggestions: {
          orderBy: {
            score: 'desc',
          },
        },
        foundDomains: {
          orderBy: {
            foundAt: 'desc',
          },
        },
      },
    });

    if (!domainSession) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    // Format response
    const response = {
      id: domainSession.id,
      description: domainSession.description,
      targetTlds: JSON.parse(domainSession.selectedTlds),
      targetCount: domainSession.targetCount,
      status: domainSession.status,
      createdAt: domainSession.createdAt.toISOString(),
      suggestions: domainSession.suggestions.map((s) => ({
        id: s.id,
        baseName: s.baseName,
        generationType: s.generationType,
        score: s.score,
        reasoning: s.reasoning,
        createdAt: s.createdAt.toISOString(),
      })),
      foundDomains: domainSession.foundDomains.map((r) => ({
        id: r.id,
        suggestionId: r.suggestionId,
        availableTlds: JSON.parse(r.availableTlds),
        recommendedTld: r.recommendedTld,
        selected: r.selected,
        foundAt: r.foundAt.toISOString(),
      })),
      stats: {
        totalSuggestions: domainSession.suggestions.length,
        totalFound: domainSession.foundDomains.length,
        totalSelected: domainSession.foundDomains.filter((r) => r.selected).length,
        averageScore:
          domainSession.suggestions.length > 0
            ? domainSession.suggestions.reduce((acc, s) => acc + s.score, 0) /
              domainSession.suggestions.length
            : 0,
      },
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('Get session error:', error);
    return NextResponse.json(
      { error: 'Failed to get session' },
      { status: 500 }
    );
  }
}