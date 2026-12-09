// SKYCAST — Luxury Dark / Purple Edition
// Developer: Ahmad Muntaja Zubair
// Weather data: Open-Meteo (no API key required for basic use)

const $ = (id) => document.getElementById(id);

const searchForm = $("search-form");
const cityInput = $("city-input");
const searchBtn = $("search-btn");
const locationBtn = $("location-btn");
const unitToggle = $("unit-toggle");
const dashboard = $("weather-dashboard");
const emptyState = $("empty-state");
const statusMessage = $("status-message");
const hourlyGrid = $("hourly-grid");
const dailyGrid = $("daily-grid");

let weatherData = null;
let currentUnit = "C";
let lastLocation = null;

$("current-date").textContent = new Intl.DateTimeFormat("en", {
  weekday: "long", day: "numeric", month: "long", year: "numeric"
}).format(new Date());
$("footer-year").textContent = new Date().getFullYear();

const weatherCodes = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"], 3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Depositing rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"],
  55: ["Dense drizzle", "🌧️"], 56: ["Freezing drizzle", "🌧️"],
  57: ["Heavy freezing drizzle", "🌧️"], 61: ["Light rain", "🌧️"],
  63: ["Moderate rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "❄️"],
  75: ["Heavy snow", "❄️"], 77: ["Snow grains", "❄️"],
  80: ["Rain showers", "🌦️"], 81: ["Moderate showers", "🌧️"],
  82: ["Violent showers", "⛈️"], 85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"], 95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm with hail", "⛈️"], 99: ["Heavy thunderstorm", "⛈️"]
};

function weatherInfo(code) {
  return weatherCodes[code] || ["Conditions unavailable", "🌡️"];
}

function temperature(value) {
  const rounded = currentUnit === "F" ? Math.round(value * 9 / 5 + 32) : Math.round(value);
  return `${rounded}°${currentUnit}`;
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  locationBtn.disabled = isLoading;
  searchBtn.innerHTML = isLoading ? "Loading…" : 'Explore <span>↗</span>';
}

async function searchCity(city) {
  setLoading(true);
  setStatus(`Finding ${city}…`);
  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.search = new URLSearchParams({
      name: city, count: "1", language: "en", format: "json"
    });
    const response = await fetch(url);
    if (!response.ok) throw new Error("City search is temporarily unavailable.");
    const result = await response.json();
    if (!result.results?.length) throw new Error("We couldn't find that city. Check the spelling and try again.");

    const place = result.results[0];
    const location = {
      latitude: place.latitude,
      longitude: place.longitude,
      name: place.name,
      country: [place.admin1, place.country].filter(Boolean).join(", ")
    };
    await loadWeather(location);
  } catch (error) {
    setStatus(error.message || "Something went wrong. Please try again.", true);
  } finally {
    setLoading(false);
  }
}

async function loadWeather(location) {
  setStatus("Gathering the latest conditions…");
  const params = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current: [
      "temperature_2m", "relative_humidity_2m", "apparent_temperature",
      "is_day", "precipitation", "weather_code", "wind_speed_10m",
      "surface_pressure"
    ].join(","),
    hourly: ["temperature_2m", "weather_code"].join(","),
    daily: ["weather_code", "temperature_2m_max", "temperature_2m_min"].join(","),
    timezone: "auto",
    forecast_days: "5"
  });

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error("Weather data is unavailable right now. Please try again shortly.");
  const data = await response.json();
  if (!data.current || !data.hourly || !data.daily) throw new Error("The weather service returned incomplete data.");

  weatherData = data;
  lastLocation = location;
  renderWeather(location, data);
  setStatus(`Conditions updated for ${location.name}.`);
}

function renderWeather(location, data) {
  const current = data.current;
  const info = weatherInfo(current.weather_code);

  $("city-name").textContent = location.name;
  $("country-name").textContent = location.country || "Local weather";
  $("main-icon").textContent = info[1];
  $("temperature").textContent = temperature(current.temperature_2m);
  $("weather-description").textContent = info[0];
  $("feels-like").textContent = temperature(current.apparent_temperature);
  $("humidity").textContent = `${current.relative_humidity_2m}%`;
  $("wind-speed").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  $("pressure").textContent = `${Math.round(current.surface_pressure)} hPa`;
  $("precipitation").textContent = `${current.precipitation} mm`;
  $("day-status").textContent = current.is_day ? "Daytime" : "Nighttime";

  dashboard.hidden = false;
  emptyState.hidden = true;
  renderHourly(data);
  renderDaily(data);
}

function renderHourly(data) {
  hourlyGrid.replaceChildren();
  const { time, temperature_2m, weather_code } = data.hourly;
  let start = time.findIndex((item) => item >= data.current.time);
  if (start < 0) start = 0;

  for (let i = start; i < Math.min(start + 6, time.length); i++) {
    const date = new Date(time[i]);
    const label = date.toLocaleTimeString("en", { hour: "numeric", hour12: true });
    const info = weatherInfo(weather_code[i]);
    const card = document.createElement("article");
    card.className = "hour-card";

    const timeEl = document.createElement("p");
    timeEl.textContent = label;
    const icon = document.createElement("span");
    icon.className = "hour-icon";
    icon.textContent = info[1];
    const temp = document.createElement("h3");
    temp.textContent = temperature(temperature_2m[i]);
    const condition = document.createElement("p");
    condition.className = "hour-condition";
    condition.textContent = info[0];

    card.append(timeEl, icon, temp, condition);
    hourlyGrid.append(card);
  }
}

function renderDaily(data) {
  dailyGrid.replaceChildren();
  const { time, temperature_2m_max, temperature_2m_min, weather_code } = data.daily;

  time.forEach((date, index) => {
    const dayName = new Date(`${date}T12:00:00`).toLocaleDateString("en", { weekday: "short" });
    const info = weatherInfo(weather_code[index]);
    const card = document.createElement("article");
    card.className = "day-card";

    const day = document.createElement("p");
    day.textContent = index === 0 ? "Today" : dayName;
    const icon = document.createElement("span");
    icon.className = "day-icon";
    icon.textContent = info[1];
    const condition = document.createElement("p");
    condition.className = "day-condition";
    condition.textContent = info[0];
    const high = document.createElement("h3");
    high.textContent = temperature(temperature_2m_max[index]);
    const low = document.createElement("p");
    low.className = "min-max";
    low.textContent = `Low ${temperature(temperature_2m_min[index])}`;

    card.append(day, icon, condition, high, low);
    dailyGrid.append(card);
  });
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (!city) {
    setStatus("Enter a city name to get started.", true);
    cityInput.focus();
    return;
  }
  await searchCity(city);
});

unitToggle.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  unitToggle.innerHTML = currentUnit === "C" ? "°C <i>/</i> °F" : "°F <i>/</i> °C";
  if (weatherData && lastLocation) renderWeather(lastLocation, weatherData);
});

locationBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Location is not supported by this browser. Search for a city instead.", true);
    return;
  }

  setLoading(true);
  setStatus("Requesting your location…");
  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const location = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        name: "Your location",
        country: "Local conditions"
      };
      try {
        await loadWeather(location);
      } catch (error) {
        setStatus(error.message, true);
      } finally {
        setLoading(false);
      }
    },
    (error) => {
      const messages = {
        1: "Location permission was denied. You can search for a city instead.",
        2: "Your location is currently unavailable.",
        3: "Location request timed out. Please try again."
      };
      setStatus(messages[error.code] || "Unable to access your location.", true);
      setLoading(false);
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
});

setStatus("Search for a city or use your location to explore the weather.");
