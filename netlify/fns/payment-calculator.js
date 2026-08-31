// netlify/functions/payment-calculator.js
//
// Proxy server-side pentru CarAPI /v1/payments/{vin} (calculator de rate).
// Acelasi motiv ca la vin-decode.js: CORS + cheia API nu trebuie sa
// ajunga niciodata in codul vazut de vizitator (View Source / Network tab).
//
// Cheia se citeste STRICT din variabila de mediu CARAPI_TOKEN, setata din
// Netlify -> Site configuration -> Environment variables. Nu exista niciun
// fallback hardcodat pe o cheie literala.

const CARAPI_TOKEN = process.env.CARAPI_TOKEN;
const CARAPI_BASE = "https://api.carapi.dev/v1/payments/";

function isValidVinFormat(vin) {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(vin || "");
}

function toPositiveNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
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
  const vin = (q.vin || "").trim().toUpperCase();

  if (!isValidVinFormat(vin)) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "VIN invalid: trebuie sa aiba exact 17 caractere alfanumerice (fara literele I, O, Q)." })
    };
  }

  const price = toPositiveNumber(q.price);
  const downPayment = toPositiveNumber(q.downPayment);
  const loanTerm = toPositiveNumber(q.loanTerm);
  const interestRate = toPositiveNumber(q.interestRate);

  const missing = [];
  if (price === null || price <= 0) missing.push("price");
  if (downPayment === null || downPayment < 0) missing.push("downPayment");
  if (loanTerm === null || loanTerm < 1 || loanTerm > 600) missing.push("loanTerm");
  if (interestRate === null || interestRate < 0 || interestRate > 100) missing.push("interestRate");

  if (missing.length) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Parametri lipsa sau invalizi: " + missing.join(", ") + "." })
    };
  }

  if (downPayment >= price) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Avansul (downPayment) trebuie sa fie mai mic decat pretul (price)." })
    };
  }

  const params = new URLSearchParams();
  params.set("token", CARAPI_TOKEN);
  params.set("price", String(price));
  params.set("downPayment", String(downPayment));
  params.set("loanTerm", String(loanTerm));
  params.set("interestRate", String(interestRate));
  if (q.currency) params.set("currency", String(q.currency).trim().toUpperCase());

  try {
    const url = CARAPI_BASE + encodeURIComponent(vin) + "?" + params.toString();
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
