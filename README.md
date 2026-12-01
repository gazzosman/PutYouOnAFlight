# Lift — Flight search

A responsive flight-search page that compares live airline fares through the Amadeus Flight Offers Search API. Results can be sorted by price, duration, or departure time, and filtered by price, stops, and airline. The lowest-priced matching fare is highlighted.

## Run locally

1. Create an Amadeus for Developers application and copy `.env.example` to `.env`.
2. Set `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` in `.env`. Keep credentials server-side; do not put them in browser code or commit `.env`.
3. Run `npm start` and open [http://localhost:3000](http://localhost:3000).

The default API URL uses Amadeus production inventory. Production credentials and production access from Amadeus are required for live fares. For test credentials and test inventory, set `AMADEUS_BASE_URL=https://test.api.amadeus.com`. Search uses three-letter airport codes, US dollar prices, and searches up to 50 offers. The page is ready to use visually without credentials, but searches require a configured API account.

## API

`POST /api/flight-search` accepts `origin`, `destination`, `departureDate`, optional `returnDate`, `adults` (1–9), and `travelClass` (`ECONOMY`, `PREMIUM_ECONOMY`, `BUSINESS`, or `FIRST`). It returns normalized flight offers; provider credentials are never sent to the browser.

`GET /api/status` checks Amadeus authentication and reports whether production live searches are ready. Search responses include `provider`, `dataMode` (`production` or `test`), and `fetchedAt`; test inventory is never labeled as live fares.
