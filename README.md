# Generator or solar? A cost and fume-safety calculator for Lagos

A free, no-login web page that answers two questions for a Lagos household:

1. **What does my petrol generator really cost me each month, and when would solar pay for itself?**
2. **Is my generator placed safely?** Carbon monoxide from generators kills people in their sleep, and nobody in Nigeria keeps a proper count.

Live site: <https://edwagge.github.io/generator-calculator/>

Move a slider and every number updates at once, in the style of Wise's fee calculator. Nothing is sent to a server; all the sums run in your browser.

## How it works

- Enter how many hours a day the generator runs and how much power you use. The page works out litres burned, monthly fuel spend, and the size and price of a solar and battery system that would replace it.
- It shows the break-even point: the month when the solar system has cost less than the petrol would have.
- A short placement check compares your generator position with the 6 m (20 ft) minimum distance from windows, doors and vents.
- A chart shows generator-fume deaths reported in Nigerian news, by state.
- An optional "Get a solar quote" button sends the result to a WhatsApp number. It stays in demo mode until a number is set in `docs/config.js`.

## Assumptions (change them in `docs/app.js`)

| Assumption | Value | Basis |
|---|---|---|
| Petrol price | ₦1,149 per litre | NNPC Lagos pump price, 14 Dec 2026 (Legit.ng) |
| Fuel use | 0.7 litres per kWh | Typical small generator at partial load. Our assumption; yours may be 0.5 to 1.0 |
| Sun hours | 4 per day | Lagos, our assumption |
| System losses | 22% | Cables, heat, inverter. Our assumption |
| Panels | about ₦280 per watt | SolarDecide, Apr 2026 |
| Battery | ₦480,000 for 9.6 kWh lithium | SolarDecide, Apr 2026 |
| Inverter | ₦550,000 to ₦900,000 for 5 kVA | SolarDecide, Apr 2026 |
| Installation | ₦120,000 to ₦200,000 | SolarDecide, Apr 2026 |
| Appliance watts | Small, Standard and Big sizes, editable | Standard follows SolarDecide (Nigeria); Small and Big are our own ranges |
| Safe distance | 6 m (20 ft) | US Consumer Product Safety Commission |

Solar prices come from a single source and vary by roughly 10% between cities. Treat results as a planning estimate, not a quote.

## Petrol prices

The page reads `docs/prices.json`. A GitHub Action (`.github/workflows/prices.yml`) runs `scripts/update_prices.py` every day. It finds the newest NNPC pump-price report on Legit.ng and reads the state prices from it. If it finds nothing usable it keeps the old prices and only moves the "checked" date. This is not a live feed from filling stations; no public feed of that kind exists in Nigeria. People can always type their own price.

## Fume deaths data

`research/generator_fume_deaths_pilot.csv` is a pilot search of Nigerian news, 2024 to mid-2026: nine incidents, with the cause suspected or unconfirmed in four. News misses many deaths, so the true figure is higher. Corrections and additions are welcome through an issue or pull request.

## Files

- `docs/` is the website (with sitemap, robots.txt and a share image) (plain HTML, CSS and JavaScript, no build step). GitHub Pages serves this folder.
- `research/` holds the deaths data.
- `preview/` holds screenshots.

## Run it locally

```
cd docs
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Turn on the WhatsApp quote button

Put a number in international format, without + or spaces, in `docs/config.js`:

```js
window.LEAD_WHATSAPP = "2348012345678";
```
