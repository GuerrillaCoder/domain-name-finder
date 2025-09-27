import { NextRequest } from 'next/server';
import { GET } from '@/app/api/session/[id]/route';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/db';

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

jest.mock('@/lib/db', () => ({
  prisma: {
    domainSession: {
      findUnique: jest.fn(),
    },
  },
}));

describe('GET /api/session/[id]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should require authentication', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Not authenticated');
    });
  });

  describe('Contract: Parameter Validation', () => {
    beforeEach(() => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });
    });

    it('should require valid session ID format', async () => {
      const request = new NextRequest('http://localhost:3000/api/session/invalid-id', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'invalid-id' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid session ID');
    });

    it('should return 404 for non-existent session', async () => {
      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/session/sess_nonexistent', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_nonexistent' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Session not found');
    });
  });

  describe('Contract: Success Response (200)', () => {
    it('should return complete session details', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_test123',
        userId: 'user123',
        description: 'A platform for learning programming',
        targetCount: 10,
        selectedTlds: JSON.stringify(['com', 'io', 'dev']),
        status: 'completed',
        foundDomains: JSON.stringify([
          {
            id: 'found_1',
            baseName: 'codelearn',
            availableTlds: ['io', 'dev'],
            recommendedTld: 'io',
          },
          {
            id: 'found_2',
            baseName: 'devacademy',
            availableTlds: ['com', 'dev'],
            recommendedTld: 'com',
          },
        ]),
        suggestions: [
          {
            id: 'sugg_1',
            baseName: 'codelearn',
            generationType: 'compound',
            score: 92,
            reasoning: 'Combines code and learning',
          },
          {
            id: 'sugg_2',
            baseName: 'devacademy',
            generationType: 'compound',
            score: 88,
            reasoning: 'Developer academy concept',
          },
        ],
        stats: JSON.stringify({
          totalGenerated: 20,
          totalChecked: 60,
          totalFound: 10,
          generationAttempts: 2,
          averageResponseTime: 450,
          apiCalls: {
            openai: 2,
            availability: 60,
          },
        }),
        createdAt: new Date('2025-09-27T10:00:00Z'),
        completedAt: new Date('2025-09-27T10:15:00Z'),
      };

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toMatchObject({
        sessionId: 'sess_test123',
        description: 'A platform for learning programming',
        targetCount: 10,
        selectedTlds: ['com', 'io', 'dev'],
        status: 'completed',
        foundDomains: expect.arrayContaining([
          expect.objectContaining({
            baseName: 'codelearn',
            availableTlds: ['io', 'dev'],
          }),
          expect.objectContaining({
            baseName: 'devacademy',
            availableTlds: ['com', 'dev'],
          }),
        ]),
        stats: expect.objectContaining({
          totalGenerated: 20,
          totalChecked: 60,
          totalFound: 10,
        }),
        createdAt: '2025-09-27T10:00:00.000Z',
        completedAt: '2025-09-27T10:15:00.000Z',
      });
    });

    it('should include suggestions with session details', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_test123',
        userId: 'user123',
        status: 'completed',
        suggestions: [
          {
            id: 'sugg_1',
            baseName: 'technovate',
            generationType: 'creative',
            score: 95,
            availabilityResults: [
              {
                tld: 'com',
                available: false,
              },
              {
                tld: 'io',
                available: true,
                price: 35.00,
                currency: 'USD',
              },
            ],
          },
        ],
        createdAt: new Date(),
      };

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.suggestions).toHaveLength(1);
      expect(data.suggestions[0]).toMatchObject({
        baseName: 'technovate',
        generationType: 'creative',
        score: 95,
      });
    });
  });

  describe('Contract: Access Control', () => {
    it('should return 403 for session owned by another user', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'other-user-id', // Different user
        status: 'completed',
      });

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toBe('Access denied');
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 200 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_test123',
        userId: 'user123',
        description: 'Test website',
        targetCount: 5,
        selectedTlds: JSON.stringify(['com', 'net']),
        status: 'idle',
        foundDomains: JSON.stringify([]),
        suggestions: [],
        stats: JSON.stringify({
          totalGenerated: 0,
          totalChecked: 0,
          totalFound: 0,
          generationAttempts: 0,
          averageResponseTime: 0,
          apiCalls: { openai: 0, availability: 0 },
        }),
        createdAt: new Date(),
      };

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      // Validate response structure matches OpenAPI spec
      expect(data).toMatchObject({
        sessionId: expect.stringMatching(/^sess_/),
        description: expect.any(String),
        targetCount: expect.any(Number),
        selectedTlds: expect.any(Array),
        status: expect.stringMatching(/^(idle|generating|checking|completed|cancelled|error)$/),
        foundDomains: expect.any(Array),
        suggestions: expect.any(Array),
        stats: expect.objectContaining({
          totalGenerated: expect.any(Number),
          totalChecked: expect.any(Number),
          totalFound: expect.any(Number),
          generationAttempts: expect.any(Number),
          averageResponseTime: expect.any(Number),
          apiCalls: expect.objectContaining({
            openai: expect.any(Number),
            availability: expect.any(Number),
          }),
        }),
        createdAt: expect.any(String),
      });
    });

    it('should handle sessions with no found domains', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_test123',
        userId: 'user123',
        status: 'cancelled',
        foundDomains: JSON.stringify([]),
        suggestions: [],
        createdAt: new Date(),
      };

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.foundDomains).toEqual([]);
      expect(data.suggestions).toEqual([]);
      expect(data.status).toBe('cancelled');
    });
  });

  describe('Contract: Include Relations', () => {
    it('should include related suggestions and availability results', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'sess_test123',
        userId: 'user123',
        status: 'completed',
        suggestions: [
          {
            id: 'sugg_1',
            baseName: 'innovatech',
            availabilityResults: [
              {
                id: 'avail_1',
                tld: 'com',
                fullDomain: 'innovatech.com',
                available: false,
                checkMethod: 'dns',
                checkedAt: new Date('2025-09-27T10:05:00Z'),
                responseTime: 234,
              },
              {
                id: 'avail_2',
                tld: 'io',
                fullDomain: 'innovatech.io',
                available: true,
                price: 35.00,
                currency: 'USD',
                registrar: 'Namecheap',
                checkMethod: 'registrar_api',
                checkedAt: new Date('2025-09-27T10:05:01Z'),
                responseTime: 456,
              },
            ],
          },
        ],
        createdAt: new Date(),
      });

      const request = new NextRequest('http://localhost:3000/api/session/sess_test123', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request, { params: { id: 'sess_test123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.suggestions[0].availabilityResults).toHaveLength(2);
      expect(data.suggestions[0].availabilityResults[0]).toMatchObject({
        tld: 'com',
        fullDomain: 'innovatech.com',
        available: false,
        checkMethod: 'dns',
      });
      expect(data.suggestions[0].availabilityResults[1]).toMatchObject({
        tld: 'io',
        fullDomain: 'innovatech.io',
        available: true,
        price: 35.00,
        registrar: 'Namecheap',
      });
    });
  });
});