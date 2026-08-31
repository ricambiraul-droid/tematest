// netlify/functions/vehicle-photo-image.js
//
// Functie "insotitoare" pentru vehicle-photos.js. Aceasta descarca efectiv
// o singura poza de la CarAPI (foloseste cheia server-side) si o retrimite
// catre browser ca imagine binara, fara ca cheia API sa apara vreodata in
// linkul vazut de vizitator.
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.
//
// Se apeleaza cu id-ul pozei (extras automat de vehicle-photos.js din
// linkul original CarAPI), nu direct de catre vizitator.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_MEDIA_BASE = "https://api.carapi.dev/v1/media/";

function isValidMediaId(id) {
  return /^[A-Za-z0-9_-]{1,64}$/.test(id || "");
}

exports.handler = async function (event) {
  if (!CARAPI_TOKEN) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "CARAPI_TOKEN nu este configurat in variabilele de mediu Netlify." })
    };
  }

  const id = (event.queryStringParameters && event.queryStringParameters.id || "").trim();

  if (!isValidMediaId(id)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametrul id (identificatorul pozei) lipseste sau este invalid." })
    };
  }

  try {
    const url = CARAPI_MEDIA_BASE + encodeURIComponent(id) + "?token=" + encodeURIComponent(CARAPI_TOKEN);
    const res = await fetch(url);

    if (!res.ok) {
      return {
        statusCode: res.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "CarAPI nu a putut furniza aceasta poza." })
      };
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");

    return {
      statusCode: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600"
      },
      body: base64,
      isBase64Encoded: true
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Nu am putut contacta CarAPI din functia server.", detail: String(err && err.message || err) })
    };
  }
};
