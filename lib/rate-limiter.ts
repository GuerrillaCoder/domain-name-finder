// No Redis import needed - using in-memory rate limiting

export interface RateLimitConfig {
  points: number; // Number of points
  duration: number; // Per duration in seconds
  blockDuration?: number; // Block duration in seconds when limit exceeded
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfter?: number; // Seconds until retry allowed
}

// In-memory storage for rate limiting
const rateLimitStore = new Map<string, { points: number; resetAt: number }>();
const blockStore = new Map<string, number>();

export class RateLimiter {
  private prefix: string;

  constructor(prefix: string = 'ratelimit') {
    this.prefix = prefix;
  }

  private getKey(identifier: string, action: string): string {
    return `${this.prefix}:${identifier}:${action}`;
  }

  async consume(
    identifier: string,
    action: string,
    config: RateLimitConfig,
    points: number = 1
  ): Promise<RateLimitResult> {
    const key = this.getKey(identifier, action);
    const blockKey = `${key}:block`;
    const now = Date.now();

    // Check if blocked
    const blockExpiry = blockStore.get(blockKey);
    if (blockExpiry && blockExpiry > now) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(blockExpiry),
        retryAfter: Math.ceil((blockExpiry - now) / 1000),
      };
    }

    // Clean up expired blocks
    if (blockExpiry && blockExpiry <= now) {
      blockStore.delete(blockKey);
    }

    // Get or create rate limit entry
    let entry = rateLimitStore.get(key);

    // Check if entry has expired
    if (entry && entry.resetAt <= now) {
      rateLimitStore.delete(key);
      entry = undefined;
    }

    // Initialize new entry if needed
    if (!entry) {
      entry = {
        points: 0,
        resetAt: now + config.duration * 1000,
      };
    }

    // Check if limit would be exceeded
    if (entry.points + points > config.points) {
      // Set block if configured
      if (config.blockDuration) {
        const blockUntil = now + config.blockDuration * 1000;
        blockStore.set(blockKey, blockUntil);

        return {
          allowed: false,
          remaining: 0,
          resetAt: new Date(blockUntil),
          retryAfter: config.blockDuration,
        };
      }

      return {
        allowed: false,
        remaining: Math.max(0, config.points - entry.points),
        resetAt: new Date(entry.resetAt),
        retryAfter: Math.ceil((entry.resetAt - now) / 1000),
      };
    }

    // Consume points
    entry.points += points;
    rateLimitStore.set(key, entry);

    return {
      allowed: true,
      remaining: Math.max(0, config.points - entry.points),
      resetAt: new Date(entry.resetAt),
    };
  }

  async reset(identifier: string, action: string): Promise<void> {
    const key = this.getKey(identifier, action);
    const blockKey = `${key}:block`;

    rateLimitStore.delete(key);
    blockStore.delete(blockKey);
  }

  async getStatus(
    identifier: string,
    action: string,
    config: RateLimitConfig
  ): Promise<RateLimitResult> {
    const key = this.getKey(identifier, action);
    const blockKey = `${key}:block`;
    const now = Date.now();

    // Check if blocked
    const blockExpiry = blockStore.get(blockKey);
    if (blockExpiry && blockExpiry > now) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(blockExpiry),
        retryAfter: Math.ceil((blockExpiry - now) / 1000),
      };
    }

    // Get current state from in-memory store
    const entry = rateLimitStore.get(key);

    // Check if entry has expired
    if (!entry || entry.resetAt <= now) {
      return {
        allowed: true,
        remaining: config.points,
        resetAt: new Date(now + config.duration * 1000),
      };
    }

    return {
      allowed: entry.points < config.points,
      remaining: Math.max(0, config.points - entry.points),
      resetAt: new Date(entry.resetAt),
      retryAfter: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
}

// User rate limits by role
export const USER_RATE_LIMITS: Record<string, Record<string, RateLimitConfig>> = {
  free: {
    generation: {
      points: 10,
      duration: 60, // 10 generations per minute
      blockDuration: 60,
    },
    availability: {
      points: 50,
      duration: 60, // 50 checks per minute
      blockDuration: 30,
    },
    sessions: {
      points: 5,
      duration: 86400, // 5 sessions per day
    },
    export: {
      points: 10,
      duration: 3600, // 10 exports per hour
    },
  },
  premium: {
    generation: {
      points: 60,
      duration: 60, // 60 generations per minute
      blockDuration: 30,
    },
    availability: {
      points: 300,
      duration: 60, // 300 checks per minute
      blockDuration: 15,
    },
    sessions: {
      points: 50,
      duration: 86400, // 50 sessions per day
    },
    export: {
      points: 100,
      duration: 3600, // 100 exports per hour
    },
  },
  admin: {
    generation: {
      points: Number.MAX_SAFE_INTEGER,
      duration: 60,
    },
    availability: {
      points: Number.MAX_SAFE_INTEGER,
      duration: 60,
    },
    sessions: {
      points: Number.MAX_SAFE_INTEGER,
      duration: 86400,
    },
    export: {
      points: Number.MAX_SAFE_INTEGER,
      duration: 3600,
    },
  },
};

// Get rate limit config for user
export function getUserRateLimit(
  role: string = 'free',
  action: string
): RateLimitConfig {
  const roleLimits = USER_RATE_LIMITS[role] || USER_RATE_LIMITS.free;
  return (
    roleLimits[action] || {
      points: 10,
      duration: 60,
    }
  );
}

// Apply rate limit headers to response
export function applyRateLimitHeaders(
  headers: Headers,
  result: RateLimitResult,
  config: RateLimitConfig
): void {
  headers.set('X-RateLimit-Limit', config.points.toString());
  headers.set('X-RateLimit-Remaining', result.remaining.toString());
  headers.set('X-RateLimit-Reset', result.resetAt.toISOString());

  if (!result.allowed && result.retryAfter) {
    headers.set('Retry-After', result.retryAfter.toString());
  }
}

// Middleware function for rate limiting
export async function rateLimitMiddleware(
  userId: string,
  userRole: string,
  action: string,
  points: number = 1
): Promise<RateLimitResult> {
  const limiter = new RateLimiter();
  const config = getUserRateLimit(userRole, action);

  return limiter.consume(userId, action, config, points);
}

// IP-based rate limiting for non-authenticated endpoints
export class IPRateLimiter {
  private limiter: RateLimiter;

  constructor() {
    this.limiter = new RateLimiter('ip-ratelimit');
  }

  async consume(
    ip: string,
    action: string,
    points: number = 1
  ): Promise<RateLimitResult> {
    const config: RateLimitConfig = {
      points: 30, // More restrictive for non-authenticated
      duration: 60,
      blockDuration: 300, // 5 minute block
    };

    return this.limiter.consume(ip, action, config, points);
  }
}

// In-memory sliding window rate limiting
const slidingWindowStore = new Map<string, number[]>();

export class SlidingWindowRateLimiter {
  private prefix: string;

  constructor(prefix: string = 'sliding-ratelimit') {
    this.prefix = prefix;
  }

  private getKey(identifier: string, action: string): string {
    return `${this.prefix}:${identifier}:${action}`;
  }

  async consume(
    identifier: string,
    action: string,
    config: RateLimitConfig,
    points: number = 1
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - config.duration * 1000;
    const key = this.getKey(identifier, action);

    // Get or create sliding window array
    let timestamps = slidingWindowStore.get(key) || [];

    // Remove old entries outside the window
    timestamps = timestamps.filter(t => t > windowStart);

    // Check if limit would be exceeded
    if (timestamps.length + points > config.points) {
      // Get oldest entry to determine reset time
      const oldestTimestamp = timestamps.length > 0 ? timestamps[0] : now;
      const resetAt = oldestTimestamp + config.duration * 1000;

      return {
        allowed: false,
        remaining: Math.max(0, config.points - timestamps.length),
        resetAt: new Date(resetAt),
        retryAfter: Math.ceil((resetAt - now) / 1000),
      };
    }

    // Add new points
    for (let i = 0; i < points; i++) {
      timestamps.push(now + i); // Add small offset for uniqueness
    }

    // Store updated timestamps
    slidingWindowStore.set(key, timestamps);

    // Clean up old entries periodically
    if (Math.random() < 0.01) { // 1% chance to clean up
      for (const [k, v] of slidingWindowStore.entries()) {
        const filtered = v.filter(t => t > now - config.duration * 1000);
        if (filtered.length === 0) {
          slidingWindowStore.delete(k);
        } else if (filtered.length !== v.length) {
          slidingWindowStore.set(k, filtered);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, config.points - timestamps.length),
      resetAt: new Date(now + config.duration * 1000),
    };
  }
}

// Helper function to check rate limit for a user
export async function checkRateLimit(
  userId: string,
  userRole: string = 'free'
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const rateLimiter = new RateLimiter();

  // Get rate limit config for the user role
  const config = USER_RATE_LIMITS[userRole]?.['api_request'] || USER_RATE_LIMITS['free']['api_request'];

  // Consume one point for the API request
  const result = await rateLimiter.consume(userId, 'api_request', config);

  if (result.allowed) {
    return { allowed: true };
  } else {
    return { allowed: false, retryAfter: result.retryAfter };
  }
}