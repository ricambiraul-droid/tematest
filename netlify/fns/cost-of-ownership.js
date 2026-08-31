// netlify/functions/cost-of-ownership.js
//
// Proxy server-side pentru CarAPI /v1/cost-of-ownership.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Nu se apeleaza cu un VIN, ci cu make + model + year + country
// (obligatorii). Tari suportate conform documentatiei CarAPI: CZ, SK, PL, US
// (Romania NU e in aceasta lista).

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_URL = "https://api.carapi.dev/v1/cost-of-ownership";

const ALLOWED_COUNTRIES = ["CZ", "SK", "PL", "US"];
const ALLOWED_FUELS = ["petrol", "diesel", "electric", "hybrid", "phev", "lpg"];
const ALLOWED_CURRENCIES = ["EUR", "CZK", "PLN", "USD"];

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const q = event.queryStringParameters || {};
  const make = (q.make || "").trim();
  const model = (q.model || "").trim();
  const year = (q.year || "").trim();
  const country = (q.country || "").trim().toUpperCase();

  const missing = [];
  if (!make) missing.push("make");
  if (!model) missing.push("model");
  if (!year) missing.push("year");
  if (!country) missing.push("country");

  if (missing.length) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Lipsesc parametri obligatorii: " + missing.join(", ") + "." })
    };
  }

  if (!/^\d{4}$/.test(year)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul year trebuie sa fie un an cu 4 cifre." })
    };
  }

  if (ALLOWED_COUNTRIES.indexOf(country) === -1) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul country trebuie sa fie unul dintre: " + ALLOWED_COUNTRIES.join(", ") + " (Romania nu e inca suportata de acest endpoint)." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("make", make);
  params.set("model", model);
  params.set("year", year);
  params.set("country", country);

  if (q.fuel) {
    const fuel = String(q.fuel).trim().toLowerCase();
    if (ALLOWED_FUELS.indexOf(fuel) === -1) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul fuel trebuie sa fie unul dintre: " + ALLOWED_FUELS.join(", ") + "." })
      };
    }
    params.set("fuel", fuel);
  }

  if (q.kw) {
    const kw = Number(q.kw);
    if (!Number.isFinite(kw) || kw < 1 || kw > 2000) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul kw trebuie sa fie un numar intre 1 si 2000." })
      };
    }
    params.set("kw", String(kw));
  }

  if (q.kmPerYear) {
    const kmPerYear = Number(q.kmPerYear);
    if (!Number.isFinite(kmPerYear) || kmPerYear < 1000 || kmPerYear > 200000) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul kmPerYear trebuie sa fie un numar intre 1.000 si 200.000." })
      };
    }
    params.set("kmPerYear", String(kmPerYear));
  }

  if (q.years) {
    const years = Number(q.years);
    if (!Number.isFinite(years) || years < 1 || years > 15) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul years trebuie sa fie un numar intreg intre 1 si 15." })
      };
    }
    params.set("years", String(years));
  }

  if (q.currency) {
    const currency = String(q.currency).trim().toUpperCase();
    if (ALLOWED_CURRENCIES.indexOf(currency) === -1) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul currency trebuie sa fie unul dintre: " + ALLOWED_CURRENCIES.join(", ") + "." })
      };
    }
    params.set("currency", currency);
  }

  try {
    const res = await fetch(CARAPI_URL + "?" + params.toString());
    const text = await res.text();

    return {
      statusCode: res.status,
      headers: { "Content-Type": "application/json" },
      body: text
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Nu am putut contacta CarAPI din functia server.", detail: String(err && err.message || err) })
    };
  }
};
