# QOZON Customer App

React + Vite frontend prototype for the QOZON food ordering ecosystem.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Included features

- Home, menu, product details, cart, checkout, payment demo, tracking, order history, profile and address pages.
- React Router navigation.
- Cart and demo order persistence with localStorage.
- Demo Click / Payme payment flow (no real transactions).
- Browser geolocation request with manual address fallback.
- Responsive mobile-first layout.

## Important notes

- All data is mock data stored in the browser.
- Map panels are visual placeholders; no map provider or geocoding API is connected.
- Delivery distance and fee are demo values, not live route calculations.
- Payment screens are simulations only. Do not enter real card details.
- This project is a frontend prototype and is not connected to Django yet.
