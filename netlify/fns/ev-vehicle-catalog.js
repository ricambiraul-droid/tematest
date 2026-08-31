// netlify/functions/ev-vehicle-catalog.js
//
// Proxy server-side pentru CarAPI /v1/ev-vehicles.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Returneaza catalogul de masini electrice (baterie, consum, porturi de
// incarcare). Rezultatele din acest endpoint (campul "id") se pot folosi
// ca "vehicleId" la ev-route-planner.js.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_URL = "https://api.carapi.dev/v1/ev-vehicles";

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const q = event.queryStringParameters || {};
  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);

  if (q.brand) {
    params.set("brand", String(q.brand).trim().slice(0, 100));
  }

  if (q.q) {
    params.set("q", String(q.q).trim().slice(0, 100));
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
