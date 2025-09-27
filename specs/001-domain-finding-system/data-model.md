# Data Model: Domain Finding System

**Date**: 2025-09-27
**Feature**: Domain Finding System with Authentication
**Branch**: `001-domain-finding-system`

## Entity Definitions

### User
Registered user with authentication credentials and preferences.

```typescript
interface User {
  id: string;                      // Unique user ID (cuid)
  email: string;                   // Unique email for login
  passwordHash: string;            // Bcrypt hashed password
  name?: string;                   // Optional display name
  role: UserRole;                  // User role for rate limiting
  rateLimit: RateLimitConfig;      // Custom rate limits
  emailVerified?: Date;            // Email verification timestamp
  createdAt: Date;                 // Account creation date
  updatedAt: Date;                 // Last modification date
  sessions: DomainSession[];       // User's domain finding sessions
}

enum UserRole {
  FREE = 'free',
  PREMIUM = 'premium',
  ADMIN = 'admin'
}

interface RateLimitConfig {
  generationPerMinute: number;     // Domain generation limit
  availabilityPerMinute: number;   // Availability check limit
  sessionsPerDay: number;          // Daily session limit
}
```

### DomainSession
A complete domain finding session with permanent storage.

```typescript
interface DomainSession {
  id: string;                      // Unique session ID (cuid)
  userId: string;                  // Owner user ID
  user: User;                      // User relation
  description: string;             // Website/business description (10-500 chars)
  targetCount: number;             // Number of domains to find (1-100)
  selectedTlds: string[];          // TLDs to check (e.g., ["com", "net", "io"])
  foundDomains: FoundDomain[];    // Successfully found domains
  suggestions: DomainSuggestion[]; // All generated suggestions
  status: SessionStatus;           // Current session state
  stats: SessionStatistics;        // Generation statistics
  createdAt: Date;                 // Session start time
  completedAt?: Date;              // Session completion time
  expiresAt?: Date;                // Session expiration (if applicable)
}

enum SessionStatus {
  IDLE = 'idle',
  GENERATING = 'generating',
  CHECKING = 'checking',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  ERROR = 'error'
}

interface SessionStatistics {
  totalGenerated: number;          // Total suggestions generated
  totalChecked: number;            // Total availability checks
  totalFound: number;              // Available domains found
  generationAttempts: number;      // Number of generation cycles
  averageResponseTime: number;     // Avg time per check (ms)
  apiCalls: {
    openai: number;
    availability: number;
  };
}
```

### DomainSuggestion
Generated domain name suggestion.

```typescript
interface DomainSuggestion {
  id: string;                      // Unique suggestion ID
  sessionId: string;               // Parent session ID
  baseName: string;                // Domain without TLD (e.g., "technovate")
  generationType: GenerationType;  // How it was generated
  reasoning: string;               // AI's reasoning for suggestion
  score: number;                   // Relevance score (0-100)
  availabilityResults: AvailabilityResult[]; // Check results
  createdAt: Date;                 // Generation timestamp
}

enum GenerationType {
  WORDPLAY = 'wordplay',
  LATIN = 'latin',
  ASSOCIATION = 'association',
  COMPOUND = 'compound',
  CREATIVE = 'creative',
  ABBREVIATION = 'abbreviation'
}
```

### AvailabilityResult
Domain availability check result.

```typescript
interface AvailabilityResult {
  id: string;                      // Unique result ID
  suggestionId: string;            // Parent suggestion ID
  tld: string;                     // TLD checked (without dot)
  fullDomain: string;              // Complete domain (baseName.tld)
  available: boolean;              // Availability status
  checkMethod: CheckMethod;        // How it was verified
  price?: number;                  // Registration price if available
  currency?: string;               // Price currency (USD, EUR, etc.)
  registrar?: string;              // Suggested registrar
  checkedAt: Date;                 // Check timestamp
  responseTime: number;            // Check duration (ms)
  error?: string;                  // Error message if check failed
}

enum CheckMethod {
  DNS = 'dns',
  WHOIS = 'whois',
  REGISTRAR_API = 'registrar_api',
  CACHED = 'cached'
}
```

### FoundDomain
Successfully found available domain.

```typescript
interface FoundDomain {
  id: string;                      // Unique found domain ID
  sessionId: string;               // Parent session ID
  suggestion: DomainSuggestion;    // Original suggestion
  availableTlds: string[];         // All available TLDs
  recommendedTld: string;          // Best TLD based on price/popularity
  selected: boolean;               // User selection for export
  exportedAt?: Date;               // When exported
  foundAt: Date;                   // Discovery timestamp
  notes?: string;                  // User notes
}
```

### TldOption
Available TLD configuration.

```typescript
interface TldOption {
  tld: string;                     // TLD without dot (e.g., "com")
  displayName: string;             // Display name (e.g., ".com")
  category: TldCategory;           // TLD classification
  popularity: number;              // Popularity rank (1 = most popular)
  averagePrice: number;            // Typical registration price
  enabled: boolean;                // Available for checking
}

enum TldCategory {
  GENERIC = 'generic',             // .com, .net, .org
  COUNTRY = 'country',             // .uk, .de, .ca
  NEW_GTLD = 'new_gtld',          // .app, .dev, .ai
  SPECIALTY = 'specialty',         // .edu, .gov
  REGIONAL = 'regional'            // .nyc, .london
}
```

## Validation Rules

### User Validation
```typescript
const userValidation = {
  email: {
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    maxLength: 255,
    unique: true
  },
  password: {
    minLength: 8,
    maxLength: 100,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSpecial: false // Optional
  },
  name: {
    maxLength: 100,
    pattern: /^[a-zA-Z0-9\s\-']+$/
  }
};
```

### Domain Validation
```typescript
const domainValidation = {
  baseName: {
    minLength: 1,
    maxLength: 63,
    pattern: /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/,
    reservedWords: ['www', 'ftp', 'mail', 'smtp'],
    prohibitedPatterns: ['--', 'xn--'] // Double dash, punycode
  },
  description: {
    minLength: 10,
    maxLength: 500,
    required: true
  },
  targetCount: {
    min: 1,
    max: 100,
    default: 10
  },
  tldSelection: {
    minCount: 1,
    maxCount: 50
  }
};
```

## State Transitions

### Session State Machine
```mermaid
stateDiagram-v2
    [*] --> IDLE: Create session
    IDLE --> GENERATING: Start generation
    GENERATING --> CHECKING: Suggestions ready
    CHECKING --> GENERATING: Need more domains
    CHECKING --> COMPLETED: Target reached
    GENERATING --> ERROR: Generation failed
    CHECKING --> ERROR: All checks failed
    GENERATING --> CANCELLED: User cancelled
    CHECKING --> CANCELLED: User cancelled
    COMPLETED --> [*]: Session ends
    ERROR --> [*]: Session ends
    CANCELLED --> [*]: Session ends
```

### Domain Discovery Flow
```
1. User provides description → Create session (IDLE)
2. Generate batch of 5-10 suggestions → GENERATING
3. Check availability for each suggestion × TLDs → CHECKING
4. Mark available combinations as FoundDomain
5. If target not reached → Back to GENERATING
6. If target reached → COMPLETED
7. User can export results anytime
```

## Relationships

### Entity Relationship Diagram
```mermaid
erDiagram
    User ||--o{ DomainSession : creates
    DomainSession ||--o{ DomainSuggestion : contains
    DomainSession ||--o{ FoundDomain : discovers
    DomainSuggestion ||--o{ AvailabilityResult : checks
    FoundDomain }o--|| DomainSuggestion : references
    User {
        string id PK
        string email UK
        string passwordHash
        string name
        json rateLimit
    }
    DomainSession {
        string id PK
        string userId FK
        string description
        int targetCount
        string[] selectedTlds
        string status
    }
    DomainSuggestion {
        string id PK
        string sessionId FK
        string baseName
        string generationType
        int score
    }
    AvailabilityResult {
        string id PK
        string suggestionId FK
        string tld
        boolean available
        float price
    }
    FoundDomain {
        string id PK
        string sessionId FK
        string suggestionId FK
        string[] availableTlds
        boolean selected
    }
```

## Indexes

### Database Indexes (SQLite)
```sql
-- User indexes
CREATE UNIQUE INDEX idx_user_email ON User(email);
CREATE INDEX idx_user_created ON User(createdAt);

-- Session indexes
CREATE INDEX idx_session_user ON DomainSession(userId);
CREATE INDEX idx_session_status ON DomainSession(status);
CREATE INDEX idx_session_created ON DomainSession(createdAt);

-- Suggestion indexes
CREATE INDEX idx_suggestion_session ON DomainSuggestion(sessionId);
CREATE INDEX idx_suggestion_name ON DomainSuggestion(baseName);

-- Availability indexes
CREATE INDEX idx_availability_suggestion ON AvailabilityResult(suggestionId);
CREATE INDEX idx_availability_domain ON AvailabilityResult(fullDomain);

-- Found domain indexes
CREATE INDEX idx_found_session ON FoundDomain(sessionId);
CREATE INDEX idx_found_selected ON FoundDomain(selected);
```

### SQLite-Specific Considerations
- **Concurrent Writes**: SQLite handles one write at a time. For personal use, this is rarely an issue.
- **JSON Storage**: Complex objects stored as JSON strings, parsed at application level
- **File-Based**: Database is a single file (prisma/dev.db), making backups simple
- **WAL Mode**: Enable Write-Ahead Logging for better concurrency with multiple readers

## Default Data

### Standard TLD Set
```typescript
const defaultTlds: TldOption[] = [
  { tld: 'com', displayName: '.com', category: 'generic', popularity: 1, averagePrice: 12, enabled: true },
  { tld: 'net', displayName: '.net', category: 'generic', popularity: 2, averagePrice: 12, enabled: true },
  { tld: 'org', displayName: '.org', category: 'generic', popularity: 3, averagePrice: 12, enabled: true },
  { tld: 'io', displayName: '.io', category: 'country', popularity: 4, averagePrice: 35, enabled: true },
  { tld: 'co', displayName: '.co', category: 'country', popularity: 5, averagePrice: 30, enabled: true },
  { tld: 'ai', displayName: '.ai', category: 'country', popularity: 6, averagePrice: 90, enabled: true },
  { tld: 'app', displayName: '.app', category: 'new_gtld', popularity: 7, averagePrice: 20, enabled: true },
  { tld: 'dev', displayName: '.dev', category: 'new_gtld', popularity: 8, averagePrice: 15, enabled: true },
  { tld: 'tech', displayName: '.tech', category: 'new_gtld', popularity: 9, averagePrice: 50, enabled: true },
  { tld: 'xyz', displayName: '.xyz', category: 'new_gtld', popularity: 10, averagePrice: 12, enabled: true }
];
```

### Default Rate Limits
```typescript
const defaultRateLimits: Record<UserRole, RateLimitConfig> = {
  [UserRole.FREE]: {
    generationPerMinute: 10,
    availabilityPerMinute: 50,
    sessionsPerDay: 5
  },
  [UserRole.PREMIUM]: {
    generationPerMinute: 60,
    availabilityPerMinute: 300,
    sessionsPerDay: 50
  },
  [UserRole.ADMIN]: {
    generationPerMinute: Infinity,
    availabilityPerMinute: Infinity,
    sessionsPerDay: Infinity
  }
};
```

## Caching Strategy

### Cache Keys
```typescript
// User session cache
`user:${userId}:session` // Current auth session

// Domain availability cache (5 min TTL)
`domain:${baseName}.${tld}:available`

// Rate limit cache (rolling window)
`ratelimit:${userId}:${action}:${timestamp}`

// Session results cache (1 hour TTL)
`session:${sessionId}:results`
```

## Data Retention

### Retention Policies
- User accounts: Permanent until deletion requested
- Domain sessions: Permanent (per clarification)
- Availability results: 30 days then archived
- Failed attempts: 7 days for debugging
- Rate limit logs: 24 hours rolling window

## Privacy Considerations

### Personal Data
- Email addresses: Encrypted at rest
- Passwords: Never stored, only bcrypt hashes
- Session data: Associated with user account
- Domain searches: Private to user account
- No tracking of individual domain checks

### GDPR Compliance
- Right to access: Export all user data
- Right to deletion: Full account deletion
- Data portability: JSON export of all sessions
- Consent: Explicit during registration
- Data minimization: Only essential data stored