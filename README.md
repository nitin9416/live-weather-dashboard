# Live Weather Dashboard with Fetch API

A responsive weather dashboard that searches any city using the Open-Meteo Geocoding and Forecast APIs (`fetch` + `async/await`) and displays current conditions alongside a 5-day forecast.

## Features

- **Real-Time City Search:** Queries the Open-Meteo Geocoding API (`encodeURIComponent` encoded) and Forecast API with no API key required.
- **Current Weather & 5-Day Forecast:** Shows current temperature, feels-like temperature, humidity, wind speed, today's high/low, and a 5-day outlook formatted with `toLocaleDateString`.
- **Emoji-Free Weather Codes & SVG Icons:** Maps WMO weather codes to clear labels (`Clear`, `Partly Cloudy`, `Cloudy`, `Fog`, `Rain`, `Snow`, `Thunderstorm`) and inline SVG icons cloned from HTML `<template>` elements.
- **Debounced Input Validation & Safe Rendering:** Validates input with debounced feedback without calling the API on every keystroke, and renders all city and forecast text with `textContent`.
- **State Handling & Persistence:** Supports empty, loading (disabling buttons while fetching), error, and success states, and remembers the last searched city in `localStorage`.

## Error Handling Notes

- **Empty or too-short input:** Checked before making any network request (`validateCityName`) and displays a clear inline message without hitting the API.
- **HTTP errors (`!response.ok`):** Both `findCity` and `getWeather` verify `response.ok` before calling `response.json()`, throwing user-friendly messages if either service returns a non-2xx status.
- **Unknown cities:** Checks `data.results` length from the geocoding response and displays a `"City not found"` message suggesting a spelling check.
- **Network failures:** Wraps `fetch()` in `try/catch` to catch offline/connection errors and inform the user with a `"Network problem"` banner while re-enabling the search button in `finally`.

## Project Structure

```text
live-weather-dashboard/
├── index.html
├── styles.css
├── script.js
├── .gitignore
└── README.md
```

## Running Locally

1. Open the folder in VS Code.
2. Serve `index.html` using the **Live Server** extension (or any local HTTP server).

## Uploading to GitHub

1. Create a new repository on GitHub (for example, `live-weather-dashboard`).
2. Run inside this folder:

```bash
git init
git add .
git commit -m "Initial commit: live weather dashboard"
git branch -M main
git remote add origin https://github.com/<your-username>/live-weather-dashboard.git
git push -u origin main
```

3. Enable **GitHub Pages** under **Settings > Pages** (`Deploy from a branch` -> `main` -> `/(root)`) to get your live app link.
