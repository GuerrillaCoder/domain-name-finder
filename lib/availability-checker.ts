import dns from 'dns/promises';

export type CheckMethod = 'dns' | 'whois' | 'registrar_api' | 'cached';

export interface AvailabilityResult {
  available: boolean;
  checkMethod: CheckMethod;
  price?: number;
  currency?: string;
  registrar?: string;
  error?: string;
  responseTime: number;
}

export interface DomainCheckOptions {
  useCache?: boolean;
  cacheTimeout?: number;
  preferredMethod?: CheckMethod;
  timeout?: number;
}

const DEFAULT_OPTIONS: DomainCheckOptions = {
  useCache: true,
  cacheTimeout: 300, // 5 minutes
  timeout: 5000, // 5 seconds
};

// In-memory cache for availability results
const availabilityCache = new Map<string, { result: any; expiry: number }>();

// Cache key generator
function getCacheKey(baseName: string, tld: string): string {
  return `domain:${baseName}.${tld}:available`;
}

// DNS-based availability check (faster but less accurate)
async function checkViaDNS(
  baseName: string,
  tld: string,
  timeout: number = 5000
): Promise<AvailabilityResult> {
  const startTime = Date.now();
  const fullDomain = `${baseName}.${tld}`;

  try {
    // Set timeout for DNS resolution
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('DNS timeout')), timeout)
    );

    const dnsPromise = Promise.all([
      dns.resolve4(fullDomain).catch(() => []),
      dns.resolve6(fullDomain).catch(() => []),
      dns.resolveMx(fullDomain).catch(() => []),
      dns.resolveNs(fullDomain).catch(() => []),
    ]);

    const [ipv4, ipv6, mx, ns] = await Promise.race([
      dnsPromise,
      timeoutPromise,
    ]) as [string[], string[], unknown[], string[]];

    // If any DNS records exist, domain is taken
    const hasRecords =
      ipv4.length > 0 || ipv6.length > 0 || mx.length > 0 || ns.length > 0;

    return {
      available: !hasRecords,
      checkMethod: 'dns',
      responseTime: Date.now() - startTime,
    };
  } catch (error) {
    // DNS errors might indicate domain is available
    const err = error as NodeJS.ErrnoException;
    if (err.code === 'ENOTFOUND' || err.code === 'ENODATA') {
      return {
        available: true,
        checkMethod: 'dns',
        responseTime: Date.now() - startTime,
      };
    }

    // Other errors (timeout, network issues)
    return {
      available: false,
      checkMethod: 'dns',
      error: (error as Error).message,
      responseTime: Date.now() - startTime,
    };
  }
}

// Namecheap API check (accurate with pricing)
async function checkViaNamecheap(
  baseName: string,
  tld: string
): Promise<AvailabilityResult> {
  const startTime = Date.now();

  if (!process.env.NAMECHEAP_API_KEY || !process.env.NAMECHEAP_API_USER) {
    throw new Error('Namecheap API credentials not configured');
  }

  try {
    const apiUrl = 'https://api.namecheap.com/xml.response';
    const params = new URLSearchParams({
      ApiUser: process.env.NAMECHEAP_API_USER,
      ApiKey: process.env.NAMECHEAP_API_KEY,
      UserName: process.env.NAMECHEAP_API_USER,
      Command: 'namecheap.domains.check',
      ClientIp: '127.0.0.1',
      DomainList: `${baseName}.${tld}`,
    });

    const response = await fetch(`${apiUrl}?${params}`, {
      method: 'GET',
      signal: AbortSignal.timeout(10000),
    });

    const xmlText = await response.text();

    // Parse XML response (simplified - in production use proper XML parser)
    const isAvailable = xmlText.includes('Available="true"');
    const priceMatch = xmlText.match(/Premium="false"[^>]*>([0-9.]+)</);
    const price = priceMatch ? parseFloat(priceMatch[1]) : undefined;

    return {
      available: isAvailable,
      checkMethod: 'registrar_api',
      price: price,
      currency: price ? 'USD' : undefined,
      registrar: 'Namecheap',
      responseTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      available: false,
      checkMethod: 'registrar_api',
      error: (error as Error).message,
      responseTime: Date.now() - startTime,
    };
  }
}

// Mock registrar API for development/testing
async function mockRegistrarCheck(
  baseName: string,
  tld: string
): Promise<AvailabilityResult> {
  const startTime = Date.now();

  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 300));

  // Mock availability logic
  const commonDomains = ['google', 'facebook', 'amazon', 'apple', 'microsoft'];
  const isCommon = commonDomains.includes(baseName);

  // Simulate different availability based on TLD and name
  const hash = baseName.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
  const available = !isCommon && (hash % 3) !== 0;

  // Mock pricing based on TLD
  const tldPricing: Record<string, number> = {
    com: 12.99,
    net: 11.99,
    org: 12.99,
    io: 35.00,
    co: 30.00,
    ai: 89.99,
    app: 20.00,
    dev: 15.00,
    tech: 49.99,
    xyz: 11.99,
  };

  return {
    available,
    checkMethod: 'registrar_api',
    price: available ? (tldPricing[tld] || 20.00) : undefined,
    currency: available ? 'USD' : undefined,
    registrar: 'MockRegistrar',
    responseTime: Date.now() - startTime,
  };
}

// Main availability check function
export async function checkDomainAvailability(
  baseName: string,
  tld: string,
  options: DomainCheckOptions = {}
): Promise<AvailabilityResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const fullDomain = `${baseName}.${tld}`;

  // Validate domain name
  if (!isValidDomainName(baseName)) {
    return {
      available: false,
      checkMethod: 'cached',
      error: 'Invalid domain name format',
      responseTime: 0,
    };
  }

  // Check cache first
  if (opts.useCache) {
    const cacheKey = getCacheKey(baseName, tld);
    const cached = availabilityCache.get(cacheKey);

    if (cached && cached.expiry > Date.now()) {
      return {
        ...cached.result,
        checkMethod: 'cached' as CheckMethod,
        responseTime: 0,
      };
    }

    // Clean up expired entry
    if (cached && cached.expiry <= Date.now()) {
      availabilityCache.delete(cacheKey);
    }
  }

  let result: AvailabilityResult;

  // Determine check method
  if (process.env.NODE_ENV === 'development' || !process.env.NAMECHEAP_API_KEY) {
    // Use mock in development
    result = await mockRegistrarCheck(baseName, tld);
  } else if (opts.preferredMethod === 'dns') {
    // DNS check only
    result = await checkViaDNS(baseName, tld, opts.timeout);
  } else {
    // Try registrar API first, fall back to DNS
    try {
      result = await checkViaNamecheap(baseName, tld);
    } catch (error) {
      console.error('Registrar API failed, falling back to DNS:', error);
      result = await checkViaDNS(baseName, tld, opts.timeout);
    }
  }

  // Cache the result
  if (opts.useCache && !result.error) {
    const cacheKey = getCacheKey(baseName, tld);
    const cacheData = {
      available: result.available,
      price: result.price,
      currency: result.currency,
      registrar: result.registrar,
    };

    availabilityCache.set(cacheKey, {
      result: cacheData,
      expiry: Date.now() + (opts.cacheTimeout! * 1000),
    });

    // Clean up old cache entries periodically (1% chance)
    if (Math.random() < 0.01) {
      const now = Date.now();
      for (const [key, value] of availabilityCache.entries()) {
        if (value.expiry <= now) {
          availabilityCache.delete(key);
        }
      }
    }
  }

  return result;
}

// Batch availability check
export async function checkMultipleDomains(
  domains: Array<{ baseName: string; tld: string }>,
  options: DomainCheckOptions = {}
): Promise<Map<string, AvailabilityResult>> {
  const results = new Map<string, AvailabilityResult>();

  // Process in batches to avoid overwhelming the API
  const batchSize = 5;
  for (let i = 0; i < domains.length; i += batchSize) {
    const batch = domains.slice(i, i + batchSize);

    const batchResults = await Promise.all(
      batch.map(async ({ baseName, tld }) => {
        const result = await checkDomainAvailability(baseName, tld, options);
        return { key: `${baseName}.${tld}`, result };
      })
    );

    batchResults.forEach(({ key, result }) => {
      results.set(key, result);
    });

    // Add delay between batches
    if (i + batchSize < domains.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return results;
}

// Streaming availability checker for SSE
export async function* checkAvailabilityStream(
  domains: Array<{ baseName: string; tlds: string[] }>,
  options: DomainCheckOptions = {}
): AsyncGenerator<{
  baseName: string;
  tld: string;
  result: AvailabilityResult;
}> {
  for (const { baseName, tlds } of domains) {
    for (const tld of tlds) {
      const result = await checkDomainAvailability(baseName, tld, options);

      yield {
        baseName,
        tld,
        result,
      };

      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}

// Validate domain name format
function isValidDomainName(name: string): boolean {
  // Domain name rules:
  // - 1-63 characters
  // - Alphanumeric and hyphens only
  // - Cannot start or end with hyphen
  // - Cannot have consecutive hyphens
  const domainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
  return domainRegex.test(name) && !name.includes('--');
}

// Get estimated price for TLD
export function getEstimatedPrice(tld: string): number | undefined {
  const estimatedPrices: Record<string, number> = {
    com: 12.99,
    net: 11.99,
    org: 12.99,
    io: 35.00,
    co: 30.00,
    ai: 89.99,
    app: 20.00,
    dev: 15.00,
    tech: 49.99,
    xyz: 11.99,
    store: 29.99,
    online: 39.99,
    site: 29.99,
    website: 19.99,
    blog: 29.99,
    shop: 34.99,
    club: 14.99,
    info: 19.99,
    biz: 16.99,
    me: 19.99,
  };

  return estimatedPrices[tld.toLowerCase()];
}

// Get recommended TLD based on availability and price
export function recommendTld(
  availabilityResults: Array<{
    tld: string;
    available: boolean;
    price?: number;
  }>
): string | undefined {
  const available = availabilityResults.filter(r => r.available);

  if (available.length === 0) {
    return undefined;
  }

  // Sort by price (if available) and TLD popularity
  const tldPopularity = ['com', 'net', 'org', 'io', 'co', 'app', 'dev'];

  return available
    .sort((a, b) => {
      // First sort by price if both have prices
      if (a.price && b.price) {
        return a.price - b.price;
      }

      // Then by popularity
      const aIndex = tldPopularity.indexOf(a.tld);
      const bIndex = tldPopularity.indexOf(b.tld);

      if (aIndex !== -1 && bIndex !== -1) {
        return aIndex - bIndex;
      }

      return aIndex !== -1 ? -1 : bIndex !== -1 ? 1 : 0;
    })[0]?.tld;
}