const form = document.querySelector("#search-form");
const resultList = document.querySelector("#flight-list");
const resultCount = document.querySelector("#result-count");
const resultStatus = document.querySelector("#results-status");
const apiStatus = document.querySelector("#api-status");
const apiStatusLabel = document.querySelector("#api-status-label");
const maxPrice = document.querySelector("#max-price");
const maxPriceLabel = document.querySelector("#max-price-label");
const airlineFilters = document.querySelector("#airline-filters");
const sortSelect = document.querySelector("#sort-select");
const tripOptions = document.querySelectorAll(".trip-option");
const returnField = form.elements.returnDate;
let offers = [];
let currentCurrency = "USD";
let tripType = "roundtrip";

const airportCities = {
  JFK: "New York",
  LHR: "London",
  LAX: "Los Angeles",
  SFO: "San Francisco",
  ORD: "Chicago",
  ATL: "Atlanta",
  DFW: "Dallas",
  MIA: "Miami",
  SEA: "Seattle",
  BOS: "Boston",
  CDG: "Paris",
  AMS: "Amsterdam",
  FRA: "Frankfurt",
  NRT: "Tokyo",
  HND: "Tokyo",
  SIN: "Singapore",
  DXB: "Dubai",
};

function demoOffers(search) {
  const carriers = [
    { code: "UA", name: "United Airlines" },
    { code: "DL", name: "Delta" },
    { code: "BA", name: "British Airways" },
    { code: "AF", name: "Air France" },
  ];
  const departureHours = [8, 10, 13, 17];
  const durations = ["PT7H20M", "PT8H05M", "PT6H55M", "PT9H15M"];
  const prices = [468, 512, 579, 624];
  const adults = Number(search.adults) || 1;

  return {
    offers: carriers.map((carrier, index) => {
      const departure = new Date(`${search.departureDate}T${String(departureHours[index]).padStart(2, "0")}:15:00Z`).toISOString();
      const arrival = new Date(Date.parse(departure) + (390 + index * 45) * 60_000).toISOString();
      const outbound = {
        duration: durations[index],
        stops: index === 3 ? 1 : 0,
        segments: [{
          from: search.origin,
          to: search.destination,
          departure,
          arrival,
          carrier: carrier.code,
          flightNumber: `${carrier.code}${120 + index * 37}`,
        }],
      };
      let inbound = null;
      if (search.returnDate) {
        const inboundDeparture = new Date(`${search.returnDate}T${String(15 - index).padStart(2, "0")}:30:00Z`).toISOString();
        const inboundArrival = new Date(Date.parse(inboundDeparture) + (390 + index * 45) * 60_000).toISOString();
        inbound = {
          duration: durations[index],
          stops: index === 3 ? 1 : 0,
          segments: [{
            from: search.destination,
            to: search.origin,
            departure: inboundDeparture,
            arrival: inboundArrival,
            carrier: carrier.code,
            flightNumber: `${carrier.code}${220 + index * 37}`,
          }],
        };
      }
      return {
        id: `demo-${carrier.code}-${index}`,
        price: prices[index] * adults,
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

function isStaticDemoHost() {
  return window.location.hostname.endsWith(".github.io");
}

async function updateApiStatus() {
  if (isStaticDemoHost()) {
    apiStatus.classList.remove("status-live", "status-test", "status-offline");
    apiStatus.classList.add("status-demo");
    apiStatusLabel.textContent = "DEMO FARES";
    resultStatus.textContent = "Demo inventory is active—not live fares.";
    return;
  }

  try {
    const response = await fetch("/api/status", { cache: "no-store" });
    const status = await response.json();
    apiStatus.classList.remove("status-live", "status-test", "status-demo", "status-offline");
    if (status.liveSearchReady) {
      apiStatus.classList.add("status-live");
      apiStatusLabel.textContent = "LIVE API READY";
      resultStatus.innerHTML = '<span class="status-spark">✳</span> Amadeus production API is ready for live fares';
    } else if (status.demo) {
      apiStatus.classList.add("status-demo");
      apiStatusLabel.textContent = "DEMO FARES";
      resultStatus.textContent = "Demo inventory is active—not live fares.";
    } else if (status.authenticated) {
      apiStatus.classList.add("status-test");
      apiStatusLabel.textContent = "TEST DATA";
      resultStatus.textContent = "Amadeus test inventory is active—not live fares.";
    } else {
      apiStatus.classList.add("status-offline");
      apiStatusLabel.textContent = status.dataMode === "test" ? "TEST API OFFLINE" : "SETUP REQUIRED";
      resultStatus.textContent = status.error || "Amadeus API is not ready.";
    }
  } catch {
    apiStatus.classList.remove("status-live", "status-test", "status-demo");
    apiStatus.classList.add("status-offline");
    apiStatusLabel.textContent = "API UNAVAILABLE";
    resultStatus.textContent = "Could not check Amadeus API status.";
  }
}

void updateApiStatus();

function localDate(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

form.elements.departureDate.min = localDate(0);
form.elements.departureDate.value = localDate(30);
returnField.min = localDate(0);
returnField.value = localDate(37);
returnField.required = true;

tripOptions.forEach((button) => {
  button.addEventListener("click", () => {
    tripType = button.dataset.trip;
    tripOptions.forEach((option) => {
      const active = option === button;
      option.classList.toggle("is-active", active);
      option.setAttribute("aria-pressed", String(active));
    });
    returnField.closest(".return-field").hidden = tripType === "oneway";
    returnField.required = tripType === "roundtrip";
  });
});

form.elements.departureDate.addEventListener("change", () => {
  returnField.min = form.elements.departureDate.value;
  if (returnField.value && returnField.value < returnField.min) {
    returnField.value = returnField.min;
  }
});

document.querySelector("#swap-airports").addEventListener("click", () => {
  const origin = form.elements.origin;
  const destination = form.elements.destination;
  [origin.value, destination.value] = [destination.value, origin.value];
  origin.dispatchEvent(new Event("input"));
  destination.dispatchEvent(new Event("input"));
  updateAirportCities();
});

form.querySelectorAll('input[name="origin"], input[name="destination"]').forEach((input) => {
  input.addEventListener("input", () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
    updateAirportCities();
  });
});

function updateAirportCities() {
  const origin = form.elements.origin.value;
  const destination = form.elements.destination.value;
  form.querySelector('[name="origin"]').closest(".location-field").querySelector(".field-city").textContent =
    airportCities[origin] || origin || "Airport";
  form.querySelector('[name="destination"]').closest(".location-field").querySelector(".field-city").textContent =
    airportCities[destination] || destination || "Airport";
}

function money(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currentCurrency,
    maximumFractionDigits: 0,
  }).format(value);
}

function durationLabel(duration = "") {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return "—";
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  return `${hours}h${minutes ? ` ${minutes}m` : ""}`;
}

function timeLabel(value = "") {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function itineraryStops(itinerary) {
  const count = itinerary?.stops || 0;
  return count === 0 ? "Nonstop" : `${count} ${count === 1 ? "stop" : "stops"}`;
}

function renderAirlineFilters() {
  const airlines = [...new Map(offers.map((offer) => [offer.airlineCode, offer.airline])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]));
  airlineFilters.replaceChildren();
  if (!airlines.length) {
    airlineFilters.innerHTML = '<span class="filter-placeholder">No airlines found</span>';
    return;
  }

  airlines.forEach(([code, name]) => {
    const label = document.createElement("label");
    label.className = "check-row";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "airline";
    input.value = code;
    const check = document.createElement("span");
    check.className = "custom-check";
    const labelText = document.createElement("span");
    labelText.textContent = name;
    label.append(input, check, labelText);
    airlineFilters.append(label);
  });
  airlineFilters.querySelectorAll('input[name="airline"]').forEach((input) => {
    input.addEventListener("change", renderOffers);
  });
}

function activeOffers() {
  const priceLimit = Number(maxPrice.value);
  const selectedStops = [...document.querySelectorAll('input[name="stops"]:checked')].map((input) => Number(input.value));
  const selectedAirlines = [...document.querySelectorAll('input[name="airline"]:checked')].map((input) => input.value);
  return offers.filter((offer) => {
    const stops = offer.outbound?.stops || 0;
    const matchesStops = selectedStops.length === 0
      || selectedStops.some((value) => value === 2 ? stops >= 2 : stops === value);
    return offer.price <= priceLimit
      && matchesStops
      && (!selectedAirlines.length || selectedAirlines.includes(offer.airlineCode));
  }).sort((a, b) => {
    if (sortSelect.value === "duration") {
      const durationMinutes = (duration = "") => {
        const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
        return match ? Number(match[1] || 0) * 60 + Number(match[2] || 0) : Number.MAX_SAFE_INTEGER;
      };
      return durationMinutes(a.outbound?.duration) - durationMinutes(b.outbound?.duration);
    }
    if (sortSelect.value === "departure") {
      return (a.outbound?.segments[0]?.departure || "").localeCompare(b.outbound?.segments[0]?.departure || "");
    }
    return a.price - b.price;
  });
}

function flightCard(offer, isLowest) {
  const departure = offer.outbound?.segments[0];
  const arrival = offer.outbound?.segments.at(-1);
  const wrap = document.createElement("article");
  wrap.className = "flight-card-wrap";
  wrap.innerHTML = `
    ${isLowest ? '<span class="deal-ribbon">✳ &nbsp;LOWEST FARE</span>' : ""}
    <div class="flight-card${isLowest ? " lowest-card" : ""}">
      <div class="airline-identity">
        <span class="airline-avatar"></span>
        <div><div class="airline-name"></div><div class="airline-code"></div></div>
      </div>
      <div class="route-visual">
        <div class="route-point"><strong></strong><small></small></div>
        <div class="route-line"><span class="route-duration">${durationLabel(offer.outbound?.duration)}</span></div>
        <div class="route-point"><strong></strong><small></small></div>
      </div>
      <div class="route-meta"><span>${itineraryStops(offer.outbound)}</span><br>${offer.inbound ? "Round trip" : "One way"}</div>
      <div class="price-block"><strong class="price-amount"></strong><span class="price-caption">total · all travelers</span>${isLowest ? '<span class="fare-badge">BEST PRICE</span>' : ""}</div>
      <div class="card-action"><button class="details-action" type="button">Flight details <span>↓</span></button></div>
    </div>`;
  const points = wrap.querySelectorAll(".route-point");
  wrap.querySelector(".airline-avatar").textContent = offer.airlineCode || "✈";
  wrap.querySelector(".airline-code").textContent = offer.airlineCode || "";
  wrap.querySelector(".airline-name").textContent = offer.airline || "Airline";
  points[0].querySelector("strong").textContent = departure?.from || "—";
  points[0].querySelector("small").textContent = timeLabel(departure?.departure);
  points[1].querySelector("strong").textContent = arrival?.to || "—";
  points[1].querySelector("small").textContent = timeLabel(arrival?.arrival);
  wrap.querySelector(".price-amount").textContent = money(offer.price);
  wrap.querySelector(".details-action").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const details = wrap.querySelector(".details-content");
    if (details) {
      details.remove();
      button.innerHTML = 'Flight details <span>↓</span>';
      return;
    }
    const content = document.createElement("div");
    content.className = "details-content";
    content.style.cssText = "padding:12px 18px;background:#fff;border:1px solid #e6eae5;border-top:0;border-radius:0 0 6px 6px;color:#77847c;font-size:10px;line-height:1.8";
    const legs = [offer.outbound, offer.inbound].filter(Boolean).map((itinerary, index) => {
      const first = itinerary.segments[0];
      const last = itinerary.segments.at(-1);
      return `${index ? "Return" : "Outbound"}: ${first?.from} ${timeLabel(first?.departure)} → ${last?.to} ${timeLabel(last?.arrival)} · ${itineraryStops(itinerary)} · ${durationLabel(itinerary.duration)}`;
    });
    content.textContent = legs.join("  |  ");
    wrap.append(content);
    button.innerHTML = 'Flight details <span>↑</span>';
  });
  return wrap;
}

function renderOffers() {
  const visible = activeOffers();
  resultCount.textContent = `${visible.length} ${visible.length === 1 ? "flight" : "flights"} found`;
  resultList.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = "<h3>No fares match those filters.</h3><p>Try adjusting your price, stop, or airline filters.</p>";
    resultList.append(empty);
    return;
  }
  visible.forEach((offer, index) => resultList.append(flightCard(offer, index === 0 && sortSelect.value === "price")));
}

function setFiltersEnabled(enabled) {
  maxPrice.disabled = !enabled;
  document.querySelectorAll('input[name="stops"]').forEach((input) => { input.disabled = !enabled; });
  sortSelect.disabled = !enabled;
}

maxPrice.addEventListener("input", () => {
  maxPriceLabel.textContent = maxPrice.value === maxPrice.max ? "Any" : `$${Number(maxPrice.value).toLocaleString()} max`;
  renderOffers();
});
document.querySelectorAll('input[name="stops"]').forEach((input) => input.addEventListener("change", renderOffers));
sortSelect.addEventListener("change", renderOffers);
document.querySelector("#clear-filters").addEventListener("click", () => {
  maxPrice.value = maxPrice.max;
  maxPriceLabel.textContent = "Any";
  document.querySelectorAll('input[name="stops"], input[name="airline"]').forEach((input) => { input.checked = false; });
  sortSelect.value = "price";
  renderOffers();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = form.querySelector(".search-button");
  const formData = new FormData(form);
  const search = Object.fromEntries(formData.entries());
  if (tripType === "oneway") delete search.returnDate;
  search.origin = search.origin.toUpperCase();
  search.destination = search.destination.toUpperCase();

  submitButton.disabled = true;
  submitButton.querySelector("span:first-child").textContent = "Searching...";
  const staticDemo = isStaticDemoHost();
  resultStatus.innerHTML = staticDemo
    ? '<span class="loading-spinner" style="width:12px;height:12px;margin:0;border-width:1px"></span> Preparing demo fares'
    : '<span class="loading-spinner" style="width:12px;height:12px;margin:0;border-width:1px"></span> Checking live fares';
  resultCount.textContent = staticDemo
    ? "Preparing demo flight options..."
    : "Comparing live fares across airlines...";
  resultList.innerHTML = '<div class="loading-state"><span class="loading-spinner"></span>Finding the fares worth getting out of bed for...</div>';
  setFiltersEnabled(false);

  try {
    let payload;
    if (isStaticDemoHost()) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      payload = demoOffers(search);
    } else {
      const response = await fetch("/api/flight-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(search),
      });
      payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Flight search failed. Please try again.");
    }
    offers = payload.offers;
    currentCurrency = payload.currency;
    maxPrice.value = maxPrice.max;
    maxPriceLabel.textContent = "Any";
    document.querySelectorAll('input[name="stops"]').forEach((input) => { input.checked = false; });
    sortSelect.value = "price";
    renderAirlineFilters();
    setFiltersEnabled(offers.length > 0);
    maxPrice.disabled = offers.length === 0;
    if (payload.dataMode === "production") {
      apiStatus.classList.remove("status-test", "status-offline");
      apiStatus.classList.add("status-live");
      apiStatusLabel.textContent = "LIVE RESULTS";
      resultStatus.innerHTML = `<span class="status-spark">✳</span> ${offers.length ? "Production fares received just now" : "No production fares found for these dates"}`;
    } else if (payload.dataMode === "demo") {
      apiStatus.classList.remove("status-live", "status-test", "status-offline");
      apiStatus.classList.add("status-demo");
      apiStatusLabel.textContent = "DEMO RESULTS";
      resultStatus.textContent = "Demo fares shown—not live inventory.";
    } else {
      apiStatus.classList.remove("status-live", "status-offline");
      apiStatus.classList.add("status-test");
      apiStatusLabel.textContent = "TEST DATA";
      resultStatus.textContent = "Test inventory returned—not live fares.";
    }
    if (offers.length) {
      const maximum = Math.max(100, Math.ceil(Math.max(...offers.map((offer) => offer.price)) / 50) * 50);
      maxPrice.max = String(maximum);
      maxPrice.value = String(maximum);
      renderOffers();
    } else {
      resultCount.textContent = "No flights found for this route and date.";
      resultList.innerHTML = '<div class="empty-state"><h3>No flights found just yet.</h3><p>Try a nearby date or another airport. Sometimes the best trips take a little flexibility.</p></div>';
    }
  } catch (error) {
    offers = [];
    resultCount.textContent = "We couldn’t complete that search.";
    resultStatus.innerHTML = '<span class="status-spark">✳</span> Search needs a quick check';
    const message = document.createElement("div");
    message.className = "error-state";
    const title = document.createElement("strong");
    title.textContent = "Live fares aren’t available right now.";
    const explanation = document.createElement("p");
    explanation.textContent = error.message;
    message.append(title, explanation);
    resultList.replaceChildren(message);
    setFiltersEnabled(false);
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector("span:first-child").textContent = "Search flights";
  }
});
