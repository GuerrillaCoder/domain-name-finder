<!-- Sync Impact Report
Version change: 1.0.0 (initial ratification)
Added principles:
  - Component-First Development
  - API-Driven Architecture
  - Test Coverage Requirements
  - Performance & User Experience
  - Security & Data Privacy
Added sections:
  - Development Standards
  - Code Review Process
Templates requiring updates:
  ✅ plan-template.md (Constitution Check gates to be aligned)
  ✅ spec-template.md (No updates needed - remains implementation-agnostic)
  ✅ tasks-template.md (Task categories aligned with principles)
  ✅ agent-file-template.md (No constitution references to update)
Follow-up TODOs: None
-->

# Domain Name Finder Constitution

## Core Principles

### I. Component-First Development
Every UI element MUST be built as a reusable component with clear props interface.
Components MUST be self-contained, independently testable, and documented.
Use shadcn/ui components as the foundation where applicable.
No business logic in presentation components - maintain strict separation of concerns.

### II. API-Driven Architecture
All external data interactions MUST go through defined API routes.
API endpoints MUST follow RESTful principles with consistent error handling.
Support both JSON responses for programmatic access and user-friendly error messages.
Rate limiting and caching strategies MUST be implemented for third-party API calls.

### III. Test Coverage Requirements
Critical paths MUST have integration tests (search functionality, API interactions).
Component tests required for all interactive UI elements.
API routes MUST have endpoint tests covering success and error cases.
Minimum 70% code coverage for business logic, 90% for API handlers.

### IV. Performance & User Experience
Page load time MUST be under 2 seconds on 3G connections.
Search results MUST appear within 500ms of user input (with debouncing).
Implement progressive enhancement - core functionality works without JavaScript.
Accessibility MUST meet WCAG 2.1 AA standards.

### V. Security & Data Privacy
Never store or log sensitive user data beyond necessary session information.
All external API keys MUST be environment variables, never committed to code.
Input validation and sanitization required for all user inputs.
HTTPS-only in production, security headers properly configured.

## Development Standards

### Technology Stack
- Next.js 15+ with App Router for framework
- TypeScript with strict mode for type safety
- Tailwind CSS v4 for styling
- React Server Components by default, client components only when necessary
- Turbopack for development builds

### Code Quality
- ESLint configuration MUST be followed (no warnings in CI)
- Prettier formatting MUST be applied to all code
- Git commits MUST follow conventional commits specification
- PRs require at least one approval before merging to main

## Code Review Process

### Review Requirements
1. All code MUST pass automated linting and type checking
2. New features MUST include appropriate tests
3. Performance impact MUST be considered for all changes
4. Security implications MUST be evaluated for data handling code
5. Accessibility MUST be verified for UI changes

### Merge Criteria
- CI pipeline passes (lint, type check, tests)
- No unresolved review comments
- Documentation updated if API or component interface changes
- CLAUDE.md updated if new development commands added

## Governance

This constitution supersedes all other development practices and guidelines.
All implementation decisions MUST align with these principles.
Amendments require team consensus and documentation of rationale.
Complexity beyond these principles MUST be justified with clear business value.
Use CLAUDE.md for runtime development guidance and command reference.

**Version**: 1.0.0 | **Ratified**: TODO(RATIFICATION_DATE): Requires team approval | **Last Amended**: 2025-09-27