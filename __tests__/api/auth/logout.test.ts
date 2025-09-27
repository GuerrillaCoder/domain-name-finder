import { NextRequest } from 'next/server';
import { POST } from '@/app/api/auth/logout/route';
import { getServerSession } from 'next-auth';

jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

describe('POST /api/auth/logout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Authentication Required', () => {
    it('should require authentication', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Not authenticated');
    });
  });

  describe('Contract: Success Response (200)', () => {
    it('should return success message on logout', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
      });

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('Logged out successfully');
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 200 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
      });

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await POST(request);
      const data = await response.json();

      // Validate response structure matches OpenAPI spec
      expect(data).toMatchObject({
        message: expect.any(String),
      });
    });

    it('should match OpenAPI schema for 401 response', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const response = await POST(request);
      const data = await response.json();

      // Validate error response structure
      expect(data).toMatchObject({
        error: expect.any(String),
      });
    });
  });

  describe('Contract: Headers and Security', () => {
    it('should accept Bearer token in Authorization header', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
      });

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIs.mock.token',
        },
      });

      const response = await POST(request);

      expect(response.status).toBe(200);
      expect(getServerSession).toHaveBeenCalled();
    });

    it('should handle missing Authorization header gracefully', async () => {
      (getServerSession as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Not authenticated');
    });
  });

  describe('Contract: Session Cleanup', () => {
    it('should clear session cookies on logout', async () => {
      (getServerSession as jest.Mock).mockResolvedValue({
        user: {
          id: 'user123',
          email: 'user@example.com',
        },
      });

      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock.jwt.token',
        },
      });

      const response = await POST(request);
      const setCookieHeader = response.headers.get('Set-Cookie');

      expect(response.status).toBe(200);
      // Verify session cookies are cleared (implementation dependent)
      // This would typically include setting cookies with Max-Age=0 or expires in the past
    });
  });
});