// netlify/functions/vehicle-photos.js
//
// Proxy server-side pentru CarAPI /v1/photos/{vin}.
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// IMPORTANT: CarAPI returneaza URL-urile pozelor cu cheia API inclusa direct
// in link (ex: https://api.carapi.dev/v1/media/XXXX?token=CHEIA_REALA).
// Daca am trimite acele linkuri asa cum vin, cheia ar ajunge in HTML-ul
// vazut de vizitator - exact ce vrem sa evitam. De aceea rescriem fiecare
// link sa treaca prin propria noastra functie (vehicle-photo-image.js),
// care descarca poza pe server si o trimite mai departe fara sa expuna
// cheia niciodata catre browser.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_BASE = "https://api.carapi.dev/v1/photos/";

function isValidVinFormat(vin) {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(vin || "");
}

// Extrage id-ul pozei din URL-ul original CarAPI (ex: .../v1/media/dyl2zlLfntYJ?token=...)
// si il inlocuieste cu un link catre functia noastra proxy, fara cheie expusa.
function rewritePhotoUrl(originalUrl) {
  try {
    const match = String(originalUrl).match(/\/v1\/media\/([A-Za-z0-9_-]+)/);
    if (!match) return originalUrl;
    return "/.netlify/functions/vehicle-photo-image?id=" + encodeURIComponent(match[1]);
  } catch (err) {
    return originalUrl;
  }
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

    if (!res.ok) {
      const errText = await res.text();
      return {
        statusCode: res.status,
        headers: { "Content-Type": "application/json" },
        body: errText
      };
    }

    const data = await res.json();
    if (Array.isArray(data.photos)) {
      data.photos = data.photos.map(rewritePhotoUrl);
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Nu am putut contacta CarAPI din functia server.", detail: String(err && err.message || err) })
    };
  }
};
