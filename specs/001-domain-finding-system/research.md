# Research: Domain Finding System

**Date**: 2025-09-27
**Feature**: Domain Finding System with User Authentication
**Branch**: `001-domain-finding-system`

## Executive Summary
Research findings for implementing an authenticated domain name generation system with permanent history storage, using Next.js 15, NextAuth.js for authentication, OpenAI for generation, and SQLite for data persistence. **Important update**: Per user requirement, this is a small personal project - no Redis or external databases will be used.

## Key Decisions

### 1. Authentication Strategy
**Decision**: NextAuth.js with email/password credentials provider
**Rationale**:
- Industry-standard solution for Next.js authentication
- Built-in session management and JWT handling
- Supports credentials provider for email/password
- Easy to extend for OAuth later if needed
- Production-ready with security best practices

**Alternatives Considered**:
- Clerk: More expensive for self-hosted preference
- Auth0: Overkill for simple email/password
- Custom JWT: Reinventing the wheel with security risks
- Supabase Auth: Locks into their ecosystem

### 2. Database & ORM
**Decision**: SQLite with Prisma ORM
**Rationale**:
- SQLite perfect for personal project (user: "this is just a small personal project")
- File-based database, no server required
- Prisma provides type-safe database access
- Excellent Next.js integration
- Supports user accounts and history requirements
- Can handle hundreds of concurrent users easily
- Simple backup (just copy the .db file)

**Alternatives Considered**:
- PostgreSQL: Overkill for personal project, requires server
- MongoDB: External dependency, not needed
- MySQL: Unnecessary complexity for personal use
- JSON files: Not suitable for concurrent access

### 3. AI Generation Provider
**Decision**: OpenAI GPT-4-turbo with structured outputs
**Rationale**:
- Best creative text generation for domain names
- JSON mode ensures structured responses
- Function calling for reliable output format
- Streaming support for real-time generation
- Temperature control for creativity balance

**Implementation Details**:
```typescript
// Structured output schema
{
  suggestions: [{
    baseName: string,
    type: "wordplay" | "latin" | "compound" | "creative",
    reasoning: string,
    score: number
  }]
}
```

**Alternatives Considered**:
- Anthropic Claude: No function calling yet
- Gemini: Less creative for wordplay
- Local LLM: Insufficient quality

### 4. Domain Availability Checking
**Decision**: Multi-provider strategy with fallbacks
**Rationale**:
- Primary: Namecheap API for accurate availability
- Secondary: DNS lookups for quick pre-filtering
- Tertiary: WHOIS for detailed verification
- Caching layer to reduce API calls

**Provider Configuration**:
```typescript
providers: {
  namecheap: { priority: 1, timeout: 2000 },
  dns: { priority: 2, timeout: 500 },
  whois: { priority: 3, timeout: 5000 }
}
```

### 5. Real-time Streaming
**Decision**: Server-Sent Events (SSE) with EventSource API
**Rationale**:
- Native browser support
- Perfect for unidirectional server-to-client streaming
- Works seamlessly with Next.js API routes
- Auto-reconnection built-in
- Lower overhead than WebSockets

**Implementation Pattern**:
```typescript
// API Route
export async function POST(req: Request) {
  const stream = new ReadableStream({
    async start(controller) {
      // Stream results as they're found
      controller.enqueue(`data: ${JSON.stringify(result)}\n\n`);
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    }
  });
}
```

### 6. Rate Limiting Architecture (No Redis)
**Decision**: In-memory rate limiting with Map-based storage
**Rationale**:
- User requirement: "dont want to use redis, thats overkill"
- Personal project scale doesn't need distributed rate limiting
- Simple Map-based implementation sufficient for <100 users
- No external dependencies
- Resets on server restart (acceptable for personal use)

**Implementation**:
```typescript
class InMemoryRateLimiter {
  private requests = new Map<string, number[]>();

  isAllowed(userId: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const userReqs = this.requests.get(userId) || [];
    const valid = userReqs.filter(t => now - t < windowMs);

    if (valid.length >= limit) return false;
    valid.push(now);
    this.requests.set(userId, valid);
    return true;
  }
}
```

### 7. Export Implementation
**Decision**: Client-side generation with Blob API
**Rationale**:
- No server load for export generation
- Instant downloads
- Supports CSV, JSON, clipboard (per clarification)
- Works offline once data is loaded

### 8. Password Security
**Decision**: bcrypt with cost factor 12
**Rationale**:
- Industry standard for password hashing
- Resistant to timing attacks
- Appropriate cost factor for 2025 hardware
- Built into NextAuth.js

### 9. Session Management
**Decision**: JWT with secure HTTP-only cookies
**Rationale**:
- Stateless sessions scale better
- HTTP-only prevents XSS attacks
- Secure flag for HTTPS only
- SameSite for CSRF protection
- 30-day expiry with refresh

### 10. Infinite Retry Policy
**Decision**: Exponential backoff with jitter
**Rationale**:
- Prevents API hammering on failures
- Jitter prevents thundering herd
- User can cancel anytime
- Clear progress indication

**Backoff Strategy**:
```typescript
retryDelay = Math.min(
  baseDelay * Math.pow(2, attempt) + Math.random() * 1000,
  maxDelay
)
```

## Technical Specifications

### Database Schema
```prisma
datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

model User {
  id            String    @id @default(cuid())
  email         String    @unique
  passwordHash  String
  name          String?
  rateLimit     String    @default('{}') // JSON stored as string in SQLite
  createdAt     DateTime  @default(now())
  sessions      Session[]
}

model Session {
  id            String    @id @default(cuid())
  userId        String
  user          User      @relation(fields: [userId], references: [id])
  description   String
  targetCount   Int
  selectedTlds  String    // JSON array stored as string in SQLite
  foundDomains  String    // JSON array stored as string in SQLite
  status        String
  createdAt     DateTime  @default(now())
  completedAt   DateTime?
}
```

### API Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/session` - Current session
- `POST /api/generate` - Generate suggestions (SSE)
- `POST /api/check-availability` - Check availability (SSE)
- `GET /api/session/:id` - Get session details
- `GET /api/history` - User's session history
- `POST /api/export` - Export session results

### Environment Variables
```env
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="..."
NEXTAUTH_URL="http://localhost:3000"
OPENAI_API_KEY="..."
NAMECHEAP_API_KEY="..."
NAMECHEAP_API_USER="..."
# NO REDIS NEEDED - Using in-memory rate limiting
```

## Performance Targets

### Response Times
- Login/Register: <500ms
- Domain generation start: <1s
- First result streamed: <2s
- Availability check: <500ms per domain
- Page load: <2s on 3G

### Concurrent Handling
- 100 concurrent users
- 1000 sessions per hour
- 10,000 domain checks per hour
- Database connection pooling: 10 connections

## Security Measures

### Input Validation
- Email: RFC 5322 compliant
- Password: Min 8 chars, complexity requirements
- Description: 10-500 chars, sanitized
- Domain names: RFC 1035 compliant

### Headers
```typescript
headers: {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'X-XSS-Protection': '1; mode=block',
  'Strict-Transport-Security': 'max-age=31536000',
  'Content-Security-Policy': "default-src 'self'"
}
```

## Testing Strategy

### Unit Tests
- Password hashing functions
- Domain validation logic
- Rate limiting calculations
- Export formatting

### Integration Tests
- Full auth flow
- Domain generation pipeline
- Database operations
- API error handling

### E2E Tests
- Complete user journey
- Export functionality
- Session persistence
- Error recovery

## Deployment Considerations

### Infrastructure
- Vercel for Next.js hosting
- Neon or Supabase for PostgreSQL
- No external Redis (using in-memory)
- Environment-based configuration

### Monitoring
- Error tracking with Sentry
- Performance monitoring
- API usage analytics
- User session metrics

## Migration Path

### Phase 1: Core Features
- Authentication system
- Basic domain generation
- Simple availability checking

### Phase 2: Advanced Features
- Rate limiting
- Export functionality
- History persistence

### Phase 3: Optimizations
- Caching layer
- Batch processing
- Performance tuning

## Outstanding Considerations

All major clarifications have been addressed:
- ✅ Infinite retry policy confirmed
- ✅ Permanent storage confirmed
- ✅ Email/password auth confirmed
- ✅ Configurable rate limits confirmed
- ✅ Export formats confirmed (CSV, JSON, clipboard)

Ready to proceed with Phase 1 design artifacts.