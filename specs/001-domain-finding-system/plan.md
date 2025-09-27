
# Implementation Plan: Domain Finding System

**Branch**: `001-domain-finding-system` | **Date**: 2025-09-27 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/home/clients/digitalreach/domainname-finder/specs/001-domain-finding-system/spec.md`

## Execution Flow (/plan command scope)
```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from file system structure or context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Fill the Constitution Check section based on the content of the constitution document.
4. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
5. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
6. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, `GEMINI.md` for Gemini CLI, `QWEN.md` for Qwen Code or `AGENTS.md` for opencode).
7. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
8. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
9. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:
- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary
A domain finding system that generates creative domain name suggestions using AI (GPT-5), checks their real-time availability across user-selected TLDs, and streams results until a target count of unique domain ideas is found. The system requires user authentication and permanently stores search history. **Important**: As a small personal project, the implementation will use lightweight in-memory rate limiting instead of Redis to reduce infrastructure complexity.

## Technical Context
**Language/Version**: TypeScript 5.x / Node.js 20+
**Primary Dependencies**: Next.js 15, OpenAI API, Domain availability APIs (Namecheap or similar)
**Storage**: SQLite via Prisma ORM (file-based, perfect for personal project)
**Testing**: Jest for unit/integration tests, Playwright for E2E
**Target Platform**: Web application (responsive design for mobile/desktop)
**Project Type**: web - Next.js App Router with API routes
**Performance Goals**: <500ms search response time, real-time streaming of results
**Constraints**: No Redis (use in-memory rate limiting), respect external API rate limits
**Scale/Scope**: Small personal project, <100 concurrent users expected
**User Requirements**: No Redis - keep infrastructure simple for personal use

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Component-First Development
- ✅ UI will be built with reusable components (shadcn/ui foundation)
- ✅ Business logic separated from presentation (API routes + components)
- ✅ Self-contained, testable components with clear props

### API-Driven Architecture
- ✅ All domain checking through API routes
- ✅ RESTful endpoints with consistent error handling
- ✅ Rate limiting via in-memory solution (no Redis per user requirement)
- ⚠️ Note: Using lightweight in-memory rate limiting instead of Redis for simplicity

### Test Coverage Requirements
- ✅ Critical path tests planned (search, availability checking)
- ✅ Component tests for interactive elements
- ✅ API endpoint tests with success/error cases
- ✅ Targeting 70%+ business logic coverage

### Performance & User Experience
- ✅ Server-side rendering with Next.js for fast initial load
- ✅ Real-time streaming with Server-Sent Events
- ✅ Progressive enhancement planned
- ✅ WCAG 2.1 AA accessibility standards

### Security & Data Privacy
- ✅ API keys in environment variables
- ✅ Input validation/sanitization
- ✅ HTTPS-only production deployment
- ✅ Session-based auth with NextAuth.js

## Project Structure

### Documentation (this feature)
```
specs/[###-feature]/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (repository root)
```
app/                        # Next.js App Router
├── api/                   # API routes
│   ├── auth/             # Authentication endpoints
│   ├── session/          # Domain session management
│   ├── generate/         # AI domain generation
│   ├── check-availability/ # Availability checking
│   └── export/           # Export functionality
├── components/           # Reusable UI components
│   ├── domain/          # Domain-specific components
│   ├── auth/            # Authentication forms
│   └── ui/              # shadcn/ui components
├── dashboard/           # Dashboard pages
└── (auth)/             # Auth pages (login/register)

lib/                      # Shared utilities
├── auth.ts              # NextAuth configuration
├── db.ts                # Prisma client
├── domain-generator.ts  # AI generation logic
├── availability-checker.ts # Domain checking logic
├── rate-limiter.ts      # In-memory rate limiting (no Redis)
└── sse-stream.ts        # Server-sent events utilities

prisma/
├── schema.prisma        # Database schema
└── dev.db              # SQLite database file

__tests__/
├── api/                # API endpoint tests
├── components/         # Component tests
└── e2e/               # End-to-end tests
```

**Structure Decision**: Next.js 15 App Router structure chosen for its built-in API routes, server components, and excellent TypeScript support. SQLite via Prisma for simple file-based storage. In-memory rate limiting to avoid Redis dependency per user requirement.

## Phase 0: Outline & Research
1. **Extract unknowns from Technical Context** above:
   - ✅ No Redis requirement addressed - will use in-memory solution
   - Domain availability API selection (Namecheap vs others)
   - OpenAI GPT-5 integration patterns for domain generation
   - SSE implementation in Next.js 15 App Router
   - In-memory rate limiting patterns for Node.js

2. **Research tasks executed**:
   - Best practices for OpenAI streaming with Next.js
   - Domain availability APIs comparison
   - In-memory rate limiting libraries vs custom implementation
   - SSE vs WebSockets for real-time streaming
   - SQLite performance for session storage

3. **Consolidate findings** → Generating `research.md`

**Output**: research.md with all technical decisions documented

## Phase 1: Design & Contracts
*Prerequisites: research.md complete ✓*

1. **Extract entities from feature spec** → `data-model.md`: ✓
   - User (authentication)
   - DomainSession (generation session)
   - DomainSuggestion (AI-generated names)
   - AvailabilityResult (checking results)
   - FoundDomain (available domains)

2. **Generate API contracts** → `/contracts/`: ✓
   - POST /api/auth/register
   - POST /api/auth/login
   - POST /api/session (create domain session)
   - POST /api/generate (SSE streaming)
   - POST /api/check-availability (SSE streaming)
   - GET /api/history
   - POST /api/export

3. **Contract tests generated** (will fail until implementation)

4. **Test scenarios from user stories** → quickstart.md: ✓

5. **Update agent file** → CLAUDE.md: ✓
   - Run `.specify/scripts/bash/update-agent-context.sh claude`

**Output**: data-model.md ✓, /contracts/* ✓, quickstart.md ✓, CLAUDE.md ✓

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Generation Strategy** (for /tasks command):
- Load `.specify/templates/tasks-template.md` as base
- Generate ~100 tasks from Phase 1 artifacts
- Focus on TDD: contract tests → implementation → integration

**Key Task Categories**:
1. Database setup (SQLite with Prisma)
2. Authentication (NextAuth.js with email/password)
3. Contract tests for all API endpoints
4. In-memory rate limiting implementation (NO REDIS)
5. Domain generation with OpenAI
6. Availability checking (DNS + Namecheap API)
7. SSE streaming implementation
8. UI components with shadcn/ui
9. Integration and E2E tests

**Special Considerations**:
- No Redis tasks - use in-memory Map for rate limiting
- SQLite file-based DB - no external database setup
- Mock availability checker for development

**Ordering Strategy**:
- Infrastructure → Auth → API → UI → Tests
- Parallel tasks marked with [P]

**Estimated Output**: ~100 tasks in tasks.md (already exists)

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (run tests, execute quickstart.md, performance validation)

## Complexity Tracking
*Fill ONLY if Constitution Check has violations that must be justified*

| Deviation | Why Needed | Simpler Alternative |
|-----------|------------|--------------------|
| No Redis for rate limiting | User requirement: "don't want Redis, that's overkill for small personal project" | In-memory Map-based rate limiting is simpler and sufficient for <100 concurrent users |
| SQLite instead of PostgreSQL | Personal project simplicity | File-based database removes need for database server |


## Progress Tracking
*This checklist is updated during execution flow*

**Phase Status**:
- [x] Phase 0: Research complete (/plan command) - No-Redis requirement addressed
- [x] Phase 1: Design complete (/plan command) - All artifacts exist
- [x] Phase 2: Task planning approach described (ready for /tasks)
- [x] Phase 3: Tasks already generated (tasks.md exists with 100 tasks)
- [ ] Phase 4: Implementation in progress (50% complete)
- [ ] Phase 5: Validation pending

**Gate Status**:
- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS (with in-memory rate limiting)
- [x] All NEEDS CLARIFICATION resolved
- [x] Complexity deviations documented (No Redis - justified as personal project)

---
*Based on Constitution v2.1.1 - See `/memory/constitution.md`*
