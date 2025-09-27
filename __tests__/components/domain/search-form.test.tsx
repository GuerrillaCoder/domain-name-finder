import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DomainSearchForm } from '@/app/components/domain/search-form';

describe('DomainSearchForm', () => {
  const mockOnSubmit = jest.fn();
  const defaultProps = {
    onSubmit: mockOnSubmit,
    isLoading: false,
    selectedTlds: ['com', 'net', 'org'],
  };

  beforeEach(() => {
    mockOnSubmit.mockClear();
  });

  it('renders all form fields correctly', () => {
    render(<DomainSearchForm {...defaultProps} />);

    expect(screen.getByLabelText(/business description/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/keywords/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/number of domains/i)).toBeInTheDocument();
    expect(screen.getByText(/selected tlds/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /generate domain names/i })).toBeInTheDocument();
  });

  it('displays selected TLDs correctly', () => {
    render(<DomainSearchForm {...defaultProps} />);

    expect(screen.getByText('3 TLDs selected: com, net, org')).toBeInTheDocument();
  });

  it('shows warning when no TLDs are selected', () => {
    render(<DomainSearchForm {...defaultProps} selectedTlds={[]} />);

    expect(screen.getByText('No TLDs selected. Please select at least one TLD.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /generate domain names/i })).toBeDisabled();
  });

  it('validates description length', async () => {
    render(<DomainSearchForm {...defaultProps} />);

    const textarea = screen.getByLabelText(/business description/i);
    const submitButton = screen.getByRole('button', { name: /generate domain names/i });

    // Too short description
    fireEvent.change(textarea, { target: { value: 'Short' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Description must be at least 10 characters')).toBeInTheDocument();
    });

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('shows character count for description', () => {
    render(<DomainSearchForm {...defaultProps} />);

    const textarea = screen.getByLabelText(/business description/i);

    fireEvent.change(textarea, { target: { value: 'This is a test description' } });

    expect(screen.getByText('26/500 characters')).toBeInTheDocument();
  });

  it('updates target count value with slider', () => {
    render(<DomainSearchForm {...defaultProps} />);

    const slider = screen.getByLabelText(/number of domains/i);

    fireEvent.change(slider, { target: { value: '50' } });

    expect(screen.getByText('50')).toBeInTheDocument();
  });

  it('submits form with valid data', async () => {
    render(<DomainSearchForm {...defaultProps} />);

    const textarea = screen.getByLabelText(/business description/i);
    const keywordsInput = screen.getByLabelText(/keywords/i);
    const submitButton = screen.getByRole('button', { name: /generate domain names/i });

    fireEvent.change(textarea, {
      target: { value: 'An online marketplace for handmade crafts' }
    });
    fireEvent.change(keywordsInput, {
      target: { value: 'craft, handmade, marketplace' }
    });

    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith({
        description: 'An online marketplace for handmade crafts',
        targetCount: 20,
        keywords: 'craft, handmade, marketplace',
        selectedTlds: ['com', 'net', 'org'],
      });
    });
  });

  it('disables form when loading', () => {
    render(<DomainSearchForm {...defaultProps} isLoading={true} />);

    expect(screen.getByLabelText(/business description/i)).toBeDisabled();
    expect(screen.getByLabelText(/keywords/i)).toBeDisabled();
    expect(screen.getByLabelText(/number of domains/i)).toBeDisabled();

    const submitButton = screen.getByRole('button');
    expect(submitButton).toBeDisabled();
    expect(screen.getByText(/generating domain names/i)).toBeInTheDocument();
  });

  it('handles optional keywords field', async () => {
    render(<DomainSearchForm {...defaultProps} />);

    const textarea = screen.getByLabelText(/business description/i);
    const submitButton = screen.getByRole('button', { name: /generate domain names/i });

    fireEvent.change(textarea, {
      target: { value: 'An online marketplace for handmade crafts' }
    });

    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'An online marketplace for handmade crafts',
          keywords: '',
        })
      );
    });
  });

  it('enforces maximum description length', () => {
    render(<DomainSearchForm {...defaultProps} />);

    const textarea = screen.getByLabelText(/business description/i);
    const longText = 'a'.repeat(501);

    fireEvent.change(textarea, { target: { value: longText } });

    expect(screen.getByText('Description must be less than 500 characters')).toBeInTheDocument();
  });
});