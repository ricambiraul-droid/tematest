// netlify/functions/vin-decode.js
//
// Proxy server-side pentru CarAPI /v1/vin-decode.
// Motiv: CarAPI nu trimite header-ul Access-Control-Allow-Origin, deci un
// apel facut direct din browser (fetch de pe pagina publica) e blocat de
// politica CORS a browserului. In plus, apeland de aici, cheia API nu mai
// ajunge niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Exista un
// fallback pe cheia veche doar ca sa mearga testul imediat, dar cheia aia
// a fost deja expusa public in codul site-ului, deci ar trebui rotita din
// contul CarAPI si stearsa de aici imediat ce e setata varianta din env.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN || "carapi_f37bee5b976b1e4977b82de227d16ade";
const CARAPI_BASE = "https://api.carapi.dev/v1/vin-decode/";

function isValidVinFormat(vin) {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(vin || "");
}

exports.handler = async function (event) {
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
