import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AvailabilityCheckStream, createSSEResponse } from '@/lib/sse-stream';
import { checkAvailabilityStream } from '@/lib/availability-checker';
import { checkRateLimit } from '@/lib/rate-limiter';

// POST /api/check-availability - Check domain availability with SSE streaming
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Check rate limit
    const rateLimitResult = await checkRateLimit(
      session.user.id,
      session.user.role || 'free'
    );

    if (!rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({
          error: 'Rate limit exceeded',
          retryAfter: rateLimitResult.retryAfter,
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await request.json();
    const { sessionId, domains, targetCount = 5, useCache = true } = body;

    // Validate input
    if (!sessionId || typeof sessionId !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Session ID is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!Array.isArray(domains) || domains.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Domains array is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate domain format
    for (const domain of domains) {
      if (!domain.baseName || !domain.tlds || !Array.isArray(domain.tlds)) {
        return new Response(
          JSON.stringify({ error: 'Invalid domain format' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    // Verify session exists and belongs to user
    const domainSession = await prisma.domainSession.findFirst({
      where: {
        id: sessionId,
        userId: session.user.id,
      },
    });

    if (!domainSession) {
      return new Response(
        JSON.stringify({ error: 'Session not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Create SSE stream with target count
    const sseStream = new AvailabilityCheckStream(targetCount);
    const stream = sseStream.createStream();

    // Start checking availability in background
    (async () => {
      try {
        // Create availability check stream
        const checkStream = checkAvailabilityStream(domains, {
          useCache,
          preferredMethod: 'dns', // Start with DNS for speed
        });

        // Save results as they come in
        async function* saveAndStream() {
          for await (const result of checkStream) {
            // Find or create suggestion for this base name
            let suggestion = await prisma.domainSuggestion.findFirst({
              where: {
                sessionId: sessionId,
                baseName: result.baseName,
              },
            });

            if (!suggestion) {
              suggestion = await prisma.domainSuggestion.create({
                data: {
                  sessionId: sessionId,
                  baseName: result.baseName,
                  generationType: 'user_provided',
                  score: 50, // Default score
                  reasoning: 'User provided domain',
                },
              });
            }

            // Save availability result
            await prisma.availabilityResult.create({
              data: {
                suggestionId: suggestion.id,
                tld: result.tld,
                fullDomain: `${result.baseName}.${result.tld}`,
                available: result.result.available,
                checkMethod: result.result.checkMethod,
                price: result.result.price,
                currency: result.result.currency,
                registrar: result.result.registrar,
                responseTime: result.result.responseTime,
              },
            });

            // If available, add to found domains
            if (result.result.available) {
              const existingFound = await prisma.foundDomain.findFirst({
                where: {
                  sessionId: sessionId,
                  suggestionId: suggestion.id,
                },
              });

              if (!existingFound) {
                await prisma.foundDomain.create({
                  data: {
                    sessionId: sessionId,
                    suggestionId: suggestion.id,
                    availableTlds: JSON.stringify([result.tld]),
                    recommendedTld: result.tld,
                  },
                });
              } else {
                // Update available TLDs list
                const tlds = JSON.parse(existingFound.availableTlds);
                if (!tlds.includes(result.tld)) {
                  tlds.push(result.tld);
                  await prisma.foundDomain.update({
                    where: { id: existingFound.id },
                    data: {
                      availableTlds: JSON.stringify(tlds),
                    },
                  });
                }
              }
            }

            yield result;
          }
        }

        // Stream the results
        await sseStream.streamAvailabilityChecks(sessionId, saveAndStream());

        // Update session with found domains count
        const foundDomains = await prisma.foundDomain.count({
          where: {
            sessionId: sessionId,
          },
        });

        await prisma.domainSession.update({
          where: { id: sessionId },
          data: {
            status: foundDomains >= targetCount ? 'completed' : 'active',
          },
        });
      } catch (error) {
        console.error('Availability check error:', error);
        sseStream.sendError(error as Error);
        sseStream.close();
      }
    })();

    return createSSEResponse(stream);
  } catch (error) {
    console.error('Check availability endpoint error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to check availability' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}