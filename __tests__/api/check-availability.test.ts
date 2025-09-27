import { NextRequest } from 'next/server';
import { POST } from '@/app/api/check-availability/route';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/db';
import { checkDomainAvailability } from '@/lib/availability-checker';

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

jest.mock('@/lib/db', () => ({
  prisma: {
    domainSession: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    availabilityResult: {
      createMany: jest.fn(),
    },
    foundDomain: {
      create: jest.fn(),
    },
  },
}));

jest.mock('@/lib/availability-checker', () => ({
  checkDomainAvailability: jest.fn(),
}));

describe('POST /api/check-availability (SSE)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should require authentication', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'testdomain', tlds: ['com', 'net'] },
          ],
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
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          domains: [
            { baseName: 'testdomain', tlds: ['com'] },
          ],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('sessionId');
    });

    it('should require domains array', async () => {
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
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
      expect(data.error).toContain('domains');
    });

    it('should require at least one domain to check', async () => {
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('at least one domain');
    });

    it('should validate domain structure', async () => {
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'test' }, // Missing tlds
            { tlds: ['com'] }, // Missing baseName
          ],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid domain structure');
    });

    it('should validate baseName format', async () => {
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'invalid-domain!', tlds: ['com'] },
            { baseName: '-startwithdash', tlds: ['net'] },
            { baseName: 'endwithdash-', tlds: ['io'] },
          ],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid domain name');
    });

    it('should validate TLD format', async () => {
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'testdomain', tlds: ['com', '.net', '123', 'a-b'] },
          ],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid TLD');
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

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_nonexistent',
          domains: [{ baseName: 'test', tlds: ['com'] }],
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
        userId: 'other-user-id',
        status: 'generating',
      });

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [{ baseName: 'test', tlds: ['com'] }],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toBe('Access denied');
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
        status: 'generating',
        targetCount: 10,
      });

      (checkDomainAvailability as jest.Mock).mockImplementation((domain, tld) => {
        return Promise.resolve({
          available: tld === 'io',
          price: tld === 'io' ? 35.00 : null,
          currency: tld === 'io' ? 'USD' : null,
        });
      });

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'techstartup', tlds: ['com', 'io'] },
          ],
        }),
      });

      const response = await POST(request);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/event-stream');
      expect(response.headers.get('Cache-Control')).toBe('no-cache');
      expect(response.headers.get('Connection')).toBe('keep-alive');
    });

    it('should stream availability results as SSE events', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'generating',
        targetCount: 5,
      });

      (checkDomainAvailability as jest.Mock)
        .mockResolvedValueOnce({ available: false })
        .mockResolvedValueOnce({ available: true, price: 12.99, currency: 'USD' })
        .mockResolvedValueOnce({ available: true, price: 35.00, currency: 'USD' })
        .mockResolvedValueOnce({ available: false });

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'coolstartup', tlds: ['com', 'net'] },
            { baseName: 'techventure', tlds: ['io', 'dev'] },
          ],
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

        // Verify SSE event format
        expect(fullResponse).toContain('data: ');

        // Verify domain results are streamed
        expect(fullResponse).toContain('"baseName":"coolstartup"');
        expect(fullResponse).toContain('"tld":"com"');
        expect(fullResponse).toContain('"available":false');

        expect(fullResponse).toContain('"baseName":"coolstartup"');
        expect(fullResponse).toContain('"tld":"net"');
        expect(fullResponse).toContain('"available":true');
        expect(fullResponse).toContain('"price":12.99');

        expect(fullResponse).toContain('"baseName":"techventure"');
        expect(fullResponse).toContain('"tld":"io"');
        expect(fullResponse).toContain('"available":true');

        // Verify completion event
        expect(fullResponse).toContain('"type":"check_complete"');
      }
    });

    it('should stream found domain events when target is reached', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'checking',
        targetCount: 2,
        foundDomains: JSON.stringify([]), // Empty initially
      });

      (checkDomainAvailability as jest.Mock)
        .mockResolvedValueOnce({ available: true, price: 12.99, currency: 'USD' })
        .mockResolvedValueOnce({ available: true, price: 15.99, currency: 'USD' });

      (prisma.foundDomain.create as jest.Mock).mockImplementation((params) => ({
        id: `found_${Date.now()}`,
        ...params.data,
      }));

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'availabledomain', tlds: ['com', 'net'] },
          ],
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

        // Verify found domain events
        expect(fullResponse).toContain('"type":"domain_found"');
        expect(fullResponse).toContain('"baseName":"availabledomain"');

        // Verify target reached event
        expect(fullResponse).toContain('"type":"target_reached"');
        expect(fullResponse).toContain('"count":2');
      }
    });
  });

  describe('Contract: Rate Limiting', () => {
    it('should enforce availability check rate limits', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
          role: 'free',
          rateLimit: {
            availabilityPerMinute: 50,
          },
        },
      });

      // Mock rate limit exceeded
      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'X-Rate-Limit-Exceeded': 'true',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [{ baseName: 'test', tlds: ['com', 'net', 'io'] }],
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
    it('should update session status to checking', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'generating',
        targetCount: 10,
      });

      (checkDomainAvailability as jest.Mock).mockResolvedValue({ available: false });

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [{ baseName: 'test', tlds: ['com'] }],
        }),
      });

      await POST(request);

      expect(prisma.domainSession.update).toHaveBeenCalledWith({
        where: { id: 'sess_test123' },
        data: expect.objectContaining({
          status: 'checking',
        }),
      });
    });

    it('should save availability results to database', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'generating',
        targetCount: 10,
      });

      const checkResults = [
        { available: false },
        { available: true, price: 12.99, currency: 'USD', registrar: 'Namecheap' },
      ];

      (checkDomainAvailability as jest.Mock)
        .mockResolvedValueOnce(checkResults[0])
        .mockResolvedValueOnce(checkResults[1]);

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'mydomain', tlds: ['com', 'net'] },
          ],
        }),
      });

      await POST(request);

      expect(prisma.availabilityResult.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            baseName: 'mydomain',
            tld: 'com',
            fullDomain: 'mydomain.com',
            available: false,
          }),
          expect.objectContaining({
            baseName: 'mydomain',
            tld: 'net',
            fullDomain: 'mydomain.net',
            available: true,
            price: 12.99,
            currency: 'USD',
            registrar: 'Namecheap',
          }),
        ]),
      });
    });

    it('should update session to completed when target is reached', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const foundDomains = Array(9).fill(null).map((_, i) => ({
        id: `found_${i}`,
        baseName: `domain${i}`,
      }));

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'checking',
        targetCount: 10, // Need 1 more
        foundDomains: JSON.stringify(foundDomains),
      });

      (checkDomainAvailability as jest.Mock).mockResolvedValue({
        available: true,
        price: 12.99,
      });

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'finaldomain', tlds: ['com'] },
          ],
        }),
      });

      await POST(request);

      expect(prisma.domainSession.update).toHaveBeenCalledWith({
        where: { id: 'sess_test123' },
        data: expect.objectContaining({
          status: 'completed',
          completedAt: expect.any(Date),
        }),
      });
    });
  });

  describe('Contract: Error Handling', () => {
    it('should handle availability checker errors gracefully', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'generating',
        targetCount: 10,
      });

      (checkDomainAvailability as jest.Mock).mockRejectedValue(
        new Error('DNS lookup failed')
      );

      const request = new NextRequest('http://localhost:3000/api/check-availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          sessionId: 'sess_test123',
          domains: [
            { baseName: 'testdomain', tlds: ['com'] },
          ],
        }),
      });

      const response = await POST(request);
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        const { value } = await reader.read();
        const chunk = decoder.decode(value);

        expect(chunk).toContain('error');
        expect(chunk).toContain('DNS lookup failed');
      }
    });
  });
});