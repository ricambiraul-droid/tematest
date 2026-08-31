// netlify/functions/vehicle-valuation.js
//
// Proxy server-side pentru CarAPI /v1/vehicle-valuation.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Spre deosebire de vin-decode / stolen-check / mileage-history, acest
// endpoint NU se apeleaza cu un VIN, ci cu make + model + year + country
// (parametri obligatorii la CarAPI), plus optional fuel / kw / mileage.
// In pagina de VIN, aceste valori se pot lua din raspunsul vin-decode
// (specifications.make, specifications.model, registrationDate -> year)
// inainte de a apela acest endpoint.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_VALUATION_URL = "https://api.carapi.dev/v1/vehicle-valuation";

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
  const year = (q.year || "").trim();
  const country = (q.country || "").trim();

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

  if (!/^[A-Z]{2}$/i.test(country)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul country trebuie sa fie un cod ISO 3166-1 alpha-2 (ex: RO, DE, SK)." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("make", make);
  params.set("model", model);
  params.set("year", year);
  params.set("country", country.toUpperCase());

  if (q.fuel) {
    const fuel = q.fuel.trim().toLowerCase();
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

  try {
    const res = await fetch(CARAPI_VALUATION_URL + "?" + params.toString());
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
