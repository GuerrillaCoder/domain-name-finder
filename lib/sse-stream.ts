// Server-Sent Events (SSE) streaming utilities

export interface SSEMessage {
  id?: string;
  event?: string;
  data: unknown;
  retry?: number;
}

export class SSEStream {
  private encoder: TextEncoder;
  private controller: ReadableStreamDefaultController | null = null;
  private messageCount: number = 0;
  private closed: boolean = false;

  constructor() {
    this.encoder = new TextEncoder();
  }

  // Create a new SSE stream
  createStream(): ReadableStream {
    return new ReadableStream({
      start: (controller) => {
        this.controller = controller;
        this.closed = false;

        // Send initial connection message
        this.sendMessage({
          event: 'connected',
          data: { timestamp: new Date().toISOString() },
        });
      },
      cancel: () => {
        this.close();
      },
    });
  }

  // Send an SSE message
  sendMessage(message: SSEMessage): void {
    if (this.closed || !this.controller) {
      return;
    }

    try {
      const formattedMessage = this.formatSSEMessage(message);
      this.controller.enqueue(this.encoder.encode(formattedMessage));
      this.messageCount++;
    } catch (error) {
      console.error('Error sending SSE message:', error);
    }
  }

  // Send data without event type
  send(data: unknown): void {
    this.sendMessage({ data });
  }

  // Send error message
  sendError(error: string | Error): void {
    const errorMessage = error instanceof Error ? error.message : error;
    this.sendMessage({
      event: 'error',
      data: { error: errorMessage },
    });
  }

  // Send progress update
  sendProgress(current: number, total: number, message?: string): void {
    this.sendMessage({
      event: 'progress',
      data: {
        current,
        total,
        percentage: Math.round((current / total) * 100),
        message,
      },
    });
  }

  // Close the stream
  close(): void {
    if (this.closed) {
      return;
    }

    this.sendMessage({
      event: 'complete',
      data: {
        messageCount: this.messageCount,
        timestamp: new Date().toISOString(),
      },
    });

    if (this.controller) {
      this.controller.close();
    }

    this.closed = true;
  }

  // Format message for SSE protocol
  private formatSSEMessage(message: SSEMessage): string {
    const lines: string[] = [];

    if (message.id) {
      lines.push(`id: ${message.id}`);
    }

    if (message.event) {
      lines.push(`event: ${message.event}`);
    }

    if (message.retry) {
      lines.push(`retry: ${message.retry}`);
    }

    // Format data as JSON
    const dataString =
      typeof message.data === 'string'
        ? message.data
        : JSON.stringify(message.data);

    // Split data by newlines for proper SSE formatting
    const dataLines = dataString.split('\n');
    for (const line of dataLines) {
      lines.push(`data: ${line}`);
    }

    // Double newline marks end of message
    return lines.join('\n') + '\n\n';
  }

  // Check if stream is closed
  isClosed(): boolean {
    return this.closed;
  }

  // Get message count
  getMessageCount(): number {
    return this.messageCount;
  }
}

// Helper function to create SSE response
export function createSSEResponse(stream: ReadableStream): Response {
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no', // Disable Nginx buffering
    },
  });
}

// Stream processor for domain generation
export class DomainGenerationStream extends SSEStream {
  async streamGeneration(
    sessionId: string,
    suggestions: AsyncGenerator<unknown>
  ): Promise<void> {
    try {
      let count = 0;

      for await (const suggestion of suggestions) {
        count++;

        this.sendMessage({
          event: 'suggestion',
          data: {
            sessionId,
            ...(suggestion as Record<string, unknown>),
            index: count,
          },
        });

        // Send progress update every 5 suggestions
        if (count % 5 === 0) {
          this.sendProgress(count, -1, `Generated ${count} suggestions`);
        }
      }

      this.sendMessage({
        event: 'batch_complete',
        data: {
          sessionId,
          count,
        },
      });
    } catch (error) {
      this.sendError(error as Error);
    } finally {
      this.close();
    }
  }
}

// Stream processor for availability checking
export class AvailabilityCheckStream extends SSEStream {
  private foundCount: number = 0;
  private targetCount: number;

  constructor(targetCount: number) {
    super();
    this.targetCount = targetCount;
  }

  async streamAvailabilityChecks(
    sessionId: string,
    checks: AsyncGenerator<unknown>
  ): Promise<void> {
    try {
      let totalChecked = 0;

      for await (const check of checks) {
        totalChecked++;

        // Send availability result
        this.sendMessage({
          event: 'availability',
          data: {
            sessionId,
            ...(check as Record<string, unknown>),
            totalChecked,
          },
        });

        // Track found domains
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const checkData = check as any;
        if (checkData.result?.available) {
          this.foundCount++;

          this.sendMessage({
            event: 'domain_found',
            data: {
              sessionId,
              baseName: checkData.baseName,
              tld: checkData.tld,
              price: checkData.result.price,
              foundCount: this.foundCount,
              targetCount: this.targetCount,
            },
          });

          // Check if target reached
          if (this.foundCount >= this.targetCount) {
            this.sendMessage({
              event: 'target_reached',
              data: {
                sessionId,
                count: this.foundCount,
                totalChecked,
              },
            });
            break;
          }
        }

        // Send progress updates
        if (totalChecked % 10 === 0) {
          this.sendProgress(
            this.foundCount,
            this.targetCount,
            `Found ${this.foundCount}/${this.targetCount} domains`
          );
        }
      }

      this.sendMessage({
        event: 'check_complete',
        data: {
          sessionId,
          totalChecked,
          foundCount: this.foundCount,
          targetReached: this.foundCount >= this.targetCount,
        },
      });
    } catch (error) {
      this.sendError(error as Error);
    } finally {
      this.close();
    }
  }
}

// Chunked response for large data sets
export class ChunkedDataStream extends SSEStream {
  async streamData<T>(
    data: T[],
    chunkSize: number = 10,
    delayMs: number = 100
  ): Promise<void> {
    try {
      const chunks = [];
      for (let i = 0; i < data.length; i += chunkSize) {
        chunks.push(data.slice(i, i + chunkSize));
      }

      for (let i = 0; i < chunks.length; i++) {
        this.sendMessage({
          event: 'chunk',
          data: {
            chunk: chunks[i],
            chunkIndex: i,
            totalChunks: chunks.length,
            isLast: i === chunks.length - 1,
          },
        });

        // Progress update
        this.sendProgress(i + 1, chunks.length, `Processing chunk ${i + 1}`);

        // Add delay between chunks
        if (i < chunks.length - 1) {
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
      }
    } catch (error) {
      this.sendError(error as Error);
    } finally {
      this.close();
    }
  }
}

// Retry mechanism for SSE connections
export class RetryableSSEStream extends SSEStream {
  private retryAttempts: number = 0;
  private maxRetries: number;
  private retryDelay: number;

  constructor(maxRetries: number = 3, retryDelay: number = 1000) {
    super();
    this.maxRetries = maxRetries;
    this.retryDelay = retryDelay;
  }

  async executeWithRetry<T>(
    operation: () => Promise<T>,
    onRetry?: (attempt: number, error: Error) => void
  ): Promise<T | null> {
    while (this.retryAttempts <= this.maxRetries) {
      try {
        return await operation();
      } catch (error) {
        this.retryAttempts++;

        if (this.retryAttempts > this.maxRetries) {
          this.sendError(error as Error);
          return null;
        }

        // Call retry callback if provided
        if (onRetry) {
          onRetry(this.retryAttempts, error as Error);
        }

        // Send retry notification
        this.sendMessage({
          event: 'retry',
          data: {
            attempt: this.retryAttempts,
            maxRetries: this.maxRetries,
            error: (error as Error).message,
            nextRetryIn: this.retryDelay,
          },
        });

        // Exponential backoff
        const delay = this.retryDelay * Math.pow(2, this.retryAttempts - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    return null;
  }
}

// Performance monitoring for SSE streams
export class MonitoredSSEStream extends SSEStream {
  private startTime: number;
  private metrics: {
    messagesSent: number;
    bytesTransferred: number;
    errors: number;
  };

  constructor() {
    super();
    this.startTime = Date.now();
    this.metrics = {
      messagesSent: 0,
      bytesTransferred: 0,
      errors: 0,
    };
  }

  sendMessage(message: SSEMessage): void {
    try {
      super.sendMessage(message);
      this.metrics.messagesSent++;

      // Estimate bytes (rough calculation)
      const messageSize = JSON.stringify(message).length;
      this.metrics.bytesTransferred += messageSize;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  getMetrics() {
    const duration = Date.now() - this.startTime;

    return {
      ...this.metrics,
      duration,
      messagesPerSecond: (this.metrics.messagesSent / duration) * 1000,
      averageMessageSize:
        this.metrics.bytesTransferred / Math.max(1, this.metrics.messagesSent),
    };
  }

  close(): void {
    // Send final metrics before closing
    this.sendMessage({
      event: 'metrics',
      data: this.getMetrics(),
    });

    super.close();
  }
}