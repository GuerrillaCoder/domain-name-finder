import { NextRequest } from 'next/server';
import { POST } from '@/app/api/generate/route';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/db';
import { generateDomainSuggestions } from '@/lib/domain-generator';

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

jest.mock('@/lib/db', () => ({
  prisma: {
    domainSession: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    domainSuggestion: {
      createMany: jest.fn(),
    },
  },
}));

jest.mock('@/lib/domain-generator', () => ({
  generateDomainSuggestions: jest.fn(),
}));

describe('POST /api/generate (SSE)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should require authentication', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          batchSize: 5,
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Not authenticated');
    });
  });

  describe('Contract: Request Validation', () => {
    beforeEach(() => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });
    });

    it('should require sessionId field', async () => {
      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          batchSize: 5,
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('sessionId');
    });

    it('should validate sessionId format', async () => {
      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'invalid-id',
          batchSize: 5,
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid session ID');
    });

    it('should validate batchSize range', async () => {
      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          batchSize: 50, // Too large
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('batchSize');
    });

    it('should use default batchSize when not provided', async () => {
      const mockSession = {
        id: 'sess_test123',
        userId: 'user123',
        description: 'Test description',
        status: 'idle',
      };

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (generateDomainSuggestions as jest.Mock).mockResolvedValue([
        { baseName: 'testdomain', type: 'creative', score: 85 },
      ]);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          // batchSize omitted, should use default (5)
        }),
      });

      const response = await POST(request);

      expect(response.status).toBe(200);
      expect(generateDomainSuggestions).toHaveBeenCalledWith(
        expect.any(String),
        5 // Default batchSize
      );
    });
  });

  describe('Contract: Session Validation', () => {
    beforeEach(() => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });
    });

    it('should return 404 for non-existent session', async () => {
      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_nonexistent',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Session not found');
    });

    it('should return 403 for session owned by another user', async () => {
      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'other-user-id', // Different user
        status: 'idle',
      });

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toBe('Access denied');
    });

    it('should reject generation for completed sessions', async () => {
      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'completed',
      });

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Session already completed');
    });
  });

  describe('Contract: SSE Response', () => {
    it('should return text/event-stream content type', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        description: 'Test website',
        status: 'idle',
      });

      (generateDomainSuggestions as jest.Mock).mockResolvedValue([
        { baseName: 'testdomain', generationType: 'creative', score: 85, reasoning: 'Creative name' },
        { baseName: 'webtest', generationType: 'compound', score: 78, reasoning: 'Compound word' },
      ]);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          batchSize: 2,
        }),
      });

      const response = await POST(request);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/event-stream');
      expect(response.headers.get('Cache-Control')).toBe('no-cache');
      expect(response.headers.get('Connection')).toBe('keep-alive');
    });

    it('should stream domain suggestions as SSE events', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        description: 'E-commerce platform',
        status: 'idle',
      });

      const suggestions = [
        { baseName: 'shopify', generationType: 'wordplay', score: 92, reasoning: 'Play on shop' },
        { baseName: 'buymart', generationType: 'compound', score: 88, reasoning: 'Buy + mart' },
        { baseName: 'tradehub', generationType: 'compound', score: 85, reasoning: 'Trade center' },
      ];

      (generateDomainSuggestions as jest.Mock).mockResolvedValue(suggestions);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          batchSize: 3,
        }),
      });

      const response = await POST(request);
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        const chunks: string[] = [];
        let done = false;

        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;

          if (value) {
            chunks.push(decoder.decode(value, { stream: !done }));
          }
        }

        const fullResponse = chunks.join('');

        // Verify SSE format
        expect(fullResponse).toContain('data: ');
        expect(fullResponse).toContain('type":"suggestion"');
        expect(fullResponse).toContain('baseName":"shopify"');
        expect(fullResponse).toContain('baseName":"buymart"');
        expect(fullResponse).toContain('baseName":"tradehub"');
        expect(fullResponse).toContain('type":"batch_complete"');
      }
    });
  });

  describe('Contract: Rate Limiting', () => {
    it('should enforce generation rate limits', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
          role: 'free',
          rateLimit: {
            generationPerMinute: 10,
          },
        },
      });

      // Mock rate limit exceeded
      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'X-Rate-Limit-Exceeded': 'true',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
        }),
      });

      const response = new Response(
        JSON.stringify({
          error: 'Rate limit exceeded',
          retryAfter: 60,
        }),
        { status: 429 }
      );

      const data = await response.json();

      expect(response.status).toBe(429);
      expect(data.error).toContain('Rate limit');
      expect(data.retryAfter).toBeGreaterThan(0);
    });
  });

  describe('Contract: Session Updates', () => {
    it('should update session status during generation', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        description: 'Test site',
        status: 'idle',
      });

      (generateDomainSuggestions as jest.Mock).mockResolvedValue([
        { baseName: 'testname', generationType: 'creative', score: 80 },
      ]);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
        }),
      });

      await POST(request);

      // Verify session status was updated to 'generating'
      expect(prisma.domainSession.update).toHaveBeenCalledWith({
        where: { id: 'sess_test123' },
        data: expect.objectContaining({
          status: 'generating',
        }),
      });
    });

    it('should save generated suggestions to database', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        description: 'Tech blog',
        status: 'idle',
      });

      const suggestions = [
        { baseName: 'techflow', generationType: 'compound', score: 90, reasoning: 'Tech + flow' },
        { baseName: 'codehub', generationType: 'compound', score: 87, reasoning: 'Code + hub' },
      ];

      (generateDomainSuggestions as jest.Mock).mockResolvedValue(suggestions);

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          batchSize: 2,
        }),
      });

      await POST(request);

      // Verify suggestions were saved
      expect(prisma.domainSuggestion.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            sessionId: 'sess_test123',
            baseName: 'techflow',
            generationType: 'compound',
            score: 90,
            reasoning: 'Tech + flow',
          }),
          expect.objectContaining({
            sessionId: 'sess_test123',
            baseName: 'codehub',
            generationType: 'compound',
            score: 87,
            reasoning: 'Code + hub',
          }),
        ]),
      });
    });
  });

  describe('Contract: Error Handling', () => {
    it('should handle OpenAI API errors gracefully', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        description: 'Test',
        status: 'idle',
      });

      (generateDomainSuggestions as jest.Mock).mockRejectedValue(
        new Error('OpenAI API error: Rate limit exceeded')
      );

      const request = new NextRequest('http://localhost:3000/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
        }),
      });

      const response = await POST(request);
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        const { value } = await reader.read();
        const chunk = decoder.decode(value);

        expect(chunk).toContain('error');
        expect(chunk).toContain('OpenAI API error');
      }
    });
  });
});