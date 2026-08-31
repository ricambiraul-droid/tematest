// netlify/functions/time-to-sell.js
//
// Proxy server-side pentru CarAPI /v1/time-to-sell.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Nu se apeleaza cu un VIN, ci cu make + model + country (obligatorii),
// plus optional year / kw / mileage / fuel. Tari suportate conform
// documentatiei CarAPI: CZ, SK, PL, UK, US, DE, NL, NO, IT, BE, ES, AT, FR
// (Romania NU e in aceasta lista).

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_URL = "https://api.carapi.dev/v1/time-to-sell";

const ALLOWED_COUNTRIES = ["CZ", "SK", "PL", "UK", "US", "DE", "NL", "NO", "IT", "BE", "ES", "AT", "FR"];
const ALLOWED_FUELS = ["petrol", "diesel", "electric", "hybrid", "lpg", "cng", "hydrogen"];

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
  const country = (q.country || "").trim().toUpperCase();

  const missing = [];
  if (!make) missing.push("make");
  if (!model) missing.push("model");
  if (!country) missing.push("country");

  if (missing.length) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Lipsesc parametri obligatorii: " + missing.join(", ") + "." })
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
  params.set("country", country);

  if (q.year) {
    if (!/^\d{4}$/.test(String(q.year).trim())) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul year trebuie sa fie un an cu 4 cifre." })
      };
    }
    params.set("year", String(q.year).trim());
  }

  if (q.kw) {
    const kw = Number(q.kw);
    if (!Number.isFinite(kw) || kw < 0 || kw > 2000) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul kw trebuie sa fie un numar intre 0 si 2000." })
      };
    }
    params.set("kw", String(kw));
  }

  if (q.mileage) {
    const mileage = Number(q.mileage);
    if (!Number.isFinite(mileage) || mileage < 0 || mileage > 1000000) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul mileage trebuie sa fie un numar intre 0 si 1.000.000 (km)." })
      };
    }
    params.set("mileage", String(mileage));
  }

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
