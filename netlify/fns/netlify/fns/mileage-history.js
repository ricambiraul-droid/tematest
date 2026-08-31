// netlify/functions/mileage-history.js
//
// Proxy server-side pentru CarAPI /v1/mileage-history/{vin}.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_BASE = "https://api.carapi.dev/v1/mileage-history/";

function isValidVinFormat(vin) {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(vin || "");
}

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const vin = (event.queryStringParameters && event.queryStringParameters.vin || "").trim().toUpperCase();

  if (!isValidVinFormat(vin)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "VIN invalid: trebuie sa aiba exact 17 caractere alfanumerice (fara literele I, O, Q)." })
    };
  }

  try {
    const url = CARAPI_BASE + encodeURIComponent(vin) + "?token=" + encodeURIComponent(CARAPI_TOKEN);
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
