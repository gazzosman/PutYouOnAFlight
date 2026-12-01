# Copilot project instructions

## Project overview

- This is `PutYouOnAFlight`, a dependency-free Node.js flight-fare search application.
- The browser application is in `index.html`, `styles.css`, and `app.js`.
- The Node.js server is `server.js`; it serves static assets and exposes the Amadeus-backed API.
- Use Node.js 20 or newer. The project uses ES modules (`"type": "module"`).
- Live fares require Amadeus credentials in `.env`; keep them server-side. Do not read, print, copy, or commit credential values.

## Repository layout

- `index.html`: semantic page structure and form/result markup.
- `styles.css`: responsive visual design, component styles, and media queries.
- `app.js`: browser interactions, API calls, filtering, sorting, and DOM rendering.
- `server.js`: HTTP routing, request validation, Amadeus authentication, API proxying, and static file serving.
- `README.md`: setup and API behavior; update it when commands or public API behavior change.
- `package.json`: Node.js version and run command.

## Working conventions

- Make surgical changes and preserve the existing vanilla HTML, CSS, and JavaScript architecture.
- Do not add a framework or package for a change that can be implemented with browser APIs or Node's standard library.
- Keep provider credentials and authentication in `server.js`/environment variables. Never add secrets to HTML or `app.js`.
- Preserve the `POST /api/flight-search` and `GET /api/status` response contracts unless the request explicitly changes the API.
- Keep normalized flight-offer fields consumed by `app.js` consistent with `normalizeOffer` in `server.js`.
- Validate browser-visible changes in both desktop and mobile layouts, especially the search panel and flight cards.
- Preserve the distinction between Amadeus production and test inventory. Never label test results as live fares.

## Server rules

- Perform untrusted input validation in `server.js` before constructing Amadeus requests.
- Keep airport codes uppercase, three-letter, and distinct; preserve valid-date, traveler-count, cabin, and return-date validation.
- Use the allowlisted Amadeus hosts and HTTPS only.
- Keep OAuth tokens and Amadeus credentials outside browser responses.
- Preserve timeout, status-code, and JSON error-handling behavior; do not expose credential or provider internals to clients.
- Be careful with paths in static-file serving. Continue to reject paths outside the project root.

## Browser rules

- Use safe DOM APIs for result content. Avoid introducing unsanitized `innerHTML` for provider data.
- Preserve accessibility attributes, keyboard behavior, visible focus states, loading/error states, and live-region updates.
- Keep form and API field names aligned with `parseSearch` in `server.js`.
- When changing offer rendering, account for missing itinerary or segment data and keep price, currency, duration, airline, and stop formatting correct.
- For filtering and sorting changes, keep the existing behavior predictable and update the lowest-fare ribbon only for price sorting.

## Commands and verification

- Install dependencies: none are currently declared; do not run an install unless dependencies are actually added.
- Start the application: `npm start`.
- Open: `http://localhost:3000`.
- There is currently no automated test suite, linter, or build script.
- After code changes, at minimum run `npm start` and verify the relevant endpoint or page locally.
- For API changes, verify `/api/status` and `/api/flight-search` with valid input and at least one invalid-input case.
- Do not send real credentials or live queries without an explicitly configured and authorized Amadeus account.
- Before finishing, inspect `git diff` and ensure `.env`, credentials, and `node_modules/` remain untracked.
