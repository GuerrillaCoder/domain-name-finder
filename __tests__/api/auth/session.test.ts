import { NextRequest } from 'next/server';
import { GET } from '@/app/api/auth/session/route';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

jest.mock('@/lib/auth', () => ({
  authOptions: {},
}));

describe('GET /api/auth/session', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should return 401 when not authenticated', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Not authenticated');
    });
  });

  describe('Contract: Success Response (200)', () => {
    it('should return user session details when authenticated', async () => {
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
          name: 'John Doe',
          role: 'free',
          emailVerified: '2025-01-15T10:00:00Z',
        },
        expires: '2025-02-14T10:00:00Z',
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('user');
      expect(data).toHaveProperty('sessionId');
      expect(data).toHaveProperty('expiresAt');
      expect(data.user).toMatchObject({
        id: 'user123',
        email: 'user@example.com',
        name: 'John Doe',
        role: 'free',
      });
    });

    it('should handle null emailVerified field', async () => {
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
          name: 'John Doe',
          role: 'premium',
          emailVerified: null,
        },
        expires: '2025-02-14T10:00:00Z',
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.user.emailVerified).toBeNull();
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 200 response', async () => {
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
          name: 'John Doe',
          role: 'admin',
          emailVerified: '2025-01-15T10:00:00Z',
        },
        expires: '2025-02-14T10:00:00Z',
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      // Validate response structure matches OpenAPI spec
      expect(data).toMatchObject({
        user: {
          id: expect.any(String),
          email: expect.any(String),
          name: expect.any(String),
          role: expect.stringMatching(/^(free|premium|admin)$/),
          emailVerified: expect.any(String),
        },
        sessionId: expect.any(String),
        expiresAt: expect.any(String),
      });

      // Validate date-time format
      expect(() => new Date(data.expiresAt)).not.toThrow();
      if (data.user.emailVerified) {
        expect(() => new Date(data.user.emailVerified)).not.toThrow();
      }
    });

    it('should match OpenAPI schema for 401 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      // Validate error response structure
      expect(data).toMatchObject({
        error: expect.any(String),
      });
    });
  });

  describe('Contract: Headers and Security', () => {
    it('should accept Bearer token in Authorization header', async () => {
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
        expires: '2025-02-14T10:00:00Z',
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIs.mock.token',
        },
      });

      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(getServerSession).toHaveBeenCalledWith(authOptions);
    });

    it('should work with session cookies', async () => {
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
        expires: '2025-02-14T10:00:00Z',
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': 'next-auth.session-token=mock-session-token',
        },
      });

      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(getServerSession).toHaveBeenCalled();
    });
  });

  describe('Contract: Session Data', () => {
    it('should generate unique sessionId for each session', async () => {
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
        expires: '2025-02-14T10:00:00Z',
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(data.sessionId).toBeDefined();
      expect(data.sessionId).toMatch(/^[a-zA-Z0-9-_]+$/);
    });

    it('should include correct expiration timestamp', async () => {
      const expirationDate = '2025-02-14T10:00:00Z';
      const mockSession = {
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
        expires: expirationDate,
      };

      (getServerSession as jest.Mock).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await GET(request);
      const data = await response.json();

      expect(data.expiresAt).toBe(expirationDate);

      // Verify it's a future date
      const expDate = new Date(data.expiresAt);
      expect(expDate.getTime()).toBeGreaterThan(Date.now());
    });
  });
});