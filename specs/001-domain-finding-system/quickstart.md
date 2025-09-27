# Quickstart: Domain Finding System

**Feature**: Domain Finding System with Authentication
**Branch**: `001-domain-finding-system`
**Date**: 2025-09-27

## Overview
Complete domain finding system with user authentication, AI-powered generation, real-time availability checking, permanent history storage, and multi-format export capabilities.

## Prerequisites

1. **Environment Setup**
   ```bash
   # Install dependencies
   npm install

   # Initialize SQLite database (no server required!)
   npx prisma migrate dev --name init

   # Set up environment variables
   cp .env.example .env.local
   ```

2. **Required Environment Variables**
   ```env
   # Database (SQLite - no server configuration needed)
   DATABASE_URL="file:./prisma/dev.db"

   # Authentication
   NEXTAUTH_SECRET="your-secret-key-min-32-chars"
   NEXTAUTH_URL="http://localhost:3000"

   # OpenAI
   OPENAI_API_KEY="sk-..."

   # Domain Checking (optional but recommended)
   NAMECHEAP_API_KEY="..."
   NAMECHEAP_API_USER="..."

   # Redis (for rate limiting)
   REDIS_URL="redis://localhost:6379"
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   # Server starts at http://localhost:3000
   ```

## User Journey Walkthrough

### Step 1: User Registration
1. Navigate to `http://localhost:3000`
2. Click "Sign Up" button
3. Fill registration form:
   - Email: `user@example.com`
   - Password: `SecurePass123`
   - Confirm Password: `SecurePass123`
   - Name (optional): `John Doe`
4. Click "Create Account"
5. **Expected**: Redirect to dashboard with welcome message

### Step 2: First Domain Search
1. On dashboard, click "New Domain Search"
2. Enter website description:
   ```
   An online marketplace for vintage vinyl records and rare music memorabilia
   ```
3. Select TLDs to check:
   - ✅ .com (pre-selected)
   - ✅ .net
   - ✅ .io
   - ✅ .store
   - ✅ .music
4. Set target count: `10` domains
5. Click "Start Finding Domains"

### Step 3: Watch Real-Time Generation
1. Observe status changes:
   - "Generating creative domain names..."
   - "Checking availability..."
   - Progress bar: `3/10 domains found`
2. Results stream in real-time:
   ```
   vinylvault      ✅.com  ✅.net  ❌.io  ✅.store  ✅.music
   ├─ Type: Compound word
   ├─ Score: 88/100
   └─ Recommended: vinylvault.com ($12.99/year)

   retrogroove     ❌.com  ✅.net  ✅.io  ❌.store  ✅.music
   ├─ Type: Wordplay
   ├─ Score: 85/100
   └─ Recommended: retrogroove.io ($35/year)
   ```

### Step 4: Select and Export Results
1. Check boxes next to preferred domains
2. Click "Export Selected" dropdown:
   - **CSV**: Downloads `domains_2025-09-27.csv`
   - **JSON**: Downloads structured data
   - **Copy to Clipboard**: Instant copy
3. **Expected CSV format**:
   ```csv
   Domain,Available TLDs,Recommended,Price,Score,Type
   vinylvault,"com,net,store,music",com,$12.99,88,compound
   retrogroove,"net,io,music",io,$35.00,85,wordplay
   ```

### Step 5: View History
1. Navigate to "History" tab
2. See all previous sessions:
   - Date, description, domains found
   - Status (completed/cancelled)
   - Quick re-export options
3. Click session to view full details

## API Testing Examples

### 1. Register User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123",
    "confirmPassword": "TestPass123",
    "name": "Test User"
  }'

# Response:
{
  "user": {
    "id": "clh1234567890",
    "email": "test@example.com",
    "name": "Test User",
    "role": "free"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

### 2. Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123"
  }'
```

### 3. Create Domain Session
```bash
TOKEN="your-jwt-token"

curl -X POST http://localhost:3000/api/session \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "description": "A tech blog about AI and machine learning",
    "targetCount": 5,
    "selectedTlds": ["com", "ai", "dev", "tech", "blog"]
  }'

# Response:
{
  "sessionId": "sess_abc123",
  "userId": "clh1234567890",
  "status": "idle",
  "createdAt": "2025-09-27T10:00:00Z"
}
```

### 4. Generate Domains (SSE Stream)
```bash
curl -X POST http://localhost:3000/api/generate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: text/event-stream" \
  -d '{
    "sessionId": "sess_abc123",
    "batchSize": 5
  }'

# Streamed Response:
data: {"type":"suggestion","baseName":"neuralbytes","generationType":"compound","score":92}
data: {"type":"suggestion","baseName":"cognitron","generationType":"creative","score":88}
data: {"type":"batch_complete","count":5}
```

### 5. Check Availability (SSE Stream)
```bash
curl -X POST http://localhost:3000/api/check-availability \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: text/event-stream" \
  -d '{
    "sessionId": "sess_abc123",
    "domains": [
      {"baseName": "neuralbytes", "tlds": ["com", "ai", "dev"]},
      {"baseName": "cognitron", "tlds": ["com", "tech", "ai"]}
    ]
  }'

# Streamed Response:
data: {"baseName":"neuralbytes","tld":"com","available":false}
data: {"baseName":"neuralbytes","tld":"ai","available":true,"price":89.99}
data: {"baseName":"cognitron","tld":"tech","available":true,"price":49.99}
```

### 6. Export Results
```bash
# Export as JSON
curl -X POST http://localhost:3000/api/export \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "sess_abc123",
    "format": "json",
    "selectedOnly": false
  }' > domains.json

# Export as CSV
curl -X POST http://localhost:3000/api/export \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "sess_abc123",
    "format": "csv"
  }' > domains.csv
```

## Testing Scenarios

### Happy Path
1. Register → Login → Create Session → Generate → Export
2. **Expected**: 10 domains found, exported successfully
3. **Verification**: Check database for saved session

### Infinite Retry (Per Clarification)
1. Search for highly competitive term: "online shop"
2. Select only `.com` TLD
3. **Expected**: System continues generating until target reached
4. **Verification**: Check generation attempts counter increases

### Rate Limiting (Configurable)
1. As admin user, no rate limits applied
2. As free user, hit generation limit
3. **Expected**: Clear error message with reset time
4. **Verification**: Check Redis for rate limit keys

### Authentication Flow
1. Try accessing `/dashboard` without login
2. **Expected**: Redirect to login page
3. Login and retry
4. **Expected**: Access granted

### Export All Formats
1. Complete a session with 5+ domains
2. Export as CSV, JSON, and clipboard
3. **Expected**: All formats contain same data
4. **Verification**: Parse and compare exports

## Performance Validation

### Target Metrics
- [ ] Login/Register: <500ms response
- [ ] Page load: <2s on 3G connection
- [ ] First domain result: <2s from start
- [ ] Availability check: <500ms per domain
- [ ] Export generation: <100ms

### Load Testing
```bash
# Run with k6 or similar
k6 run tests/load/domain-generation.js

# Expected:
# - 100 concurrent users supported
# - <2s p95 response time
# - No errors under normal load
```

## Security Checklist

### Authentication
- [ ] Passwords hashed with bcrypt (cost 12)
- [ ] JWT tokens expire after 30 days
- [ ] Session tokens in HTTP-only cookies
- [ ] CSRF protection enabled

### Input Validation
- [ ] Email format validated
- [ ] Password complexity enforced
- [ ] Domain names sanitized
- [ ] Description length limits enforced

### API Security
- [ ] All endpoints require authentication
- [ ] Rate limiting per user configured
- [ ] API keys in environment variables
- [ ] HTTPS enforced in production

## Constitution Compliance

### Component-First ✅
- Login form component
- Domain search component
- Results display component
- TLD selector component
- Export controls component

### API-Driven ✅
- All operations via API routes
- Consistent error responses
- Rate limiting implemented
- SSE for real-time updates

### Test Coverage ✅
- Auth flow tests
- Domain generation tests
- Export functionality tests
- Component interaction tests

### Performance ✅
- <2s page load achieved
- <500ms search response
- Progressive enhancement
- Accessibility standards met

### Security ✅
- Bcrypt password hashing
- Environment variables for secrets
- Input validation throughout
- Session management secure

## Troubleshooting

### Database Connection Issues
```bash
# Check if SQLite database exists
ls -la prisma/dev.db

# Test connection with Prisma
npx prisma db pull

# Reset database (creates new SQLite file)
npx prisma migrate reset

# Backup database
cp prisma/dev.db prisma/backup-$(date +%Y%m%d).db
```

### OpenAI API Errors
- Verify API key is valid
- Check rate limits not exceeded
- Monitor API status page

### Redis Connection Failed
```bash
# Start Redis
redis-server

# Test connection
redis-cli ping
```

### SSE Not Working
- Check browser supports EventSource
- Verify no proxy blocking
- Test with curl for raw stream

## Next Steps

1. **Deploy to Production**
   ```bash
   npm run build
   npm run start
   ```

2. **Run Full Test Suite**
   ```bash
   npm run test        # Unit tests
   npm run test:e2e    # End-to-end tests
   npm run test:load   # Load tests
   ```

3. **Monitor Performance**
   - Set up Sentry for error tracking
   - Configure analytics
   - Monitor API usage

## Support

- Documentation: `/docs`
- API Reference: `/api/docs`
- Issue Tracker: GitHub Issues
- Email Support: support@domainname-finder.com