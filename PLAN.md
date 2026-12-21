# BloodLink: AI-assisted blood donor finder

## Problem
When a hospital urgently needs blood, staff call donors one by one from scattered lists. BloodLink lets a hospital describe the need in plain words, turns it into a structured request, and instantly shows compatible, eligible donors nearby who can respond.

## Stack
- MongoDB (Mongoose)
- Express.js + Node.js (REST API)
- React.js (Vite)
- AI: one LLM call from the backend (Gemini or Groq free tier) for parsing plain-text requests
- Testing: Jest + Supertest

## Repository structure
```
bloodlink/
  client/            React app (Vite)
    src/
      api/           axios client + API calls
      components/
      pages/
      context/       auth context (JWT)
  server/
    src/
      config/        db connection, env loading
      models/        Mongoose models
      routes/        Express routers
      controllers/   request handlers
      services/      matching logic, AI parse service
      middleware/    auth, role check, validation, error handler
      utils/
    tests/           Jest + Supertest
  PLAN.md
  README.md
```

## Users and roles
- **Donor:** registers with blood group, area, phone and last donation date; sees open requests they can help with; responds "I can donate".
- **Hospital:** creates requests (plain text, parsed by AI, then reviewed); sees matching donors and responders; marks a request fulfilled.

## Data models
### User
- name (string, required)
- email (string, required, unique, lowercase)
- passwordHash (string, required)
- role (enum: donor, hospital)
- timestamps

### DonorProfile
- user (ref User, unique)
- bloodGroup (enum: A+, A-, B+, B-, AB+, AB-, O+, O-)
- area (string, required, stored lowercase for matching)
- city (string)
- phone (string, validated 10-digit)
- lastDonationDate (date, optional)
- available (boolean, default true)

### Request
- hospital (ref User)
- rawText (string, the original plain-text request)
- bloodGroup (enum as above)
- units (number, min 1)
- area (string)
- urgency (enum: low, medium, high, critical)
- neededBy (date, optional)
- status (enum: open, fulfilled, cancelled; default open)
- responders (array of { donor: ref User, respondedAt: date })
- parsedByAI (boolean)
- timestamps

## Core business rules (own code, not AI)
1. **Blood compatibility:** a request for recipient group R matches donors whose group can donate to R.
   - O- -> all groups
   - O+ -> O+, A+, B+, AB+
   - A- -> A-, A+, AB-, AB+
   - A+ -> A+, AB+
   - B- -> B-, B+, AB-, AB+
   - B+ -> B+, AB+
   - AB- -> AB-, AB+
   - AB+ -> AB+
2. **Eligibility:** donor is eligible only if lastDonationDate is empty or at least 90 days ago, and available is true.
3. **Area:** match on the same area (case-insensitive). Stretch: same city as a wider fallback.
4. A donor can respond to a request only once, and only while it is open.
5. Only the hospital that created a request can mark it fulfilled or cancelled.

## Main user flow
1. Hospital types: "need 2 units O negative near Kothrud by tonight".
2. Frontend calls POST /api/requests/parse.
3. Backend sends the text to the LLM, asking for strict JSON: { bloodGroup, units, area, urgency, neededBy }.
4. Backend validates the JSON (allowed blood groups, units >= 1, etc.). If the call fails or the JSON is invalid, return an empty draft so the hospital fills the form by hand.
5. Hospital reviews/edits the fields and submits POST /api/requests.
6. Backend saves the request and returns matching eligible donors.
7. Donors see matching open requests on their dashboard and respond.
8. Hospital sees responders and marks the request fulfilled.

## API endpoints
### Auth
- POST /api/auth/register (name, email, password, role)
- POST /api/auth/login (email, password) -> JWT
- GET  /api/auth/me

### Donor
- GET  /api/donors/me (donor only)
- PUT  /api/donors/me (donor only; create or update profile)
- GET  /api/donors/me/requests (donor only; open requests this donor matches)

### Requests
- POST  /api/requests/parse (hospital only; AI parse, returns draft)
- POST  /api/requests (hospital only; create)
- GET   /api/requests/mine (hospital only)
- GET   /api/requests/:id (owner hospital, or a matching donor)
- GET   /api/requests/:id/matches (owner hospital; eligible compatible donors)
- POST  /api/requests/:id/respond (donor only)
- PATCH /api/requests/:id/status (owner hospital; fulfilled or cancelled)

## Validation and error handling
- express-validator on every body and param.
- Central error middleware returning { error: { message, details } } with correct status codes (400, 401, 403, 404, 409, 500).
- Passwords hashed with bcrypt; JWT secret and AI key in .env, never committed (.env.example provided).
- AI service has a timeout and falls back to manual entry on any failure.

## Frontend pages
- Login / Register (choose role)
- Donor dashboard: profile form, eligibility badge (days until eligible), list of matching open requests with "I can donate"
- Hospital dashboard: plain-text request box -> parsed draft form -> submit; list of my requests with status
- Request detail (hospital): parsed fields, matching donors, responders, mark fulfilled
- Simple loading and error states on every API call

## Testing plan
- Unit (Jest): compatibility function, eligibility (89 vs 90 days), AI response validator.
- API (Supertest, test database): register/login, role guards, create request, matches, respond twice (409), status change by non-owner (403).
- Manual: full flow with one hospital and three donors of different groups and dates.
- Document known limitations in README.

## Build phases
1. Server setup: Express app, env config, MongoDB connection, Mongoose models.
2. Auth: register, login, JWT middleware, role guard.
3. Donor and request APIs with validation and central error handler; matching service.
4. AI parse service and route with fallback.
5. React client: routing, auth context, pages above.
6. Tests, bug fixes, seed script with sample donors.
7. README with screenshots and Code0 section.

## Code0 usage log (fill in as you go, 3 to 5 entries)
For each: what I asked Code0, how it helped, what I verified myself, final outcome.
1. Mongoose models and validation
2. Blood compatibility and eligibility matching service
3. AI parse route with JSON validation and fallback
4. Debugging an issue found during testing
5. Writing Jest and Supertest tests

## Timeline
- Mon 21 Dec night: install Code0, repo setup, phase 1.
- Tue 22 Dec: phases 2 to 5.
- Wed 23 Dec until about 2 PM: phases 6 and 7, push, submit link (deadline about 7:35 PM).
