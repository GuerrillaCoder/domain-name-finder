import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegisterForm } from '@/app/components/auth/register-form';
import { useRouter } from 'next/navigation';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock fetch for API calls
global.fetch = jest.fn();

describe('RegisterForm Component', () => {
  let mockPush: jest.Mock;

  beforeEach(() => {
    mockPush = jest.fn();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
      refresh: jest.fn(),
    });
    jest.clearAllMocks();
  });

  describe('Form Rendering', () => {
    it('should render email input field', () => {
      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      expect(emailInput).toBeInTheDocument();
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toHaveAttribute('required');
    });

    it('should render password input field', () => {
      render(<RegisterForm />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      expect(passwordInput).toBeInTheDocument();
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toHaveAttribute('required');
    });

    it('should render confirm password input field', () => {
      render(<RegisterForm />);

      const confirmInput = screen.getByLabelText(/confirm password/i);
      expect(confirmInput).toBeInTheDocument();
      expect(confirmInput).toHaveAttribute('type', 'password');
      expect(confirmInput).toHaveAttribute('required');
    });

    it('should render optional name input field', () => {
      render(<RegisterForm />);

      const nameInput = screen.getByLabelText(/full name/i);
      expect(nameInput).toBeInTheDocument();
      expect(nameInput).toHaveAttribute('type', 'text');
      expect(nameInput).not.toHaveAttribute('required');
    });

    it('should render submit button', () => {
      render(<RegisterForm />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      expect(submitButton).toBeInTheDocument();
      expect(submitButton).toHaveAttribute('type', 'submit');
    });

    it('should render link to login page', () => {
      render(<RegisterForm />);

      const loginLink = screen.getByText(/already have an account/i);
      expect(loginLink).toBeInTheDocument();
      expect(loginLink.closest('a')).toHaveAttribute('href', '/login');
    });

    it('should render terms and conditions checkbox', () => {
      render(<RegisterForm />);

      const termsCheckbox = screen.getByLabelText(/terms and conditions/i);
      expect(termsCheckbox).toBeInTheDocument();
      expect(termsCheckbox).toHaveAttribute('type', 'checkbox');
      expect(termsCheckbox).toHaveAttribute('required');
    });
  });

  describe('Form Validation', () => {
    it('should show error for invalid email format', async () => {
      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);

      await userEvent.type(emailInput, 'invalid-email');
      fireEvent.blur(emailInput);

      const errorMessage = await screen.findByText(/please enter a valid email/i);
      expect(errorMessage).toBeInTheDocument();
    });

    it('should show error for password less than 8 characters', async () => {
      render(<RegisterForm />);

      const passwordInput = screen.getByLabelText(/^password$/i);

      await userEvent.type(passwordInput, 'short');
      fireEvent.blur(passwordInput);

      const errorMessage = await screen.findByText(/password must be at least 8 characters/i);
      expect(errorMessage).toBeInTheDocument();
    });

    it('should show error for password exceeding 100 characters', async () => {
      render(<RegisterForm />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      const longPassword = 'a'.repeat(101);

      await userEvent.type(passwordInput, longPassword);
      fireEvent.blur(passwordInput);

      const errorMessage = await screen.findByText(/password must not exceed 100 characters/i);
      expect(errorMessage).toBeInTheDocument();
    });

    it('should show error when passwords do not match', async () => {
      render(<RegisterForm />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);

      await userEvent.type(passwordInput, 'SecurePass123');
      await userEvent.type(confirmInput, 'DifferentPass123');
      fireEvent.blur(confirmInput);

      const errorMessage = await screen.findByText(/passwords do not match/i);
      expect(errorMessage).toBeInTheDocument();
    });

    it('should validate name field pattern', async () => {
      render(<RegisterForm />);

      const nameInput = screen.getByLabelText(/full name/i);

      await userEvent.type(nameInput, 'Invalid@Name#');
      fireEvent.blur(nameInput);

      const errorMessage = await screen.findByText(/name can only contain letters, numbers, spaces, hyphens, and apostrophes/i);
      expect(errorMessage).toBeInTheDocument();
    });

    it('should require terms acceptance', async () => {
      render(<RegisterForm />);

      const submitButton = screen.getByRole('button', { name: /create account/i });

      // Fill valid data but don't check terms
      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);

      await userEvent.type(emailInput, 'user@example.com');
      await userEvent.type(passwordInput, 'SecurePass123');
      await userEvent.type(confirmInput, 'SecurePass123');

      await userEvent.click(submitButton);

      const errorMessage = await screen.findByText(/you must accept the terms and conditions/i);
      expect(errorMessage).toBeInTheDocument();
    });

    it('should show password strength indicator', async () => {
      render(<RegisterForm />);

      const passwordInput = screen.getByLabelText(/^password$/i);

      // Weak password
      await userEvent.type(passwordInput, 'password');
      expect(screen.getByText(/weak/i)).toBeInTheDocument();

      // Medium password
      await userEvent.clear(passwordInput);
      await userEvent.type(passwordInput, 'Password1');
      expect(screen.getByText(/medium/i)).toBeInTheDocument();

      // Strong password
      await userEvent.clear(passwordInput);
      await userEvent.type(passwordInput, 'SecureP@ss123');
      expect(screen.getByText(/strong/i)).toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('should submit form with valid data', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: 'user123', email: 'user@example.com' },
          token: 'mock-token'
        }),
      });

      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const nameInput = screen.getByLabelText(/full name/i);
      const termsCheckbox = screen.getByLabelText(/terms and conditions/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await userEvent.type(emailInput, 'user@example.com');
      await userEvent.type(passwordInput, 'SecurePass123');
      await userEvent.type(confirmInput, 'SecurePass123');
      await userEvent.type(nameInput, 'John Doe');
      await userEvent.click(termsCheckbox);
      await userEvent.click(submitButton);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'user@example.com',
            password: 'SecurePass123',
            confirmPassword: 'SecurePass123',
            name: 'John Doe',
          }),
        });
      });
    });

    it('should redirect to login on successful registration', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: 'user123', email: 'user@example.com' },
          token: 'mock-token'
        }),
      });

      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByLabelText(/terms and conditions/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await userEvent.type(emailInput, 'user@example.com');
      await userEvent.type(passwordInput, 'SecurePass123');
      await userEvent.type(confirmInput, 'SecurePass123');
      await userEvent.click(termsCheckbox);
      await userEvent.click(submitButton);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/login?registered=true');
      });
    });

    it('should handle email already exists error', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({
          error: 'Email already registered'
        }),
      });

      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByLabelText(/terms and conditions/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await userEvent.type(emailInput, 'existing@example.com');
      await userEvent.type(passwordInput, 'SecurePass123');
      await userEvent.type(confirmInput, 'SecurePass123');
      await userEvent.click(termsCheckbox);
      await userEvent.click(submitButton);

      const errorMessage = await screen.findByText(/email already registered/i);
      expect(errorMessage).toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('should show loading state during submission', async () => {
      (global.fetch as jest.Mock).mockImplementation(() =>
        new Promise(resolve => setTimeout(() => resolve({
          ok: true,
          json: async () => ({ user: {}, token: 'token' })
        }), 100))
      );

      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByLabelText(/terms and conditions/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await userEvent.type(emailInput, 'user@example.com');
      await userEvent.type(passwordInput, 'SecurePass123');
      await userEvent.type(confirmInput, 'SecurePass123');
      await userEvent.click(termsCheckbox);
      await userEvent.click(submitButton);

      expect(screen.getByText(/creating account/i)).toBeInTheDocument();
      expect(submitButton).toBeDisabled();

      await waitFor(() => {
        expect(screen.queryByText(/creating account/i)).not.toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have accessible form labels', () => {
      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const nameInput = screen.getByLabelText(/full name/i);

      expect(emailInput).toHaveAccessibleName();
      expect(passwordInput).toHaveAccessibleName();
      expect(confirmInput).toHaveAccessibleName();
      expect(nameInput).toHaveAccessibleName();
    });

    it('should support keyboard navigation', async () => {
      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const nameInput = screen.getByLabelText(/full name/i);

      emailInput.focus();
      expect(document.activeElement).toBe(emailInput);

      await userEvent.tab();
      expect(document.activeElement).toBe(passwordInput);

      await userEvent.tab();
      expect(document.activeElement).toBe(confirmInput);

      await userEvent.tab();
      expect(document.activeElement).toBe(nameInput);
    });

    it('should announce errors to screen readers', async () => {
      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);

      await userEvent.type(emailInput, 'invalid');
      fireEvent.blur(emailInput);

      const errorMessage = await screen.findByText(/please enter a valid email/i);
      expect(errorMessage).toHaveAttribute('role', 'alert');
    });

    it('should have proper ARIA attributes on required fields', () => {
      render(<RegisterForm />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByLabelText(/terms and conditions/i);

      expect(emailInput).toHaveAttribute('aria-required', 'true');
      expect(passwordInput).toHaveAttribute('aria-required', 'true');
      expect(confirmInput).toHaveAttribute('aria-required', 'true');
      expect(termsCheckbox).toHaveAttribute('aria-required', 'true');
    });
  });
});