// netlify/functions/license-plate-ocr.js
//
// Proxy server-side pentru CarAPI POST /v1/extract-plate.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Aceasta functie primeste o poza (base64) cu numarul de inmatriculare si
// extrage automat textul placutei. Se apeleaza cu POST, nu cu GET ca
// celelalte functii.
//
// Corpul cererii asteptat (JSON): { "image": "<base64 sau data URL>", "country": "ro" (optional) }
// Limita CarAPI: 15 MB per imagine.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_URL = "https://api.carapi.dev/v1/extract-plate";
const MAX_BODY_LENGTH = 16 * 1024 * 1024; // ~16MB, putin peste limita CarAPI de 15MB

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Aceasta functie accepta doar cereri POST." })
    };
  }

  if (!event.body || event.body.length > MAX_BODY_LENGTH) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Corpul cererii lipseste sau depaseste 15MB." })
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body);
  } catch (err) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Corpul cererii trebuie sa fie JSON valid." })
    };
  }

  if (!payload || !payload.image || typeof payload.image !== "string") {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Lipseste campul image (imagine codificata base64)." })
    };
  }

  const forwardBody = { image: payload.image };
  if (payload.country && typeof payload.country === "string") {
    forwardBody.country = payload.country.trim().toLowerCase();
  }

  try {
    const url = CARAPI_URL + "?token=" + encodeURIComponent(CARAPI_TOKEN);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(forwardBody)
    });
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
