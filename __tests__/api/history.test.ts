import { NextRequest } from 'next/server';
import { GET } from '@/app/api/history/route';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/db';

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

jest.mock('@/lib/db', () => ({
  prisma: {
    domainSession: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

describe('GET /api/history', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should require authentication', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Not authenticated');
    });
  });

  describe('Contract: Query Parameters', () => {
    beforeEach(() => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });
    });

    it('should accept page parameter', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history?page=2', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20, // Page 2, assuming limit of 20
          take: 20,
        })
      );
    });

    it('should accept limit parameter', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history?limit=50', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 50,
        })
      );
    });

    it('should accept status filter', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history?status=completed', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'completed',
          }),
        })
      );
    });

    it('should accept date range filters', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const fromDate = '2025-09-01T00:00:00Z';
      const toDate = '2025-09-30T23:59:59Z';

      const request = new NextRequest(
        `http://localhost:3000/api/history?from=${fromDate}&to=${toDate}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        }
      );

      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: {
              gte: new Date(fromDate),
              lte: new Date(toDate),
            },
          }),
        })
      );
    });

    it('should validate page parameter', async () => {
      const request = new NextRequest('http://localhost:3000/api/history?page=0', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid page number');
    });

    it('should validate limit parameter', async () => {
      const request = new NextRequest('http://localhost:3000/api/history?limit=1000', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Limit cannot exceed 100');
    });
  });

  describe('Contract: Success Response (200)', () => {
    it('should return user session history', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSessions = [
        {
          id: 'sess_1',
          userId: 'user123',
          description: 'E-commerce website',
          targetCount: 10,
          status: 'completed',
          foundDomains: JSON.stringify([
            { baseName: 'shopify', availableTlds: ['io'] },
            { baseName: 'buymart', availableTlds: ['com', 'net'] },
          ]),
          stats: JSON.stringify({
            totalGenerated: 20,
            totalChecked: 60,
            totalFound: 10,
          }),
          createdAt: new Date('2025-09-25T10:00:00Z'),
          completedAt: new Date('2025-09-25T10:15:00Z'),
        },
        {
          id: 'sess_2',
          userId: 'user123',
          description: 'Tech blog',
          targetCount: 5,
          status: 'completed',
          foundDomains: JSON.stringify([
            { baseName: 'techflow', availableTlds: ['dev', 'tech'] },
          ]),
          stats: JSON.stringify({
            totalGenerated: 10,
            totalChecked: 30,
            totalFound: 5,
          }),
          createdAt: new Date('2025-09-26T14:00:00Z'),
          completedAt: new Date('2025-09-26T14:10:00Z'),
        },
      ];

      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue(mockSessions);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(2);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toMatchObject({
        sessions: expect.arrayContaining([
          expect.objectContaining({
            sessionId: 'sess_1',
            description: 'E-commerce website',
            targetCount: 10,
            status: 'completed',
            foundCount: 2,
            createdAt: '2025-09-25T10:00:00.000Z',
            completedAt: '2025-09-25T10:15:00.000Z',
          }),
          expect.objectContaining({
            sessionId: 'sess_2',
            description: 'Tech blog',
            targetCount: 5,
            status: 'completed',
            foundCount: 1,
            createdAt: '2025-09-26T14:00:00.000Z',
            completedAt: '2025-09-26T14:10:00.000Z',
          }),
        ]),
        pagination: {
          page: 1,
          limit: 20,
          total: 2,
          totalPages: 1,
        },
      });
    });

    it('should return empty array when no sessions exist', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.sessions).toEqual([]);
      expect(data.pagination.total).toBe(0);
    });

    it('should include summary statistics', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSessions = [
        {
          id: 'sess_1',
          userId: 'user123',
          status: 'completed',
          stats: JSON.stringify({
            totalGenerated: 20,
            totalChecked: 60,
            totalFound: 10,
            averageResponseTime: 450,
            apiCalls: {
              openai: 2,
              availability: 60,
            },
          }),
          createdAt: new Date(),
        },
      ];

      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue(mockSessions);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(1);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.sessions[0]).toMatchObject({
        stats: {
          totalGenerated: 20,
          totalChecked: 60,
          totalFound: 10,
          averageResponseTime: 450,
        },
      });
    });
  });

  describe('Contract: Pagination', () => {
    beforeEach(() => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });
    });

    it('should handle pagination correctly', async () => {
      // Mock 50 sessions total
      const mockSessions = Array(20).fill(null).map((_, i) => ({
        id: `sess_${i + 21}`, // Page 2 sessions (21-40)
        userId: 'user123',
        status: 'completed',
        createdAt: new Date(),
      }));

      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue(mockSessions);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(50);

      const request = new NextRequest('http://localhost:3000/api/history?page=2&limit=20', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.pagination).toEqual({
        page: 2,
        limit: 20,
        total: 50,
        totalPages: 3,
      });
      expect(data.sessions).toHaveLength(20);
    });

    it('should return hasNext and hasPrev flags', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(100);

      const request = new NextRequest('http://localhost:3000/api/history?page=3&limit=20', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.pagination).toMatchObject({
        page: 3,
        totalPages: 5,
        hasNext: true,
        hasPrev: true,
      });
    });
  });

  describe('Contract: Sorting', () => {
    beforeEach(() => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });
    });

    it('should sort by creation date descending by default', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      await GET(request);

      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: {
            createdAt: 'desc',
          },
        })
      );
    });

    it('should support custom sort parameters', async () => {
      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history?sort=targetCount&order=asc', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      await GET(request);

      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: {
            targetCount: 'asc',
          },
        })
      );
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 200 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      const mockSession = {
        id: 'sess_test',
        userId: 'user123',
        description: 'Test',
        targetCount: 5,
        selectedTlds: JSON.stringify(['com']),
        status: 'completed',
        foundDomains: JSON.stringify([]),
        stats: JSON.stringify({
          totalGenerated: 10,
          totalChecked: 10,
          totalFound: 5,
        }),
        createdAt: new Date(),
        completedAt: new Date(),
      };

      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([mockSession]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(1);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(data).toMatchObject({
        sessions: expect.arrayContaining([
          expect.objectContaining({
            sessionId: expect.any(String),
            description: expect.any(String),
            targetCount: expect.any(Number),
            status: expect.stringMatching(/^(idle|generating|checking|completed|cancelled|error)$/),
            foundCount: expect.any(Number),
            createdAt: expect.any(String),
          }),
        ]),
        pagination: expect.objectContaining({
          page: expect.any(Number),
          limit: expect.any(Number),
          total: expect.any(Number),
          totalPages: expect.any(Number),
        }),
      });
    });
  });

  describe('Contract: Access Control', () => {
    it('should only return sessions for authenticated user', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: { id: 'user123', email: 'user@example.com' },
      });

      (prisma.domainSession.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.domainSession.count as jest.Mock).mockResolvedValue(0);

      const request = new NextRequest('http://localhost:3000/api/history', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      await GET(request);

      expect(prisma.domainSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user123',
          }),
        })
      );
    });
  });
});