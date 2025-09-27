import { NextRequest } from 'next/server';
import { POST } from '@/app/api/auth/register/route';
import { prisma } from '@/lib/db';
import bcrypt from 'bcrypt';

jest.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
}));

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Contract: Request Validation', () => {
    it('should require email field', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('email');
    });

    it('should require password field', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          confirmPassword: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('password');
    });

    it('should require confirmPassword field', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('confirmPassword');
    });

    it('should validate email format', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'invalid-email',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.field).toBe('email');
      expect(data.error).toContain('valid email');
    });

    it('should validate password minimum length', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'short',
          confirmPassword: 'short',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.field).toBe('password');
      expect(data.error).toContain('at least 8 characters');
    });

    it('should validate password maximum length', async () => {
      const longPassword = 'a'.repeat(101);
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: longPassword,
          confirmPassword: longPassword,
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.field).toBe('password');
      expect(data.error).toContain('100 characters');
    });

    it('should validate password confirmation match', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
          confirmPassword: 'DifferentPass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.field).toBe('confirmPassword');
      expect(data.error).toContain('match');
    });

    it('should validate optional name field pattern', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
          name: 'Invalid@Name#',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.field).toBe('name');
      expect(data.error).toContain('alphanumeric');
    });
  });

  describe('Contract: Success Response (201)', () => {
    it('should return user object and token on successful registration', async () => {
      const mockUser = {
        id: 'clh1234567890abcdef',
        email: 'user@example.com',
        name: 'John Doe',
        role: 'free',
        createdAt: new Date(),
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.create as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedpassword');

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
          name: 'John Doe',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data).toHaveProperty('user');
      expect(data).toHaveProperty('token');
      expect(data.user).toMatchObject({
        id: expect.any(String),
        email: 'user@example.com',
        name: 'John Doe',
        role: 'free',
      });
      expect(data.token).toMatch(/^eyJ/); // JWT starts with 'eyJ'
    });
  });

  describe('Contract: Conflict Response (409)', () => {
    it('should return 409 when email already exists', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing-user',
        email: 'user@example.com',
      });

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toBe('Email already registered');
    });
  });

  describe('Contract: Response Schema Validation', () => {
    it('should match OpenAPI schema for 201 response', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.create as jest.Mock).mockResolvedValue({
        id: 'clh1234567890abcdef',
        email: 'user@example.com',
        name: 'John Doe',
        role: 'free',
        createdAt: new Date(),
      });
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedpassword');

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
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
        },
        token: expect.any(String),
      });
    });

    it('should match OpenAPI schema for 400 response', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'invalid-email',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      // Validate error response structure
      expect(data).toMatchObject({
        error: expect.any(String),
        field: expect.any(String),
      });
    });
  });
});