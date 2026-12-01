# Lift — Flight search

A responsive flight-search page that compares live airline fares through the Amadeus Flight Offers Search API. Results can be sorted by price, duration, or departure time, and filtered by price, stops, and airline. The lowest-priced matching fare is highlighted.

## Run locally

1. Create an Amadeus for Developers application and copy `.env.example` to `.env`.
2. Replace the sample values for `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` with the credentials from that application. Keep credentials server-side; do not put them in browser code, chat, or commit `.env`.
3. Use credentials for the selected environment: production credentials with `https://api.amadeus.com`, or test credentials with `https://test.api.amadeus.com`.
4. Run `npm start` and open [http://localhost:3000](http://localhost:3000). The API status in the header confirms whether Amadeus authentication succeeded.

The default API URL uses Amadeus production inventory. Production credentials and production access from Amadeus are required for live fares. For test credentials and test inventory, set `AMADEUS_BASE_URL=https://test.api.amadeus.com`. Search uses three-letter airport codes, US dollar prices, and searches up to 50 offers. Without real credentials, the local app returns clearly labeled demo fares.

## GitHub Pages

The site deploys to [https://gazzosman.github.io/PutYouOnAFlight/](https://gazzosman.github.io/PutYouOnAFlight/) on pushes to `main` through the **Deploy to GitHub Pages** workflow. If Pages is not enabled for the repository yet, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

GitHub Pages hosts only the static page and cannot run this Node.js API or safely store Amadeus credentials. The Pages version therefore uses clearly labeled demo fares, not live inventory. To provide live fares on a public site, deploy `server.js` to a trusted Node.js host, set the Amadeus credentials as that host's environment secrets, and serve the frontend/API through that backend. Never place Amadeus credentials in `app.js`, HTML, or public GitHub Actions variables.

## API

`POST /api/flight-search` accepts `origin`, `destination`, `departureDate`, optional `returnDate`, `adults` (1–9), and `travelClass` (`ECONOMY`, `PREMIUM_ECONOMY`, `BUSINESS`, or `FIRST`). It returns normalized flight offers; provider credentials are never sent to the browser.

`GET /api/status` checks Amadeus authentication and reports whether production live searches are ready. Search responses include `provider`, `dataMode` (`production` or `test`), and `fetchedAt`; test inventory is never labeled as live fares.
