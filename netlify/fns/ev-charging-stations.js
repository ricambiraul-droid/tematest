// netlify/functions/ev-charging-stations.js
//
// Proxy server-side pentru CarAPI /v1/charging-stations.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Cauta statii de incarcare langa o locatie (lat/lon), nu are legatura cu
// un VIN anume.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_URL = "https://api.carapi.dev/v1/charging-stations";

const ALLOWED_CONNECTORS = ["type2", "ccs", "chademo"];

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const q = event.queryStringParameters || {};
  const lat = Number(q.lat);
  const lon = Number(q.lon);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul lat este obligatoriu si trebuie sa fie intre -90 si 90." })
    };
  }

  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul lon este obligatoriu si trebuie sa fie intre -180 si 180." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("lat", String(lat));
  params.set("lon", String(lon));

  if (q.radius) {
    const radius = Number(q.radius);
    if (!Number.isFinite(radius) || radius < 0.1 || radius > 50) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul radius trebuie sa fie un numar intre 0.1 si 50 (km)." })
      };
    }
    params.set("radius", String(radius));
  }

  if (q.connectorType) {
    const connectorType = String(q.connectorType).trim().toLowerCase();
    if (ALLOWED_CONNECTORS.indexOf(connectorType) === -1) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul connectorType trebuie sa fie unul dintre: " + ALLOWED_CONNECTORS.join(", ") + "." })
      };
    }
    params.set("connectorType", connectorType);
  }

  if (q.owner) {
    params.set("owner", String(q.owner).trim().slice(0, 100));
  }

  if (q.minPowerKw) {
    const minPowerKw = Number(q.minPowerKw);
    if (!Number.isFinite(minPowerKw) || minPowerKw < 0) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul minPowerKw trebuie sa fie un numar pozitiv." })
      };
    }
    params.set("minPowerKw", String(minPowerKw));
  }

  if (q.limit) {
    const limit = Number(q.limit);
    if (!Number.isFinite(limit) || limit < 1 || limit > 10) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul limit trebuie sa fie un numar intreg intre 1 si 10." })
      };
    }
    params.set("limit", String(limit));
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
