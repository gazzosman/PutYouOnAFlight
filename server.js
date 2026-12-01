import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 3000);
const allowedAmadeusHosts = new Set(["api.amadeus.com", "test.api.amadeus.com"]);
const baseUrl = new URL(process.env.AMADEUS_BASE_URL || "https://api.amadeus.com");
const dataMode = baseUrl.hostname === "api.amadeus.com" ? "production" : "test";

if (baseUrl.protocol !== "https:" || !allowedAmadeusHosts.has(baseUrl.hostname)) {
  throw new Error("AMADEUS_BASE_URL must use https://api.amadeus.com or https://test.api.amadeus.com");
}

let cachedToken;
let tokenExpiresAt = 0;

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function hasAmadeusCredentials() {
  const clientId = process.env.AMADEUS_CLIENT_ID?.trim();
  const clientSecret = process.env.AMADEUS_CLIENT_SECRET?.trim();
  return Boolean(
    clientId
    && clientSecret
    && clientId !== "your_client_id"
    && clientSecret !== "your_client_secret",
  );
}

function parseSearch(body) {
  const search = body;
  const airport = /^[A-Z]{3}$/;
  const date = /^\d{4}-\d{2}-\d{2}$/;
  const cabins = new Set(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"]);

  if (!search || typeof search !== "object" || Array.isArray(search)) {
    throw badRequest("Search details must be sent as a JSON object.");
  }
  if (!airport.test(search.origin || "") || !airport.test(search.destination || "")) {
    throw badRequest("Enter a valid three-letter airport code for both cities.");
  }
  if (search.origin === search.destination) {
    throw badRequest("Choose different departure and arrival airports.");
  }
  const validDate = (value) => date.test(value || "")
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!validDate(search.departureDate)) {
    throw badRequest("Choose a valid departure date.");
  }
  if (search.departureDate < new Date().toISOString().slice(0, 10)) {
    throw badRequest("Departure date must be today or later.");
  }
  if (search.returnDate && (!validDate(search.returnDate) || search.returnDate < search.departureDate)) {
    throw badRequest("Return date must be a valid date on or after departure.");
  }

  const adults = Number(search.adults);
  if (!Number.isInteger(adults) || adults < 1 || adults > 9) {
    throw badRequest("Choose between 1 and 9 travelers.");
  }
  if (!cabins.has(search.travelClass)) {
    throw badRequest("Choose a valid cabin class.");
  }

  return {
    originLocationCode: search.origin,
    destinationLocationCode: search.destination,
    departureDate: search.departureDate,
    ...(search.returnDate ? { returnDate: search.returnDate } : {}),
    adults,
    travelClass: search.travelClass,
    currencyCode: "USD",
    max: 50,
  };
}

async function getAccessToken() {
  if (!hasAmadeusCredentials()) {
    const error = new Error("Add your Amadeus client ID and secret to the server-side .env file to enable live search.");
    error.status = 503;
    throw error;
  }
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;

  const clientId = process.env.AMADEUS_CLIENT_ID.trim();
  const clientSecret = process.env.AMADEUS_CLIENT_SECRET.trim();
  const response = await fetch(new URL("/v1/security/oauth2/token", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Amadeus authentication failed (HTTP ${response.status}). Check the credentials and API environment.`);
  }
  if (!response.ok || !payload.access_token) {
    const message = payload.error === "invalid_client"
      ? "Amadeus rejected the client ID or secret. Check that they match the selected API environment."
      : `Amadeus authentication failed (HTTP ${response.status}). Check the credentials and API environment.`;
    throw new Error(message);
  }

  cachedToken = payload.access_token;
  tokenExpiresAt = Date.now() + Math.max(0, Number(payload.expires_in) - 60) * 1000;
  return cachedToken;
}

function normalizeOffer(offer, dictionaries) {
  const itineraries = (offer.itineraries || []).map((itinerary) => {
    const segments = (itinerary.segments || []).map((segment) => ({
      from: segment.departure.iataCode,
      to: segment.arrival.iataCode,
      departure: segment.departure.at,
      arrival: segment.arrival.at,
      carrier: segment.carrierCode,
      flightNumber: `${segment.carrierCode}${segment.number}`,
    }));
    return {
      duration: itinerary.duration,
      stops: Math.max(0, segments.length - 1),
      segments,
    };
  });
  const airlineCode = offer.validatingAirlineCodes?.[0] || itineraries[0]?.segments[0]?.carrier;

  return {
    id: offer.id,
    price: Number(offer.price.total),
    currency: offer.price.currency || "USD",
    airlineCode,
    airline: dictionaries.carriers?.[airlineCode] || airlineCode,
    outbound: itineraries[0],
    inbound: itineraries[1] || null,
  };
}

function demoOffers(search) {
  const carriers = [
    { code: "UA", name: "United Airlines" },
    { code: "DL", name: "Delta" },
    { code: "BA", name: "British Airways" },
    { code: "AF", name: "Air France" },
  ];
  const departureHour = [8, 10, 13, 17];
  const durations = ["PT7H20M", "PT8H05M", "PT6H55M", "PT9H15M"];
  const prices = [468, 512, 579, 624];

  return {
    offers: carriers.map((carrier, index) => {
      const departure = new Date(`${search.departureDate}T${String(departureHour[index]).padStart(2, "0")}:15:00Z`).toISOString();
      const arrival = new Date(Date.parse(departure) + (390 + index * 45) * 60_000).toISOString();
      const segments = [{
        from: search.originLocationCode,
        to: search.destinationLocationCode,
        departure,
        arrival,
        carrier: carrier.code,
        flightNumber: `${carrier.code}${120 + index * 37}`,
      }];
      const outbound = {
        duration: durations[index],
        stops: index === 3 ? 1 : 0,
        segments,
      };
      let inbound = null;
      if (search.returnDate) {
        const inboundDeparture = new Date(`${search.returnDate}T${String(15 - index).padStart(2, "0")}:30:00Z`).toISOString();
        const inboundArrival = new Date(Date.parse(inboundDeparture) + (390 + index * 45) * 60_000).toISOString();
        inbound = {
          duration: durations[index],
          stops: index === 3 ? 1 : 0,
          segments: [{
            from: search.destinationLocationCode,
            to: search.originLocationCode,
            departure: inboundDeparture,
            arrival: inboundArrival,
            carrier: carrier.code,
            flightNumber: `${carrier.code}${220 + index * 37}`,
          }],
        };
      }
      return {
        id: `demo-${carrier.code}-${index}`,
        price: prices[index] * Math.max(1, search.adults),
        currency: "USD",
        airlineCode: carrier.code,
        airline: carrier.name,
        outbound,
        inbound,
      };
    }),
    currency: "USD",
    count: 4,
    provider: "Demo",
    dataMode: "demo",
    fetchedAt: new Date().toISOString(),
  };
}

async function searchFlights(search) {
  if (!hasAmadeusCredentials()) {
    return demoOffers(search);
  }
  const token = await getAccessToken();
  const url = new URL("/v2/shopping/flight-offers", baseUrl);
  for (const [key, value] of Object.entries(search)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.errors?.[0]?.detail || "Amadeus could not find fares for this search.");
    error.status = response.status === 400 ? 400 : 502;
    throw error;
  }

  return {
    offers: (payload.data || []).map((offer) => normalizeOffer(offer, payload.dictionaries || {})),
    currency: search.currencyCode,
    count: payload.meta?.count || 0,
    provider: "Amadeus",
    dataMode,
    fetchedAt: new Date().toISOString(),
  };
}

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === "GET" && url.pathname === "/api/status") {
    if (!hasAmadeusCredentials()) {
      sendJson(response, 200, {
        provider: "Demo",
        dataMode: "demo",
        authenticated: false,
        liveSearchReady: false,
        demo: true,
        error: "Demo fares are shown. Add real Amadeus credentials to the server-side .env file for live inventory.",
      });
      return;
    }
    try {
      await getAccessToken();
      sendJson(response, 200, {
        provider: "Amadeus",
        dataMode,
        authenticated: true,
        liveSearchReady: dataMode === "production",
      });
    } catch (error) {
      sendJson(response, error.status || 503, {
        provider: "Amadeus",
        dataMode,
        authenticated: false,
        liveSearchReady: false,
        error: error.message || "Amadeus API is unavailable.",
      });
    }
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/flight-search") {
    let body = "";
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 10_000) {
        sendJson(response, 413, { error: "Search request is too large." });
        return;
      }
    }

    try {
      let parsedBody;
      try {
        parsedBody = JSON.parse(body);
      } catch {
        throw badRequest("Search details must be valid JSON.");
      }
      const search = parseSearch(parsedBody);
      sendJson(response, 200, await searchFlights(search));
    } catch (error) {
      const status = error.status || 502;
      sendJson(response, status, { error: error.message || "Flight search failed. Please try again." });
    }
    return;
  }

  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = normalize(join(root, requestedPath));
  if (!filePath.startsWith(root) || !contentTypes[extname(filePath)]) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(filePath)],
      "X-Content-Type-Options": "nosniff",
    });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

createServer((request, response) => {
  void handleRequest(request, response).catch((error) => {
    console.error("Request failed:", error);
    if (!response.headersSent) sendJson(response, 500, { error: "An unexpected server error occurred." });
  });
}).listen(port, () => {
  console.log(`PutYouOnAFlight is running at http://localhost:${port}`);
});
