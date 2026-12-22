# BloodLink

AI-assisted blood donor finder. A hospital describes an urgent need in plain words, BloodLink turns it into a structured request, and shows the compatible, eligible donors nearby who can respond.

Built with MongoDB, Express, React and Node.js (MERN), with one Gemini call for reading plain-text requests. The full specification is in [PLAN.md](PLAN.md).

## Screenshots

Taken with the sample accounts from `npm run seed`.

**Hospital dashboard:** a plain-text request and the draft to check before submitting.

![Hospital dashboard](docs/screenshots/hospital-dashboard.png)

**Request detail:** donors who responded, with phone numbers, and the matching donors, with names and areas only.

![Request detail](docs/screenshots/request-detail.png)

**Donor dashboard:** profile, eligibility and the requests this donor can help with.

![Donor dashboard](docs/screenshots/donor-dashboard.png)

**Phone layout:** the donor dashboard at 390 px wide.

<img src="docs/screenshots/phone.png" alt="Donor dashboard on a phone" width="320">

## How it works

1. A hospital types, for example, "need 2 units O negative near Kothrud by tonight".
2. The server sends the text to Gemini and asks for strict JSON: blood group, units, area, urgency and deadline.
3. The server checks every value itself. If Gemini fails, takes longer than 8 seconds, returns an invalid value, or no key is set, the hospital gets an empty form to fill in by hand instead. The one exception is a deadline that is invalid or already past: only that field is left empty.
4. The hospital checks or edits the details and submits them.
5. The server saves the request and returns the matching donors.
6. Matching donors see the request on their dashboard and click **I can donate**.
7. The hospital sees who responded, with their phone number, and marks the request fulfilled.

### Matching rules (in the server's own code, not the AI)

- **Blood compatibility:** the donor's group must be able to give to the requested group. O- gives to everyone; AB+ receives from everyone. The full table is in PLAN.md and is tested on all 64 pairs.
- **Eligibility:** the donor is available and has never donated, or donated at least 90 days ago. Days are counted by the calendar date in India.
- **Area:** the same area name, ignoring capitals and surrounding spaces.
- A donor can respond once, only while the request is open, and only if they match.
- Only the hospital that created a request can mark it fulfilled or cancelled. A closed request cannot change again.

### Privacy

- A donor's phone number is shown only to the hospital that owns a request, and only after that donor responds to it.
- Donors see the hospital's name and the request details, but not the original text or other donors who responded.
- The hospital's plain text is sent to Google Gemini, so the page asks staff not to include patient names or other personal details.

## Project structure

```
client/                  React app (Vite)
  src/
    api/                 axios client and one function per endpoint
    components/          forms, badges, layout, loading and error messages
    context/             signed-in user (JWT)
    pages/               login, register, donor and hospital dashboards, request detail
server/
  src/
    config/              environment settings and database connection
    models/              User, DonorProfile, Request
    routes/              Express routers with input validation
    controllers/         request handlers
    services/            matching rules, Gemini parsing, AI reply checks
    middleware/          login check, role check, validation, error handler
    utils/               dates, serializers, shared rules
    seed.js              sample accounts
  tests/                 Jest and Supertest
PLAN.md
```

## Running it locally

### You will need

- **Node.js 20.19+ or 22.12+** (not 21, or 22.0 to 22.11). Mongoose 9 and Vite 8 require it.
- **A MongoDB database**, such as a free MongoDB Atlas cluster.
- **Optionally, a Gemini API key** from Google AI Studio. Without one, hospitals fill in the form by hand.

### 1. Install

```
npm --prefix server install
npm --prefix client install
```

### 2. Configure the server

Copy `server/.env.example` to `server/.env` and fill it in. `.env` is ignored by git; never commit it.

| Setting | Required | What it is |
|---|---|---|
| `MONGODB_URI` | Yes | Connection string. Put the database name after `.net/`, for example `.../bloodlink?retryWrites=true`. URL-encode special characters in the password. |
| `JWT_SECRET` | Yes | A random value of at least 32 characters; the server refuses to start with a shorter one. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | No | How long a login lasts. Default `1d`. |
| `PORT` | No | API port. Default `5000`. The client expects 5000. |
| `GEMINI_API_KEY` | No | Turns on AI parsing. |
| `GEMINI_MODEL` | No | Default `gemini-3.5-flash-lite`. Check in AI Studio which models your key can use. |
| `AI_TIMEOUT_MS` | No | How long to wait for Gemini before falling back. Default `8000`. |

You do not need to create the database or collections; they are created when the server first connects.

### 3. Start it

In two terminals:

```
npm --prefix server run dev
npm --prefix client run dev
```

The server prints `Connected to MongoDB` and `BloodLink API listening on http://localhost:5000`. Open <http://localhost:5173>. The client forwards `/api` to port 5000.

### 4. Sample accounts (optional)

```
npm --prefix server run seed
```

This adds one hospital and seven donors with different blood groups, areas and donation dates, all with the password `bloodlink-demo`. The script prints the emails, which all end in `@seed.bloodlink.test`. Running it again replaces only those accounts and their data, and it refuses to run when `NODE_ENV` is `production`.

Only seed a database you use for development. The password above is public, so anyone who can reach an app using that database could log in as these accounts.

To see matching at work, log in as `hospital@seed.bloodlink.test` and request AB+ in Kothrud, which every blood group can give to. Asha, Rahul and Sneha match. Each of the others fails a different rule: Arjun (89 days since donating) and Meera (30 days) are too soon, Vikram is marked unavailable, and Priya is in Baner. To see the blood group rule, request B- in Kothrud: only Asha (O-) matches.

Donation dates are counted back from the day the script runs, so Arjun becomes eligible the next day. Run the seed again on the day of a demo.

## Tests

```
npm --prefix server test
```

There are about 200 tests across 13 files. They use a temporary in-memory MongoDB and never touch your database or call Gemini, which is mocked. The first run downloads a MongoDB binary of about 900 MB, so it needs internet access and takes a while; later runs take about half a minute.

The suites cover:

- the blood compatibility table (all 64 pairs) and eligibility (89 vs 90 days, the day changing at midnight in India);
- the AI reply checks, the Gemini service (bad JSON, API errors, timeouts, no key) and the parse route's fallback;
- register, login, the login check and role guards;
- creating requests, matching, responding (including twice at the same moment, which records once), ownership, closing requests, and phone number visibility;
- input validation and the error format, and the sample-data script.

To check the client compiles: `npm --prefix client run build`.

## API

All responses are JSON. Errors look like `{ "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }`, with status 400, 401, 403, 404, 409, 500, or 503 when the database can't be reached. Routes other than register, login and health need an `Authorization: Bearer <token>` header.

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/api/health` | Anyone | Checks the server is up |
| POST | `/api/auth/register` | Anyone | `name`, `email`, `password` (8 to 72 bytes), `role` (`donor` or `hospital`); returns a token |
| POST | `/api/auth/login` | Anyone | `email`, `password`; returns a token |
| GET | `/api/auth/me` | Signed in | The signed-in account |
| GET | `/api/donors/me` | Donor | Own profile and eligibility, or nulls if no profile yet |
| PUT | `/api/donors/me` | Donor | Create or update the profile |
| GET | `/api/donors/me/requests` | Donor | Open requests this donor matches |
| POST | `/api/requests/parse` | Hospital | `rawText`; returns a draft for checking and saves nothing |
| POST | `/api/requests` | Hospital | Create a request; returns it with the matching donors |
| GET | `/api/requests/mine` | Hospital | Own requests, newest first |
| GET | `/api/requests/:id` | Owner, or a donor who matches or has responded | One request; the owner also sees responders and their phone numbers |
| GET | `/api/requests/:id/matches` | Owner | Eligible, compatible donors in the area: names and areas only, without phone numbers or exact blood groups |
| POST | `/api/requests/:id/respond` | Matching donor | "I can donate" |
| PATCH | `/api/requests/:id/status` | Owner | `status`: `fulfilled` or `cancelled` |

## Known limitations

- **Accounts are not verified.** Anyone can register as a hospital and see the names and areas of donors who match its requests. A donor's phone number and exact blood group stay hidden until they respond.
- **Registering with an email that already has an account says so** (status 409, as PLAN.md specifies), so someone could check whether an email is registered. Login gives the same answer, in about the same time, for an unknown email and a wrong password.
- **Area matching is exact.** "Kothrud" and "Kothrud West" do not match, and nor do misspellings. The same-city fallback in PLAN.md is not built.
- **No rate limiting** on login or AI parsing.
- **The login token is kept in the browser's local storage**, so a script injection bug could expose it. The app does not render raw HTML, which reduces the risk.
- **Gemini free-tier limits** can stop parsing; the app then falls back to manual entry.
- **Medical use:** the compatibility rules are PLAN.md's red cell table. The app helps find donors; it does not replace cross-matching at the hospital.
- **Not covered:** deployment, notifications, map distance, password reset, deleting accounts.
- **Development packages:** `npm audit` reports moderate advisories in Jest's file-search packages, which only run in tests. The packages the server uses have no known vulnerabilities.

## Troubleshooting

- **"Missing required environment variables"**: `server/.env` is missing or a value is empty. After editing `.env`, stop the server with Ctrl+C and start it again; the watcher does not notice `.env` changes.
- **"JWT_SECRET must be at least 32 characters long"**: generate a new value with the command in the table above, put it in `server/.env` and restart. Everyone will need to log in again.
- **Authentication or timeout errors connecting to Atlas**: check the database user's password, URL-encoding, and that your IP address is allowed under Atlas **Network Access**.
- **"Can't reach the database right now"** after about 10 seconds, while the server was working earlier: it has lost its connection to Atlas, usually because your network and public IP address changed. Add your current IP under Atlas **Network Access**, check the cluster isn't paused, and restart the server. The terminal shows the underlying error on a line starting `Database unreachable:`.
- **Registering fails with "Something went wrong" and Vite logs `ECONNRESET`**: the browser has too many cookies stored for `localhost` from other projects (Node rejects requests with over 16 KB of headers). Clear the site data for localhost (F12, then Application, then Clear site data), or use a private window.
- **Hospitals always get the empty form**: look for a line starting `AI parse failed:` in the server terminal for the reason. No line at all means `GEMINI_API_KEY` is not set.

## Code0 usage log

### 1. Mongoose models and validation

- **Asked:** "Read PLAN.md and create Mongoose models for User, DonorProfile and Request with the fields, enums and validation listed there."
- **How it helped:** It generated all three schemas in one go, with the blood group and urgency enums, the unique email index, the 10-digit phone check and timestamps, which saved me writing the boilerplate by hand.
- **What I verified myself:** I checked every field and enum against PLAN.md, made sure email and area are stored lowercase, confirmed DonorProfile.user is unique so a user can't have two profiles, and created a few documents in MongoDB to see invalid values get rejected.
- **Outcome:** Models committed with small edits: I added the lowercase setter on area so matching stays case-insensitive.

### 2. Blood compatibility and eligibility matching service

- **Asked:** "Write a matching service that returns donors who can give to a recipient blood group, are in the same area, are available, and last donated at least 90 days ago or never."
- **How it helped:** It produced a compatibility map and a single Mongo query combining blood group, area, availability and the 90-day date check.
- **What I verified myself:** I checked the compatibility map line by line against a standard donor chart (O- gives to all, AB+ receives from all), and tested the 90-day boundary with donors at 89 and 90 days.
- **Outcome:** The service lives in server/src/services and is used by the matches route. Compatibility and eligibility stay in my own code, not the AI.

### 3. AI parse route with JSON validation and fallback

- **Asked:** "Build POST /api/requests/parse that sends the hospital's plain text to the LLM, asks for strict JSON with bloodGroup, units, area, urgency and neededBy, validates it, and falls back to an empty draft on any failure."
- **How it helped:** It set up the prompt, the API call with a timeout, and a validator that rejects unknown blood groups and units below 1.
- **What I verified myself:** I tried messy inputs ("O neg", "2 bottles", no area given), a wrong API key and a timeout, and confirmed the route always returns a usable draft instead of crashing. I also checked the API key is read from .env and not committed.
- **Outcome:** The hospital always gets a draft to review and edit, whether the AI call works or not.

### 4. Debugging an issue found during testing

- **Asked:** Logging in as the sample hospital showed "Something went wrong. Please try again." I sent a screenshot and asked: "Tell me what exactly is wrong, if I'm doing anything wrong or if it's from your side, then please fix it."
- **How it helped:** Instead of guessing, it reproduced the login with curl and ruled things out one at a time. It wasn't the localhost cookie problem we hit earlier (that gives a 431), and it wasn't the account, because an unknown email also failed with 500 instead of 401. A login waited exactly 10 seconds before failing, while a request that skips the database answered in 0.01 seconds. That is Mongoose's 10-second wait for a connection, so the server had lost its connection to MongoDB Atlas, most likely because my network and public IP had changed.
- **What I verified myself:** I checked Atlas Network Access for my current IP and restarted the server until it printed "Connected to MongoDB". Logging in then worked, and so did "Fill in the form for me".
- **Outcome:** Not a code bug. It was a lost database connection, fixed on the Atlas side. The README troubleshooting section covers Atlas connection errors, and I learned that a generic error after exactly 10 seconds points at the database.

### 5. Writing Jest and Supertest tests

- **Asked:** "Write Jest unit tests for the compatibility and eligibility functions and the AI response validator, and Supertest tests for auth, role guards, creating a request, matches, double respond (409) and status change by a non-owner (403)."
- **How it helped:** It wrote the test structure, a separate test database setup and teardown, and helpers to create users and get JWTs.
- **What I verified myself:** I made sure each test checks the right status code and response body, broke the code on purpose to see the tests fail, and removed a test that only re-checked a mocked value.
- **Outcome:** npm test runs the full suite against a test database, covering the main business rules and role checks.
