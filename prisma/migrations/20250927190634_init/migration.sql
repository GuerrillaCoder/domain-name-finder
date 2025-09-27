-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT,
    "role" TEXT NOT NULL DEFAULT 'free',
    "rateLimit" TEXT NOT NULL DEFAULT '{}',
    "emailVerified" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "domain_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "targetCount" INTEGER NOT NULL,
    "selectedTlds" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'idle',
    "stats" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "domain_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "domain_suggestions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "baseName" TEXT NOT NULL,
    "generationType" TEXT NOT NULL,
    "reasoning" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "domain_suggestions_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "domain_sessions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "availability_results" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "suggestionId" TEXT NOT NULL,
    "tld" TEXT NOT NULL,
    "fullDomain" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL,
    "checkMethod" TEXT NOT NULL,
    "price" REAL,
    "currency" TEXT,
    "registrar" TEXT,
    "checkedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responseTime" INTEGER NOT NULL,
    "error" TEXT,
    CONSTRAINT "availability_results_suggestionId_fkey" FOREIGN KEY ("suggestionId") REFERENCES "domain_suggestions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "found_domains" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "suggestionId" TEXT NOT NULL,
    "availableTlds" TEXT NOT NULL,
    "recommendedTld" TEXT NOT NULL,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "exportedAt" DATETIME,
    "foundAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    CONSTRAINT "found_domains_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "domain_sessions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "found_domains_suggestionId_fkey" FOREIGN KEY ("suggestionId") REFERENCES "domain_suggestions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tld_options" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tld" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "popularity" INTEGER NOT NULL,
    "averagePrice" REAL NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "domain_sessions_userId_idx" ON "domain_sessions"("userId");

-- CreateIndex
CREATE INDEX "domain_sessions_status_idx" ON "domain_sessions"("status");

-- CreateIndex
CREATE INDEX "domain_sessions_createdAt_idx" ON "domain_sessions"("createdAt");

-- CreateIndex
CREATE INDEX "domain_suggestions_sessionId_idx" ON "domain_suggestions"("sessionId");

-- CreateIndex
CREATE INDEX "domain_suggestions_baseName_idx" ON "domain_suggestions"("baseName");

-- CreateIndex
CREATE INDEX "availability_results_suggestionId_idx" ON "availability_results"("suggestionId");

-- CreateIndex
CREATE INDEX "availability_results_fullDomain_idx" ON "availability_results"("fullDomain");

-- CreateIndex
CREATE INDEX "found_domains_sessionId_idx" ON "found_domains"("sessionId");

-- CreateIndex
CREATE INDEX "found_domains_selected_idx" ON "found_domains"("selected");

-- CreateIndex
CREATE UNIQUE INDEX "tld_options_tld_key" ON "tld_options"("tld");

-- CreateIndex
CREATE INDEX "tld_options_enabled_idx" ON "tld_options"("enabled");
