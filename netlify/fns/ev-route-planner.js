// netlify/functions/ev-route-planner.js
//
// Proxy server-side pentru CarAPI /v1/ev-route.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Calculeaza un traseu pentru o masina electrica intre doua puncte, cu
// opriri de incarcare. Se poate folosi fie un vehicleId din catalogul
// ev-vehicle-catalog.js, fie baterie/consum custom (batteryKwh + consumptionWhKm).
// Aria de acoperire e Europa - functioneaza si pentru trasee in Romania,
// atata timp cat coordonatele sunt in aria de serviciu europeana.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_URL = "https://api.carapi.dev/v1/ev-route";

const ALLOWED_CONNECTORS = ["ccs", "chademo", "type2"];

function toLat(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= -90 && n <= 90 ? n : null;
}

function toLon(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= -180 && n <= 180 ? n : null;
}

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const q = event.queryStringParameters || {};

  const originLat = toLat(q.originLat);
  const originLon = toLon(q.originLon);
  const destLat = toLat(q.destLat);
  const destLon = toLon(q.destLon);

  const missing = [];
  if (originLat === null) missing.push("originLat");
  if (originLon === null) missing.push("originLon");
  if (destLat === null) missing.push("destLat");
  if (destLon === null) missing.push("destLon");

  if (missing.length) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Lipsesc sau sunt invalide coordonatele: " + missing.join(", ") + "." })
    };
  }

  if (!q.vehicleId && !(q.batteryKwh && q.consumptionWhKm)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Trebuie fie vehicleId (din ev-vehicle-catalog), fie batteryKwh + consumptionWhKm pentru o masina custom." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("originLat", String(originLat));
  params.set("originLon", String(originLon));
  params.set("destLat", String(destLat));
  params.set("destLon", String(destLon));

  if (q.vehicleId) {
    params.set("vehicleId", String(q.vehicleId).trim());
  } else {
    const batteryKwh = Number(q.batteryKwh);
    const consumptionWhKm = Number(q.consumptionWhKm);
    if (!Number.isFinite(batteryKwh) || batteryKwh < 5 || batteryKwh > 300) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul batteryKwh trebuie sa fie un numar intre 5 si 300." })
      };
    }
    if (!Number.isFinite(consumptionWhKm) || consumptionWhKm < 80 || consumptionWhKm > 400) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul consumptionWhKm trebuie sa fie un numar intre 80 si 400." })
      };
    }
    params.set("batteryKwh", String(batteryKwh));
    params.set("consumptionWhKm", String(consumptionWhKm));
  }

  if (q.connector) {
    const connector = String(q.connector).trim().toLowerCase();
    if (ALLOWED_CONNECTORS.indexOf(connector) === -1) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parametrul connector trebuie sa fie unul dintre: " + ALLOWED_CONNECTORS.join(", ") + "." })
      };
    }
    params.set("connector", connector);
  }

  // Parametri numerici optionali - trecuti mai departe fara validare stricta,
  // CarAPI valideaza limitele exacte pe server.
  ["maxDcKw", "initialSoc", "minArrivalSoc", "reserveSoc", "ambientC", "maxDetourKm"].forEach(function (key) {
    if (q[key] !== undefined && q[key] !== "") {
      const n = Number(q[key]);
      if (Number.isFinite(n)) params.set(key, String(n));
    }
  });

  if (q.optimize) {
    params.set("optimize", String(q.optimize).trim());
  }

  if (q.includeGeometry === "true" || q.includeGeometry === "1") {
    params.set("includeGeometry", "true");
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
