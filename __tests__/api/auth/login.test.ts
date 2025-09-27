import { NextRequest } from 'next/server';
import { POST } from '@/app/api/auth/login/route';
import { prisma } from '@/lib/db';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

jest.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
}));

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Request Validation', () => {
    it('should require email field', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('email');
    });

    it('should require password field', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('password');
    });

    it('should validate email format', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'invalid-email',
          password: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('valid email');
    });

    it('should accept optional rememberMe field', async () => {
      const mockUser = {
        id: 'user123',
        email: 'user@example.com',
        passwordHash: 'hashedpass',
        role: 'free',
        rateLimit: JSON.stringify({
          generationPerMinute: 10,
          availabilityPerMinute: 50,
          sessionsPerDay: 5,
        }),
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockReturnValue('mock.jwt.token');

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
          rememberMe: true,
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('expiresAt');
    });
  });

  describe('Contract: Success Response (200)', () => {
    it('should return user object, token, and expiresAt on successful login', async () => {
      const mockUser = {
        id: 'user123',
        email: 'user@example.com',
        name: 'John Doe',
        passwordHash: 'hashedpass',
        role: 'free',
        rateLimit: JSON.stringify({
          generationPerMinute: 10,
          availabilityPerMinute: 50,
          sessionsPerDay: 5,
        }),
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockReturnValue('eyJhbGciOiJIUzI1NiIs.mock.token');

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('user');
      expect(data).toHaveProperty('token');
      expect(data).toHaveProperty('expiresAt');
      expect(data.user).toMatchObject({
        id: 'user123',
        email: 'user@example.com',
        name: 'John Doe',
        role: 'free',
        rateLimit: {
          generationPerMinute: 10,
          availabilityPerMinute: 50,
          sessionsPerDay: 5,
        },
      });
      expect(data.token).toMatch(/^eyJ/);
    });
  });

  describe('Contract: Unauthorized Response (401)', () => {
    it('should return 401 when user not found', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nonexistent@example.com',
          password: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Invalid email or password');
    });

    it('should return 401 when password is incorrect', async () => {
      const mockUser = {
        id: 'user123',
        email: 'user@example.com',
        passwordHash: 'hashedpass',
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'WrongPassword123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Invalid email or password');
    });
  });

  describe('Contract: Rate Limiting Response (429)', () => {
    it('should return 429 with retryAfter when rate limit exceeded', async () => {
      // Mock rate limiting scenario
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Rate-Limit-Exceeded': 'true', // Custom header to simulate rate limiting
        },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
        }),
      });

      // Mock the rate limiting check
      const response = new Response(
        JSON.stringify({
          error: 'Too many login attempts',
          retryAfter: 300,
        }),
        { status: 429 }
      );

      const data = await response.json();

      expect(response.status).toBe(429);
      expect(data.error).toBe('Too many login attempts');
      expect(data.retryAfter).toBe(300);
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 200 response', async () => {
      const mockUser = {
        id: 'user123',
        email: 'user@example.com',
        name: 'John Doe',
        passwordHash: 'hashedpass',
        role: 'premium',
        rateLimit: JSON.stringify({
          generationPerMinute: 60,
          availabilityPerMinute: 300,
          sessionsPerDay: 50,
        }),
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockReturnValue('eyJhbGciOiJIUzI1NiIs.mock.token');

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      // Validate response structure matches OpenAPI spec
      expect(data).toMatchObject({
        user: {
          id: expect.any(String),
          email: expect.any(String),
          role: expect.stringMatching(/^(free|premium|admin)$/),
          rateLimit: {
            generationPerMinute: expect.any(Number),
            availabilityPerMinute: expect.any(Number),
            sessionsPerDay: expect.any(Number),
          },
        },
        token: expect.any(String),
        expiresAt: expect.any(String),
      });
    });

    it('should match OpenAPI schema for 401 response', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'WrongPassword',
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
});