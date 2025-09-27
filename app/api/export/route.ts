import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

// GET /api/export - Export domain search results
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
    const sessionId = searchParams.get('sessionId');
    const format = searchParams.get('format') || 'json';

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID is required' },
        { status: 400 }
      );
    }

    // Verify session belongs to user
    const domainSession = await prisma.domainSession.findFirst({
      where: {
        id: sessionId,
        userId: session.user.id,
      },
      include: {
        suggestions: {
          orderBy: {
            score: 'desc',
          },
        },
        foundDomains: {
          include: {
            suggestion: true,
          },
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

    // Export based on format
    if (format === 'csv') {
      // CSV format
      const csvHeaders = ['Domain Name', 'TLD', 'Available', 'Price', 'Currency', 'Score', 'Reasoning'];
      const csvRows = [];

      // Add found domains
      for (const found of domainSession.foundDomains) {
        const tlds = JSON.parse(found.availableTlds);
        for (const tld of tlds) {
          csvRows.push([
            found.suggestion.baseName,
            tld,
            'Yes',
            'Check for price',
            'N/A',
            found.suggestion.score.toString(),
            found.suggestion.reasoning || 'Available domain',
          ]);
        }
      }

      // Add other suggestions (not yet found available)
      for (const suggestion of domainSession.suggestions) {
        const isFound = domainSession.foundDomains.some(f => f.suggestionId === suggestion.id);
        if (!isFound) {
          const tlds = JSON.parse(domainSession.selectedTlds);
          for (const tld of tlds) {
            csvRows.push([
              suggestion.baseName,
              tld,
              'Check required',
              'N/A',
              'N/A',
              suggestion.score.toString(),
              suggestion.reasoning || 'AI-generated suggestion',
            ]);
          }
        }
      }

      // Build CSV content
      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
      ].join('\n');

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="domains-${sessionId}.csv"`,
        },
      });
    } else if (format === 'txt') {
      // Plain text format
      let textContent = `Domain Search Results\n`;
      textContent += `Session: ${sessionId}\n`;
      textContent += `Description: ${domainSession.description}\n`;
      textContent += `Created: ${domainSession.createdAt.toISOString()}\n`;
      textContent += `\n${'='.repeat(50)}\n\n`;

      if (domainSession.foundDomains.length > 0) {
        textContent += `Found Available Domains (${domainSession.foundDomains.length}):\n`;
        textContent += `${'-'.repeat(30)}\n`;
        for (const found of domainSession.foundDomains) {
          const tlds = JSON.parse(found.availableTlds);
          textContent += `${found.suggestion.baseName}: ${tlds.join(', ')}\n`;
        }
        textContent += '\n';
      }

      if (domainSession.suggestions.length > 0) {
        textContent += `Suggestions (${domainSession.suggestions.length}):\n`;
        textContent += `${'-'.repeat(30)}\n`;
        for (const suggestion of domainSession.suggestions) {
          textContent += `${suggestion.baseName} (Score: ${suggestion.score})\n`;
          if (suggestion.reasoning) {
            textContent += `  Reason: ${suggestion.reasoning}\n`;
          }
          textContent += `  Type: ${suggestion.generationType}\n`;
          textContent += '\n';
        }
      }

      return new NextResponse(textContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain',
          'Content-Disposition': `attachment; filename="domains-${sessionId}.txt"`,
        },
      });
    } else {
      // JSON format (default)
      const exportData = {
        session: {
          id: domainSession.id,
          description: domainSession.description,
          targetTlds: JSON.parse(domainSession.selectedTlds),
          targetCount: domainSession.targetCount,
          status: domainSession.status,
          createdAt: domainSession.createdAt.toISOString(),
        },
        availabilityResults: {
          foundDomains: domainSession.foundDomains.map((f) => ({
            id: f.id,
            baseName: f.suggestion.baseName,
            availableTlds: JSON.parse(f.availableTlds),
            recommendedTld: f.recommendedTld,
            selected: f.selected,
            foundAt: f.foundAt.toISOString(),
          })),
          suggestions: domainSession.suggestions.map((s) => ({
            id: s.id,
            baseName: s.baseName,
            generationType: s.generationType,
            score: s.score,
            reasoning: s.reasoning,
            createdAt: s.createdAt.toISOString(),
          })),
        },
        stats: {
          totalSuggestions: domainSession.suggestions.length,
          totalAvailable: domainSession.foundDomains.length,
          averageScore:
            domainSession.suggestions.reduce((acc, s) => acc + s.score, 0) /
            Math.max(1, domainSession.suggestions.length),
        },
      };

      return NextResponse.json(exportData, {
        status: 200,
        headers: {
          'Content-Disposition': `attachment; filename="domains-${sessionId}.json"`,
        },
      });
    }
  } catch (error) {
    console.error('Export endpoint error:', error);
    return NextResponse.json(
      { error: 'Failed to export data' },
      { status: 500 }
    );
  }
}