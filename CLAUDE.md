# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development
- `npm run dev` - Start development server with Turbopack on http://localhost:3000
- `npm run build` - Build production application
- `npm run start` - Start production server
- `npm run lint` - Run ESLint to check code quality

### Database (SQLite with Prisma)
- `npx prisma init --datasource-provider sqlite` - Initialize Prisma with SQLite
- `npx prisma migrate dev` - Create and run database migrations
- `npx prisma studio` - Open Prisma Studio to browse database
- `npx prisma db push` - Push schema changes without migrations (dev only)
- `npx prisma generate` - Generate Prisma client

### Component Installation (shadcn/ui)
- `npx shadcn@latest add <component>` - Add shadcn/ui components (configured for New York style)

## Architecture

This is a Next.js 15 application using the App Router architecture with TypeScript and Tailwind CSS v4.

### Key Directories
- `app/` - Next.js App Router pages and layouts
  - `layout.tsx` - Root layout with Geist fonts configured
  - `page.tsx` - Main entry point
  - `globals.css` - Global styles with Tailwind directives and CSS variables for theming
- `lib/` - Utility functions including `cn()` for className merging
- `public/` - Static assets served directly

### Technology Stack
- **Next.js 15.5.4** with Turbopack enabled for faster builds
- **React 19.1.0** - Latest React with server components support
- **TypeScript 5** with strict mode enabled
- **Tailwind CSS v4** with custom theme variables in `globals.css`
- **shadcn/ui** configured (New York style) with components.json
- **Lucide React** for icons

### Styling Approach
- CSS variables defined in `:root` and `.dark` for theming
- Tailwind utilities for responsive design
- `cn()` utility from `lib/utils.ts` for conditional class merging
- Custom animations available via tw-animate-css

### TypeScript Configuration
- Path alias `@/*` maps to the project root
- Strict mode enabled for type safety
- Next.js plugin configured for optimal type checking

## Development Notes

### Database Setup
- **SQLite Database**: Located at `prisma/dev.db` (file-based, no server required)
- **Prisma ORM**: Type-safe database access with migrations
- **First-time setup**: Run `npx prisma migrate dev --name init` to create database
- **Backup**: Simply copy the `prisma/dev.db` file to backup

### Domain Finding Implementation
- API routes should go in `app/api/` directory
- Server components by default, use `"use client"` directive when needed
- Turbopack is enabled for faster development iteration
- ESLint is configured with Next.js best practices
- SQLite is perfect for personal/small team use (user preference)
