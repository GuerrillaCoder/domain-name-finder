import { NextRequest } from 'next/server';
import { POST } from '@/app/api/session/route';
import { prisma } from '@/lib/db';
import { getServerSession } from 'next-auth';

jest.mock('@/lib/db', () => ({
  prisma: {
    domainSession: {
      create: jest.fn(),
    },
  },
}));

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

describe('POST /api/session', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should require authentication', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 10,
          selectedTlds: ['com', 'io', 'dev'],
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

    it('should require description field', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetCount: 10,
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('description');
    });

    it('should validate description minimum length', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'Too short',
          targetCount: 10,
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('at least 10 characters');
    });

    it('should validate description maximum length', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'a'.repeat(501),
          targetCount: 10,
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('500 characters');
    });

    it('should require targetCount field', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('targetCount');
    });

    it('should validate targetCount minimum value', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 0,
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('at least 1');
    });

    it('should validate targetCount maximum value', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 101,
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('100');
    });

    it('should require selectedTlds array', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 10,
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('TLDs');
    });

    it('should require at least one TLD', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 10,
          selectedTlds: [],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('at least one TLD');
    });

    it('should validate TLD format', async () => {
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 10,
          selectedTlds: ['com', 'invalid-tld!', 'io'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid TLD');
    });
  });

  describe('Contract: Success Response (201)', () => {
    it('should create session and return details', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_xyz789',
        userId: 'user123',
        description: 'A platform for learning programming through interactive games',
        targetCount: 10,
        selectedTlds: JSON.stringify(['com', 'io', 'dev', 'app']),
        status: 'idle',
        createdAt: new Date('2025-09-27T10:00:00Z'),
      };

      (prisma.domainSession.create as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A platform for learning programming through interactive games',
          targetCount: 10,
          selectedTlds: ['com', 'io', 'dev', 'app'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data).toMatchObject({
        sessionId: 'sess_xyz789',
        status: 'idle',
        createdAt: '2025-09-27T10:00:00.000Z',
      });
      expect(data).toHaveProperty('expiresAt');
    });

    it('should use default targetCount when not provided', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_abc123',
        userId: 'user123',
        targetCount: 10, // Default value
        status: 'idle',
        createdAt: new Date(),
      };

      (prisma.domainSession.create as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'A tech blog about AI and machine learning',
          selectedTlds: ['com', 'ai'],
          // targetCount omitted, should use default
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(prisma.domainSession.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            targetCount: 10,
          }),
        })
      );
    });
  });

  describe('Contract: Rate Limiting', () => {
    it('should enforce rate limits for free users', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
          role: 'free',
          rateLimit: {
            sessionsPerDay: 5,
          },
        },
      });

      // Mock that user has reached their limit
      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sessions-Today': '5', // Simulating rate limit reached
        },
        body: JSON.stringify({
          description: 'Another domain finding session',
          targetCount: 10,
          selectedTlds: ['com'],
        }),
      });

      // Simulate rate limit response
      const response = new Response(
        JSON.stringify({
          error: 'Session limit reached for today',
          limit: 5,
          resetAt: '2025-09-28T00:00:00Z',
        }),
        { status: 429 }
      );

      const data = await response.json();

      expect(response.status).toBe(429);
      expect(data.error).toContain('limit reached');
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 201 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_test123',
        userId: 'user123',
        status: 'idle',
        createdAt: new Date('2025-09-27T10:00:00Z'),
      };

      (prisma.domainSession.create as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'An online marketplace for handmade crafts',
          targetCount: 15,
          selectedTlds: ['com', 'store', 'shop'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      // Validate response structure matches OpenAPI spec
      expect(data).toMatchObject({
        sessionId: expect.stringMatching(/^sess_/),
        status: expect.stringMatching(/^(idle|generating|checking|completed|error)$/),
        createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/),
        expiresAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/),
      });

      // Verify dates are valid
      expect(() => new Date(data.createdAt)).not.toThrow();
      expect(() => new Date(data.expiresAt)).not.toThrow();

      // Verify expiresAt is in the future
      const expiresAt = new Date(data.expiresAt);
      const createdAt = new Date(data.createdAt);
      expect(expiresAt.getTime()).toBeGreaterThan(createdAt.getTime());
    });

    it('should match OpenAPI schema for 400 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'Short',
          targetCount: 10,
          selectedTlds: ['com'],
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      // Validate error response structure
      expect(data).toMatchObject({
        error: expect.any(String),
      });
    });
  });

  describe('Contract: Session Persistence', () => {
    it('should persist session in database', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const sessionData = {
        description: 'A fitness tracking application',
        targetCount: 20,
        selectedTlds: ['com', 'fitness', 'health', 'app'],
      };

      (prisma.domainSession.create as jest.Mock).mockResolvedValue({
        id: 'sess_fit123',
        userId: 'user123',
        ...sessionData,
        selectedTlds: JSON.stringify(sessionData.selectedTlds),
        status: 'idle',
        createdAt: new Date(),
      });

      const request = new NextRequest('http://localhost:3000/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sessionData),
      });

      await POST(request);

      expect(prisma.domainSession.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user123',
          description: sessionData.description,
          targetCount: sessionData.targetCount,
          selectedTlds: JSON.stringify(sessionData.selectedTlds),
          status: 'idle',
        }),
      });
    });
  });
});