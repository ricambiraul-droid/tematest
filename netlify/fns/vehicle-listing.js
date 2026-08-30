// netlify/functions/vehicle-listing.js
// netlify/functions/vehicle-listing.js
//
// Proxy server-side pentru CarAPI /v1/listing (vehicule similare).
// Aceleasi motive ca la vin-decode.js: CORS + cheia nu mai ajunge in browser.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN || "carapi_f37bee5b976b1e4977b82de227d16ade";
const CARAPI_LISTING_URL = "https://api.carapi.dev/v1/listing";

exports.handler = async function (event) {
  const q = event.queryStringParameters || {};

  if (!q.make) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Lipseste parametrul make." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("make", q.make);
  if (q.model) params.set("model", q.model);
  if (q.year) params.set("year", q.year);
  params.set("limit", q.limit || "6");
  params.set("offset", q.offset || "0");

  try {
    const res = await fetch(CARAPI_LISTING_URL + "?" + params.toString());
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
