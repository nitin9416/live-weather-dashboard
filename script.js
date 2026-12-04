const API_CONFIG = {
  geocodingUrl: "https://geocoding-api.open-meteo.com/v1/search",
  forecastUrl: "https://api.open-meteo.com/v1/forecast"
};

const STORAGE_KEY = "weather_dashboard_last_city";
const DEBOUNCE_MS = 300;

const WEATHER_CODE_MAP = {
  0: { label: "Clear", icon: "sun" },
  1: { label: "Mostly Clear", icon: "sun" },
  2: { label: "Partly Cloudy", icon: "partly-cloudy" },
  3: { label: "Cloudy", icon: "cloud" },
  45: { label: "Fog", icon: "fog" },
  48: { label: "Rime Fog", icon: "fog" },
  51: { label: "Light Drizzle", icon: "rain" },
  53: { label: "Drizzle", icon: "rain" },
  55: { label: "Heavy Drizzle", icon: "rain" },
  56: { label: "Freezing Drizzle", icon: "rain" },
  57: { label: "Freezing Drizzle", icon: "rain" },
  61: { label: "Light Rain", icon: "rain" },
  63: { label: "Rain", icon: "rain" },
  65: { label: "Heavy Rain", icon: "rain" },
  66: { label: "Freezing Rain", icon: "rain" },
  67: { label: "Freezing Rain", icon: "rain" },
  71: { label: "Light Snow", icon: "snow" },
  73: { label: "Snow", icon: "snow" },
  75: { label: "Heavy Snow", icon: "snow" },
  77: { label: "Snow Grains", icon: "snow" },
  80: { label: "Showers", icon: "rain" },
  81: { label: "Showers", icon: "rain" },
  82: { label: "Heavy Showers", icon: "rain" },
  85: { label: "Snow Showers", icon: "snow" },
  86: { label: "Snow Showers", icon: "snow" },
  95: { label: "Thunderstorm", icon: "storm" },
  96: { label: "Thunderstorm", icon: "storm" },
  99: { label: "Thunderstorm", icon: "storm" }
};

const form = document.getElementById("weather-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const inputHint = document.getElementById("input-hint");
const statusEl = document.getElementById("status");
const currentWeatherEl = document.getElementById("current-weather");
const forecastSectionEl = document.getElementById("forecast-section");
const forecastGridEl = document.getElementById("forecast-grid");
const emptyStateEl = document.getElementById("empty-state");
const quickButtons = document.querySelectorAll(".quick-btn[data-city]");

let isLoading = false;
let validationTimer = null;

function describeWeatherCode(code) {
  return WEATHER_CODE_MAP[code] || { label: "Conditions Unavailable", icon: "cloud" };
}

function createWeatherIcon(iconKey) {
  const template = document.getElementById(`icon-${iconKey}`);
  if (!template) {
    return document.createElement("span");
  }
  return template.content.cloneNode(true);
}

function setStatus(message, tone = "idle") {
  statusEl.textContent = message;
  statusEl.className = `status-banner status-banner--${tone}`;
}

function setLoadingState(loading, cityName = "") {
  isLoading = loading;
  searchBtn.disabled = loading;
  quickButtons.forEach((btn) => {
    btn.disabled = loading;
  });
  form.setAttribute("aria-busy", String(loading));

  if (loading) {
    searchBtn.textContent = "Loading...";
    setStatus(`Loading weather for ${cityName}...`, "loading");
  } else {
    searchBtn.textContent = "Get Weather";
  }
}

function validateCityName(rawName) {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { valid: false, message: "Type a city name before searching." };
  }
  if (trimmed.length < 2) {
    return { valid: false, message: "Enter at least 2 characters for the city name." };
  }
  return { valid: true, value: trimmed };
}

async function findCity(name) {
  const url = `${API_CONFIG.geocodingUrl}?count=1&language=en&format=json&name=${encodeURIComponent(name)}`;
  let response;

  try {
    response = await fetch(url);
  } catch {
    throw new Error("Network problem: unable to reach the geocoding service. Check your connection.");
  }

  if (!response.ok) {
    throw new Error("The city search service is not responding right now. Please try again.");
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`City not found for "${name}". Check the spelling and try another city.`);
  }

  const match = data.results[0];
  return {
    name: match.name,
    admin1: match.admin1 || "",
    country: match.country || "",
    lat: match.latitude,
    lon: match.longitude
  };
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: "5",
    timezone: "auto"
  });

  const url = `${API_CONFIG.forecastUrl}?${params.toString()}`;
  let response;

  try {
    response = await fetch(url);
  } catch {
    throw new Error("Network problem: unable to reach the weather forecast service. Check your connection.");
  }

  if (!response.ok) {
    throw new Error("Could not load the weather forecast right now. Please try again.");
  }

  return response.json();
}

function createMetricTile(labelText, valueText) {
  const tile = document.createElement("div");
  tile.className = "metric-tile";

  const label = document.createElement("span");
  label.className = "metric-label";
  label.textContent = labelText;

  const value = document.createElement("span");
  value.className = "metric-value";
  value.textContent = valueText;

  tile.append(label, value);
  return tile;
}

function renderCurrentWeather(city, weather) {
  currentWeatherEl.textContent = "";

  const current = weather.current;
  const units = weather.current_units || {};
  const condition = describeWeatherCode(current.weather_code);

  const locationParts = [city.name, city.admin1, city.country].filter(Boolean);
  const locationText = locationParts.join(", ");

  const grid = document.createElement("div");
  grid.className = "current-grid";

  const primaryCol = document.createElement("div");

  const locationHeading = document.createElement("h2");
  locationHeading.className = "current-location";
  locationHeading.textContent = locationText;

  const updatedText = document.createElement("p");
  updatedText.className = "current-updated";
  const observedDate = new Date(current.time);
  const formattedObserved = Number.isNaN(observedDate.getTime())
    ? "Current conditions"
    : `Observed ${observedDate.toLocaleString(undefined, {
        weekday: "short",
        hour: "numeric",
        minute: "2-digit"
      })}`;
  updatedText.textContent = formattedObserved;

  const tempRow = document.createElement("div");
  tempRow.className = "current-temp-row";

  const iconBadge = document.createElement("div");
  iconBadge.className = "weather-icon-badge";
  iconBadge.appendChild(createWeatherIcon(condition.icon));

  const tempValue = document.createElement("span");
  tempValue.className = "current-temp";
  tempValue.textContent = `${Math.round(current.temperature_2m)}${units.temperature_2m || "°C"}`;

  const conditionText = document.createElement("span");
  conditionText.className = "current-condition";
  conditionText.textContent = condition.label;

  tempRow.append(iconBadge, tempValue, conditionText);
  primaryCol.append(locationHeading, updatedText, tempRow);

  const metricsCol = document.createElement("div");
  metricsCol.className = "current-metrics";

  const feelsUnit = units.apparent_temperature || "°C";
  const humidityUnit = units.relative_humidity_2m || "%";
  const windUnit = units.wind_speed_10m || "km/h";

  const todayHigh = weather.daily?.temperature_2m_max?.[0];
  const todayLow = weather.daily?.temperature_2m_min?.[0];
  const rangeText =
    typeof todayHigh === "number" && typeof todayLow === "number"
      ? `${Math.round(todayHigh)}° / ${Math.round(todayLow)}°`
      : "Unavailable";

  metricsCol.append(
    createMetricTile("Feels like", `${Math.round(current.apparent_temperature)}${feelsUnit}`),
    createMetricTile("Humidity", `${Math.round(current.relative_humidity_2m)}${humidityUnit}`),
    createMetricTile("Wind speed", `${Math.round(current.wind_speed_10m)} ${windUnit}`),
    createMetricTile("Today high / low", rangeText)
  );

  grid.append(primaryCol, metricsCol);
  currentWeatherEl.appendChild(grid);
  currentWeatherEl.hidden = false;
}

function renderForecast(weather) {
  forecastGridEl.textContent = "";

  const daily = weather.daily;
  if (!daily || !Array.isArray(daily.time)) {
    forecastSectionEl.hidden = true;
    return;
  }

  daily.time.forEach((dateStr, index) => {
    const card = document.createElement("article");
    card.className = "forecast-card";

    const parsedDate = new Date(`${dateStr}T00:00:00`);
    const dateHeading = document.createElement("h3");
    dateHeading.className = "forecast-date";
    dateHeading.textContent =
      index === 0
        ? "Today"
        : parsedDate.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric"
          });

    const dayCode = daily.weather_code ? daily.weather_code[index] : undefined;
    const condition = describeWeatherCode(dayCode);

    const iconRow = document.createElement("div");
    iconRow.className = "forecast-icon-row";

    const iconBox = document.createElement("div");
    iconBox.className = "forecast-icon";
    iconBox.appendChild(createWeatherIcon(condition.icon));

    const label = document.createElement("span");
    label.className = "forecast-condition";
    label.textContent = condition.label;

    iconRow.append(iconBox, label);

    const temps = document.createElement("p");
    temps.className = "forecast-temps";

    const maxSpan = document.createElement("span");
    maxSpan.className = "temp-max";
    maxSpan.textContent = `High ${Math.round(daily.temperature_2m_max[index])}°`;

    const minSpan = document.createElement("span");
    minSpan.className = "temp-min";
    minSpan.textContent = `Low ${Math.round(daily.temperature_2m_min[index])}°`;

    temps.append(maxSpan, minSpan);
    card.append(dateHeading, iconRow, temps);
    forecastGridEl.appendChild(card);
  });

  forecastSectionEl.hidden = false;
}

async function loadWeatherForCity(rawName) {
  if (isLoading) return;

  const validation = validateCityName(rawName);
  if (!validation.valid) {
    cityInput.setAttribute("aria-invalid", "true");
    setStatus(validation.message, "error");
    cityInput.focus();
    return;
  }

  cityInput.removeAttribute("aria-invalid");
  setLoadingState(true, validation.value);

  try {
    const city = await findCity(validation.value);
    const weather = await getWeather(city.lat, city.lon);

    renderCurrentWeather(city, weather);
    renderForecast(weather);
    emptyStateEl.hidden = true;

    try {
      localStorage.setItem(STORAGE_KEY, city.name);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }

    setStatus(`Showing live weather for ${city.name}, ${city.country}.`, "success");
  } catch (error) {
    setStatus(error.message || "Something went wrong while loading weather data.", "error");
  } finally {
    setLoadingState(false);
  }
}

// Debounced client-side input validation (does not call the API on keystrokes)
cityInput.addEventListener("input", () => {
  clearTimeout(validationTimer);
  validationTimer = setTimeout(() => {
    const value = cityInput.value.trim();
    if (!value) {
      cityInput.removeAttribute("aria-invalid");
      inputHint.textContent = "Enter at least 2 characters, then press Enter or click Get Weather.";
      return;
    }
    if (value.length < 2) {
      cityInput.setAttribute("aria-invalid", "true");
      inputHint.textContent = "Keep typing: enter at least 2 characters.";
    } else {
      cityInput.removeAttribute("aria-invalid");
      inputHint.textContent = "Press Enter or click Get Weather to fetch live conditions.";
    }
  }, DEBOUNCE_MS);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  loadWeatherForCity(cityInput.value);
});

quickButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const city = btn.dataset.city || "";
    cityInput.value = city;
    cityInput.removeAttribute("aria-invalid");
    loadWeatherForCity(city);
  });
});

window.addEventListener("DOMContentLoaded", () => {
  let savedCity = "";
  try {
    savedCity = localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    savedCity = "";
  }

  if (savedCity) {
    cityInput.value = savedCity;
    loadWeatherForCity(savedCity);
  }
});
