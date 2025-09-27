# Tasks: Domain Finding System

**Input**: Design documents from `/specs/001-domain-finding-system/`
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/
**Updated**: 2025-09-27 - Removed Redis dependency, using in-memory rate limiting for personal project

## Execution Flow (main)
```
1. Load plan.md from feature directory
   → Extract: TypeScript/Node.js, Next.js 15.5, NextAuth.js, SQLite/Prisma, In-memory rate limiting
2. Load optional design documents:
   → data-model.md: User, DomainSession, DomainSuggestion, AvailabilityResult, FoundDomain
   → contracts/: 6 API specifications for auth, domain, and export endpoints
   → research.md: Technology decisions and implementation patterns
3. Generate tasks by category:
   → Setup: project init, dependencies, database, environment
   → Tests: contract tests for all 6 API specs, integration tests
   → Core: Prisma models, auth system, services, API routes
   → Integration: Database, In-memory rate limiting, OpenAI, domain checking
   → Polish: unit tests, performance optimization, documentation
4. Apply task rules:
   → Different files = mark [P] for parallel
   → Same file = sequential (no [P])
   → Tests before implementation (TDD)
5. Number tasks sequentially (T001, T002...)
6. Generate dependency graph
7. Create parallel execution examples
8. Validate task completeness:
   → All contracts have tests? ✓
   → All entities have models? ✓
   → All endpoints implemented? ✓
9. Return: SUCCESS (tasks ready for execution)
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Web app**: Next.js App Router structure
- API routes: `app/api/*/route.ts`
- Components: `app/components/`
- Database: `prisma/` directory
- Tests: `__tests__/` directory

## Phase 3.1: Setup & Infrastructure

- [x] T001 Initialize Next.js project dependencies and TypeScript configuration in package.json
- [x] T002 [P] Create environment configuration file .env.local with database, auth, and API keys
- [x] T003 [P] Install and configure ESLint with Next.js rules in eslint.config.mjs
- [x] T004 [P] Install and configure Prettier for code formatting in .prettierrc
- [x] T005 Initialize SQLite database with Prisma ORM in prisma/schema.prisma
- [x] T006 Configure Prisma datasource for SQLite in prisma/schema.prisma
- [x] T007 [P] Create in-memory rate limiter class in lib/rate-limiter.ts (no Redis)
- [x] T008 [P] Configure Jest for unit testing in jest.config.js
- [x] T009 [P] Configure Playwright for E2E testing in playwright.config.ts
- [x] T010 [P] Install shadcn/ui and configure with New York style in components.json

## Phase 3.2: Database Schema & Migrations

- [x] T011 Create Prisma schema for User entity with auth fields in prisma/schema.prisma
- [x] T012 Create Prisma schema for DomainSession entity in prisma/schema.prisma
- [x] T013 Create Prisma schema for DomainSuggestion entity in prisma/schema.prisma
- [x] T014 Create Prisma schema for AvailabilityResult entity in prisma/schema.prisma
- [x] T015 Create Prisma schema for FoundDomain entity in prisma/schema.prisma
- [x] T016 Run Prisma migration to create database tables: npx prisma migrate dev
- [x] T017 [P] Create database seed script for default TLDs in prisma/seed.ts
- [x] T018 [P] Create Prisma client singleton in lib/db.ts

## Phase 3.3: Authentication System (Tests First - TDD) ⚠️

### Contract Tests
- [x] T019 [P] Write contract tests for POST /api/auth/register in __tests__/api/auth/register.test.ts
- [x] T020 [P] Write contract tests for POST /api/auth/login in __tests__/api/auth/login.test.ts
- [x] T021 [P] Write contract tests for POST /api/auth/logout in __tests__/api/auth/logout.test.ts
- [x] T022 [P] Write contract tests for GET /api/auth/session in __tests__/api/auth/session.test.ts

### Implementation
- [x] T023 Configure NextAuth.js with credentials provider in lib/auth.ts
- [x] T024 Implement NextAuth.js route handler in app/api/auth/[...nextauth]/route.ts
- [x] T025 Implement user registration endpoint in app/api/auth/register/route.ts
- [x] T026 Create password hashing utility with bcrypt in lib/password.ts
- [x] T027 [P] Create auth middleware for protected routes in middleware.ts
- [x] T028 [P] Create useAuth hook for client-side auth in hooks/useAuth.ts

## Phase 3.4: Authentication UI Components

- [x] T029 [P] Create login form component in app/components/auth/login-form.tsx
- [x] T030 [P] Create registration form component in app/components/auth/register-form.tsx
- [x] T031 [P] Create login page in app/(auth)/login/page.tsx
- [x] T032 [P] Create registration page in app/(auth)/register/page.tsx
- [x] T033 [P] Create auth layout wrapper in app/(auth)/layout.tsx
- [x] T034 [P] Write component tests for login form in __tests__/components/auth/login-form.test.tsx
- [x] T035 [P] Write component tests for registration form in __tests__/components/auth/register-form.test.tsx

## Phase 3.5: Domain Generation System (Tests First - TDD) ⚠️

### Contract Tests
- [x] T036 [P] Write contract tests for POST /api/session in __tests__/api/session.test.ts
- [x] T037 [P] Write contract tests for POST /api/generate (SSE) in __tests__/api/generate.test.ts
- [x] T038 [P] Write contract tests for POST /api/check-availability (SSE) in __tests__/api/check-availability.test.ts
- [x] T039 [P] Write contract tests for GET /api/session/{id} in __tests__/api/session-get.test.ts
- [x] T040 [P] Write contract tests for GET /api/history in __tests__/api/history.test.ts

### Core Services
- [x] T041 Create OpenAI integration service in lib/domain-generator.ts
- [x] T042 Create domain availability checker service in lib/availability-checker.ts
- [x] T043 Create domain validation utilities in lib/domain-validator.ts
- [x] T044 [P] Implement in-memory rate limiting with Map-based storage in lib/rate-limiter.ts
- [x] T045 [P] Create SSE streaming utilities in lib/sse-stream.ts

### API Implementation
- [x] T046 Implement POST /api/session endpoint in app/api/session/route.ts
- [x] T047 Implement POST /api/generate SSE endpoint in app/api/generate/route.ts
- [x] T048 Implement POST /api/check-availability SSE endpoint in app/api/check-availability/route.ts
- [X] T049 Implement GET /api/session/[id] endpoint in app/api/session/[id]/route.ts
- [X] T050 Implement GET /api/history endpoint in app/api/history/route.ts

## Phase 3.6: Domain Search UI Components

- [x] T051 [P] Create domain search form component in app/components/domain/search-form.tsx
- [x] T052 [P] Create TLD selector component in app/components/domain/tld-selector.tsx
- [x] T053 [P] Create results streaming component in app/components/domain/results-stream.tsx
- [x] T054 [P] Create domain result card component in app/components/domain/domain-card.tsx
- [x] T055 [P] Create progress indicator component in app/components/domain/progress-bar.tsx
- [x] T056 [P] Write component tests for search form in __tests__/components/domain/search-form.test.tsx
- [x] T057 [P] Write component tests for results display in __tests__/components/domain/results-stream.test.tsx

## Phase 3.7: Export System (Tests First - TDD) ⚠️

### Contract Tests
- [ ] T058 [P] Write contract tests for POST /api/export in __tests__/api/export.test.ts
- [ ] T059 [P] Write contract tests for POST /api/export/bulk in __tests__/api/export-bulk.test.ts

### Implementation
- [ ] T060 Create CSV export formatter in lib/export/csv-formatter.ts
- [ ] T061 Create JSON export formatter in lib/export/json-formatter.ts
- [ ] T062 Create clipboard export formatter in lib/export/clipboard-formatter.ts
- [X] T063 Implement POST /api/export endpoint in app/api/export/route.ts
- [ ] T064 Implement POST /api/export/bulk endpoint in app/api/export/bulk/route.ts
- [ ] T065 [P] Create export controls component in app/components/domain/export-controls.tsx
- [ ] T066 [P] Write tests for export functionality in __tests__/lib/export/

## Phase 3.8: Dashboard & History

- [ ] T067 Create dashboard page layout in app/dashboard/page.tsx
- [ ] T068 Create session history page in app/dashboard/history/page.tsx
- [ ] T069 [P] Create session list component in app/components/dashboard/session-list.tsx
- [ ] T070 [P] Create session details component in app/components/dashboard/session-details.tsx
- [ ] T071 [P] Create dashboard statistics component in app/components/dashboard/stats.tsx
- [ ] T072 [P] Implement protected route wrapper for dashboard in app/dashboard/layout.tsx

## Phase 3.9: Integration & Polish

### Integration Tests
- [ ] T073 [P] Write E2E test for complete user registration flow in __tests__/e2e/auth.spec.ts
- [ ] T074 [P] Write E2E test for domain search flow in __tests__/e2e/domain-search.spec.ts
- [ ] T075 [P] Write E2E test for export functionality in __tests__/e2e/export.spec.ts
- [ ] T076 [P] Write integration test for rate limiting in __tests__/integration/rate-limit.test.ts
- [ ] T077 [P] Write integration test for infinite retry policy in __tests__/integration/retry.test.ts

### Performance & Optimization
- [ ] T078 [P] Configure SQLite WAL mode for better concurrency in lib/db.ts
- [ ] T079 [P] Add caching layer for domain availability checks in lib/cache.ts
- [ ] T080 [P] Optimize SSE streaming for large result sets in lib/sse-stream.ts
- [ ] T081 [P] Implement error boundary components in app/components/error-boundary.tsx
- [ ] T082 [P] Add loading skeletons for async components in app/components/ui/skeleton.tsx

### Security & Validation
- [ ] T083 [P] Add CSRF protection to all forms
- [ ] T084 [P] Implement input sanitization for domain names in lib/sanitizer.ts
- [ ] T085 [P] Add security headers middleware in middleware.ts
- [ ] T086 [P] Implement session timeout handling in lib/auth.ts

### Documentation
- [ ] T087 [P] Create API documentation in docs/api.md
- [ ] T088 [P] Update README.md with setup instructions
- [ ] T089 [P] Create deployment guide in docs/deployment.md
- [ ] T090 [P] Generate TypeScript type definitions for API responses

## Phase 4: Validation & Deployment Prep

- [ ] T091 Run full test suite: npm test && npm run test:e2e
- [ ] T092 Run security audit: npm audit
- [ ] T093 Run lighthouse performance audit
- [ ] T094 Validate WCAG 2.1 AA compliance
- [ ] T095 Create production build: npm run build
- [ ] T096 Create Docker configuration in Dockerfile
- [ ] T097 Create docker-compose.yml for local development
- [ ] T098 Set up CI/CD pipeline configuration
- [ ] T099 Create production environment variables template
- [ ] T100 Final manual testing of all user flows

## Parallel Execution Examples

### Group 1: Initial Setup (can run together)
```bash
# Run these tasks in parallel
T002 [P] Create environment configuration
T003 [P] Configure ESLint
T004 [P] Configure Prettier
T007 [P] Create in-memory rate limiter
T008 [P] Configure Jest
T009 [P] Configure Playwright
T010 [P] Install shadcn/ui
```

### Group 2: Contract Tests (all independent)
```bash
# Authentication contract tests
T019 [P] Register endpoint tests
T020 [P] Login endpoint tests
T021 [P] Logout endpoint tests
T022 [P] Session endpoint tests

# Domain API contract tests
T036 [P] Session creation tests
T037 [P] Generate endpoint tests
T038 [P] Availability tests
T039 [P] Session retrieval tests
T040 [P] History endpoint tests

# Export contract tests
T058 [P] Export endpoint tests
T059 [P] Bulk export tests
```

### Group 3: UI Components (independent files)
```bash
# Auth components
T029 [P] Login form component
T030 [P] Registration form component
T031 [P] Login page
T032 [P] Registration page
T033 [P] Auth layout

# Domain components
T051 [P] Search form component
T052 [P] TLD selector
T053 [P] Results streaming
T054 [P] Domain card
T055 [P] Progress indicator
```

### Group 4: Final Testing & Docs
```bash
# E2E tests
T073 [P] Auth flow E2E
T074 [P] Domain search E2E
T075 [P] Export E2E
T076 [P] Rate limit integration
T077 [P] Retry policy test

# Documentation
T087 [P] API documentation
T088 [P] README update
T089 [P] Deployment guide
T090 [P] TypeScript definitions
```

## Dependencies Graph

```
Setup (T001-T010)
    ↓
Database (T011-T018)
    ↓
Auth Tests (T019-T022) → Auth Implementation (T023-T028) → Auth UI (T029-T035)
    ↓
Domain Tests (T036-T040) → Domain Services (T041-T045) → Domain API (T046-T050) → Domain UI (T051-T057)
    ↓
Export Tests (T058-T059) → Export Implementation (T060-T066)
    ↓
Dashboard (T067-T072)
    ↓
Integration & Polish (T073-T090)
    ↓
Validation & Deployment (T091-T100)
Redis Removal (T101-T107)
```

## Estimated Completion Time

- **Setup & Infrastructure**: 2-3 hours
- **Database & Auth**: 4-5 hours
- **Domain System**: 6-8 hours
- **Export & Dashboard**: 3-4 hours
- **Testing & Polish**: 4-5 hours
- **Redis Removal**: 1-2 hours (NEW)
- **Total**: ~21-27 hours

## Phase 3.10: Redis Removal (NEW - Personal Project Simplification)

### Remove Redis Dependencies
- [x] T101: Remove redis.ts file from lib/
- [x] T102: Update rate-limiter.ts to remove Redis imports and use only in-memory Map
- [x] T103: Update availability-checker.ts to remove Redis caching, use in-memory cache
- [x] T104: Remove ioredis from package.json dependencies
- [x] T105: Update .env.example to remove REDIS_URL
- [x] T106: Test rate limiting works with in-memory implementation
- [x] T107: Test availability caching works with in-memory implementation

## Success Metrics

- [ ] All 107 tasks completed (including Redis removal)
- [ ] Test coverage >70% for business logic
- [ ] Test coverage >90% for API handlers
- [ ] All E2E tests passing
- [ ] Performance: <500ms API response, <2s page load
- [ ] Security: All inputs validated, auth working
- [ ] Accessibility: WCAG 2.1 AA compliant

---
*Generated from design documents in `/specs/001-domain-finding-system/`*