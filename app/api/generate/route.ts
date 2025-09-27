import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { DomainGenerationStream, createSSEResponse } from '@/lib/sse-stream';
import { generateDomainSuggestions } from '@/lib/domain-generator';
import { checkRateLimit } from '@/lib/rate-limiter';
import { checkAvailabilityStream } from '@/lib/availability-checker';

// GET /api/generate - SSE endpoint for EventSource
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Get sessionId from query params
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return new Response(
        JSON.stringify({ error: 'Session ID is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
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

    // Parse TLDs from session
    const selectedTlds = JSON.parse(domainSession.selectedTlds);

    // Create SSE stream
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: any) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          // Phase 1: Generating
          send({ type: 'phase', phase: 'generating' });

          let foundCount = 0;
          const targetCount = domainSession.targetCount;
          const allGeneratedNames: string[] = [];
          let generationAttempt = 0;
          const maxGenerationAttempts = 10;
          const BATCH_SIZE = 50; // Request 50 suggestions per AI call

          // Keep generating and checking until we find enough available domains
          while (foundCount < targetCount && generationAttempt < maxGenerationAttempts) {
            generationAttempt++;

            send({
              type: 'status',
              message: `Generation round ${generationAttempt}: Requesting ${BATCH_SIZE} new suggestions...`
            });

            // Generate a large batch of suggestions
            const suggestions = await generateDomainSuggestions(
              domainSession.description,
              BATCH_SIZE,
              allGeneratedNames,  // Pass history to avoid duplicates
              generationAttempt - 1  // For style rotation
            );

            if (suggestions.length === 0) {
              console.warn(`No suggestions generated in attempt ${generationAttempt}`);
              continue;
            }

            // Save and stream suggestions
            const savedSuggestions = [];
            for (const suggestion of suggestions) {
              // Skip if we already generated this name
              if (allGeneratedNames.includes(suggestion.baseName)) continue;

              allGeneratedNames.push(suggestion.baseName);

              const saved = await prisma.domainSuggestion.create({
                data: {
                  sessionId: sessionId,
                  baseName: suggestion.baseName,
                  generationType: String(suggestion.generationType || 'creative'),
                  score: suggestion.score,
                  reasoning: suggestion.reasoning,
                },
              });

              savedSuggestions.push(saved);

              send({
                type: 'suggestion',
                id: saved.id,
                baseName: saved.baseName,
                generationType: saved.generationType,
                score: saved.score,
              });
            }

            // Phase 2: Check availability for this batch
            if (generationAttempt === 1) {
              send({ type: 'phase', phase: 'checking' });
            }

            send({
              type: 'status',
              message: `Checking availability for ${savedSuggestions.length} new suggestions...`
            });

            // Check availability for each suggestion with each TLD
            for (const suggestion of savedSuggestions) {
              if (foundCount >= targetCount) break;

            const availableTlds: string[] = [];
            const unavailableTlds: string[] = [];
            const prices: Record<string, number> = {};

            // Check each TLD
            for await (const { tld, result } of checkAvailabilityStream(
              [{ baseName: suggestion.baseName, tlds: selectedTlds }]
            )) {
              if (result.available) {
                availableTlds.push(tld);
                if (result.price) {
                  prices[tld] = result.price;
                }
              } else {
                unavailableTlds.push(tld);
              }
            }

              // If any TLDs are available, save as found domain
              if (availableTlds.length > 0) {
                const foundDomain = await prisma.foundDomain.create({
                  data: {
                    sessionId: sessionId,
                    suggestionId: suggestion.id,
                    availableTlds: JSON.stringify(availableTlds),
                    recommendedTld: availableTlds[0], // First available as default
                    notes: JSON.stringify({ prices }), // Store prices in notes field
                  },
                });

                foundCount++;

                send({
                  type: 'availability',
                  id: foundDomain.id,
                  baseName: suggestion.baseName,
                  availableTlds,
                  unavailableTlds,
                  recommendedTld: availableTlds[0],
                  prices,
                  foundCount,  // Include current count
                  targetCount, // Include target for progress
                });
              } else {
                // Send even if none available to show progress
                send({
                  type: 'availability',
                  baseName: suggestion.baseName,
                  availableTlds: [],
                  unavailableTlds,
                });
              }
            }

            // Add a small delay between generation rounds to avoid rate limiting
            if (foundCount < targetCount && generationAttempt < maxGenerationAttempts) {
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }

          // If we still haven't found enough, notify the user
          if (foundCount < targetCount) {
            send({
              type: 'warning',
              message: `Found ${foundCount} available domains out of ${targetCount} requested. Try adjusting your search criteria or TLD selection.`
            });
          }

          // Update session status
          await prisma.domainSession.update({
            where: { id: sessionId },
            data: {
              status: 'completed',
              completedAt: new Date(),
            },
          });

          // Send completion with statistics
          send({
            type: 'complete',
            foundCount,
            totalGenerated: allGeneratedNames.length,
            generationRounds: generationAttempt,
            targetCount
          });

        } catch (error) {
          console.error('Generation stream error:', error);
          send({ type: 'error', message: (error as Error).message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Generate endpoint error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to generate domains' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// POST /api/generate - Generate domain names with SSE streaming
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
    const { sessionId, description, batchSize = 5 } = body;

    // Validate input
    if (!sessionId || typeof sessionId !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Session ID is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!description || typeof description !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Description is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Verify session exists and belongs to user
    const domainSession = await prisma.domainSession.findFirst({
      where: {
        id: sessionId,
        userId: session.user.id,
      },
      include: {
        suggestions: true,
      },
    });

    if (!domainSession) {
      return new Response(
        JSON.stringify({ error: 'Session not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Create SSE stream
    const sseStream = new DomainGenerationStream();
    const stream = sseStream.createStream();

    // Start generation in background
    (async () => {
      try {
        // Get existing suggestions to avoid duplicates
        const existingNames = domainSession.suggestions.map((s) => s.baseName);

        // Generate domain suggestions
        const suggestions = await generateDomainSuggestions(
          description,
          batchSize,
          existingNames
        );

        // Create async generator for streaming
        async function* suggestionGenerator() {
          for (const suggestion of suggestions) {
            // Save to database
            const saved = await prisma.domainSuggestion.create({
              data: {
                sessionId: sessionId,
                baseName: suggestion.baseName,
                generationType: String(suggestion.generationType || 'creative'),
                score: suggestion.score,
                reasoning: suggestion.reasoning,
              },
            });

            yield {
              id: saved.id,
              baseName: saved.baseName,
              generationType: saved.generationType,
              score: saved.score,
              reasoning: saved.reasoning,
            };

            // Small delay between suggestions
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        }

        // Stream the suggestions
        await sseStream.streamGeneration(sessionId, suggestionGenerator());
      } catch (error) {
        console.error('Generation error:', error);
        sseStream.sendError(error as Error);
        sseStream.close();
      }
    })();

    return createSSEResponse(stream);
  } catch (error) {
    console.error('Generate endpoint error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to generate domains' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}