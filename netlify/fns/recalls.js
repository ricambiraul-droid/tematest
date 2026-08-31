// netlify/functions/recalls.js
//
// Proxy server-side pentru CarAPI /v1/recalls.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Nu se apeleaza cu un VIN, ci cu make + model + modelYear (parametri
// obligatorii la CarAPI). In pagina de VIN, aceste valori se pot lua din
// raspunsul vin-decode (specifications.make, specifications.model,
// registrationDate -> an).

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_RECALLS_URL = "https://api.carapi.dev/v1/recalls";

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
  const modelYear = (q.modelYear || "").trim();

  const missing = [];
  if (!make) missing.push("make");
  if (!model) missing.push("model");
  if (!modelYear) missing.push("modelYear");

  if (missing.length) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Lipsesc parametri obligatorii: " + missing.join(", ") + "." })
    };
  }

  if (!/^\d{4}$/.test(modelYear)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul modelYear trebuie sa fie un an cu 4 cifre." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("make", make);
  params.set("model", model);
  params.set("modelYear", modelYear);

  try {
    const res = await fetch(CARAPI_RECALLS_URL + "?" + params.toString());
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
