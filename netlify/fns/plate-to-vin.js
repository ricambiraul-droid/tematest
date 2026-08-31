// netlify/functions/plate-to-vin.js
//
// Proxy server-side pentru CarAPI /v1/plate-to-vin/{plateNumber}.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Cauta numarul de inmatriculare (nu VIN-ul) si returneaza VIN-ul asociat,
// daca exista in baza de date CarAPI pentru tara respectiva.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_BASE = "https://api.carapi.dev/v1/plate-to-vin/";

const ALLOWED_COUNTRIES = ["PL", "NO", "SK", "SE", "CZ", "US"];

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const q = event.queryStringParameters || {};
  const plateNumber = (q.plate || "").trim();
  const country = (q.country || "").trim().toUpperCase();
  const state = (q.state || "").trim().toUpperCase();

  if (!plateNumber) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul plate (numarul de inmatriculare) este obligatoriu." })
    };
  }

  if (ALLOWED_COUNTRIES.indexOf(country) === -1) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul country trebuie sa fie unul dintre: " + ALLOWED_COUNTRIES.join(", ") + "." })
    };
  }

  if (country === "US" && !/^[A-Z]{2}$/.test(state)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Pentru country=US, parametrul state (cod de 2 litere) este obligatoriu." })
    };
  }

  try {
    const params = new URLSearchParams();
    params.set("token", CARAPI_TOKEN);
    params.set("country", country);
    if (country === "US") params.set("state", state);

    const url = CARAPI_BASE + encodeURIComponent(plateNumber) + "?" + params.toString();
    const res = await fetch(url);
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
