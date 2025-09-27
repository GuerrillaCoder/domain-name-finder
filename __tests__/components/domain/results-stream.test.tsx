import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ResultsStream } from '@/app/components/domain/results-stream';

// Mock EventSource
class MockEventSource {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  readyState: number = EventSource.CONNECTING;
  url: string;

  constructor(url: string) {
    this.url = url;
    setTimeout(() => {
      this.readyState = EventSource.OPEN;
    }, 0);
  }

  close() {
    this.readyState = EventSource.CLOSED;
  }

  simulateMessage(data: any) {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data: JSON.stringify(data) }));
    }
  }

  simulateError() {
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
  }
}

// Replace global EventSource with mock
(global as any).EventSource = MockEventSource;

describe('ResultsStream', () => {
  let mockEventSource: MockEventSource;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders initial loading state when streaming', () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    // Should show skeleton loaders
    expect(screen.getByText('Results')).toBeInTheDocument();
    expect(screen.getByText('Generated: 0')).toBeInTheDocument();
    expect(screen.getByText('Checked: 0')).toBeInTheDocument();
    expect(screen.getByText('Available: 0')).toBeInTheDocument();
  });

  it('does not create EventSource when not streaming', () => {
    const createEventSourceSpy = jest.spyOn(global as any, 'EventSource');

    render(<ResultsStream sessionId="test-session" isStreaming={false} />);

    expect(createEventSourceSpy).not.toHaveBeenCalled();
  });

  it('handles phase updates correctly', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = (global as any).EventSource.mock?.instances?.[0] ||
                       (EventSource as any).mock?.instances?.[0] ||
                       new MockEventSource('/api/generate?sessionId=test-session');
    });

    act(() => {
      mockEventSource.simulateMessage({ type: 'phase', phase: 'generating' });
    });

    expect(screen.getByText('Generating creative domain names...')).toBeInTheDocument();

    act(() => {
      mockEventSource.simulateMessage({ type: 'phase', phase: 'checking' });
    });

    expect(screen.getByText('Checking availability...')).toBeInTheDocument();

    act(() => {
      mockEventSource.simulateMessage({ type: 'phase', phase: 'complete' });
    });

    expect(screen.getByText('Search complete!')).toBeInTheDocument();
  });

  it('updates statistics when receiving suggestions', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    act(() => {
      mockEventSource.simulateMessage({ type: 'suggestion', baseName: 'craftmarket' });
    });

    await waitFor(() => {
      expect(screen.getByText('Generated: 1')).toBeInTheDocument();
    });

    act(() => {
      mockEventSource.simulateMessage({ type: 'suggestion', baseName: 'handmadehub' });
    });

    await waitFor(() => {
      expect(screen.getByText('Generated: 2')).toBeInTheDocument();
    });
  });

  it('displays domain results when availability is checked', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    const domainResult = {
      type: 'availability',
      id: '1',
      baseName: 'craftmarket',
      availableTlds: ['com', 'net'],
      unavailableTlds: ['org'],
      recommendedTld: 'com',
      prices: { com: 12.99, net: 11.99 }
    };

    act(() => {
      mockEventSource.simulateMessage(domainResult);
    });

    await waitFor(() => {
      expect(screen.getByText('craftmarket')).toBeInTheDocument();
      expect(screen.getByText('Checked: 1')).toBeInTheDocument();
      expect(screen.getByText('Available: 1')).toBeInTheDocument();
    });
  });

  it('handles error messages correctly', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    act(() => {
      mockEventSource.simulateMessage({
        type: 'error',
        message: 'Failed to generate domains'
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Failed to generate domains')).toBeInTheDocument();
    });
  });

  it('handles connection errors', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    act(() => {
      mockEventSource.simulateError();
    });

    await waitFor(() => {
      expect(screen.getByText('Connection lost. Please try again.')).toBeInTheDocument();
    });
  });

  it('shows empty state when complete with no results', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    act(() => {
      mockEventSource.simulateMessage({ type: 'complete' });
    });

    await waitFor(() => {
      expect(screen.getByText('No available domains found. Try adjusting your search criteria.')).toBeInTheDocument();
    });
  });

  it('closes EventSource when component unmounts', async () => {
    const { unmount } = render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    const closeSpy = jest.spyOn(mockEventSource, 'close');

    unmount();

    expect(closeSpy).toHaveBeenCalled();
  });

  it('does not create EventSource without sessionId', () => {
    const createEventSourceSpy = jest.spyOn(global as any, 'EventSource');

    render(<ResultsStream isStreaming={true} />);

    expect(createEventSourceSpy).not.toHaveBeenCalled();
  });

  it('handles multiple domain results correctly', async () => {
    render(<ResultsStream sessionId="test-session" isStreaming={true} />);

    await waitFor(() => {
      mockEventSource = new MockEventSource('/api/generate?sessionId=test-session');
    });

    const results = [
      {
        type: 'availability',
        id: '1',
        baseName: 'craftmarket',
        availableTlds: ['com'],
        unavailableTlds: ['org'],
      },
      {
        type: 'availability',
        id: '2',
        baseName: 'handmadehub',
        availableTlds: ['net', 'io'],
        unavailableTlds: [],
      },
      {
        type: 'availability',
        id: '3',
        baseName: 'artisanshop',
        availableTlds: [],
        unavailableTlds: ['com', 'net', 'org'],
      }
    ];

    results.forEach(result => {
      act(() => {
        mockEventSource.simulateMessage(result);
      });
    });

    await waitFor(() => {
      expect(screen.getByText('craftmarket')).toBeInTheDocument();
      expect(screen.getByText('handmadehub')).toBeInTheDocument();
      expect(screen.getByText('artisanshop')).toBeInTheDocument();
      expect(screen.getByText('Checked: 3')).toBeInTheDocument();
      expect(screen.getByText('Available: 2')).toBeInTheDocument(); // Only 2 have available TLDs
    });
  });
});