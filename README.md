# RaulTV v15 — Public + TiviOne/Xtream/M3U

Versiunea v15 extinde v14.1 cu surse private configurabile.

## Ce include
- sursele publice RaulTV existente;
- TiviOne prin Xtream Codes: server + username + password;
- TiviOne prin URL M3U;
- import automat al categoriilor si canalelor Xtream;
- cataloage separate Romania / Italia;
- marcaj TiviOne in lista de servere;
- acelasi canal este grupat si afisat ca Server 1 / Server 2 / Server 3...;
- cache si fallback la ultimul catalog valid.

## Securitate
NU scrie userul/parola in addon.js si NU le urca in GitHub.
`.gitignore` exclude `.env` si fisierele private. Pe Render introdu credentialele la Environment Variables.

Variabile acceptate:
- TIVIONE_XTREAM_SERVER
- TIVIONE_XTREAM_USERNAME
- TIVIONE_XTREAM_PASSWORD
- TIVIONE_M3U_URL
- PRIVATE_M3U_URL (optional)

Poti folosi Xtream sau M3U; nu este obligatoriu sa le completezi pe ambele.

## Render
Dashboard -> serviciul RaulTV -> Environment -> Add Environment Variable.
Salvezi cele 3 valori Xtream sau TIVIONE_M3U_URL si faci redeploy.

## Local
Seteaza variabilele de mediu in terminal, apoi:

npm install
npm start

Manifest local:
http://127.0.0.1:7000/manifest.json

## Observatie
Foloseste numai playlisturi/conturi pe care esti autorizat sa le accesezi. URL-ul final Xtream necesar redarii este transmis playerului Stremio; credentialele nu sunt stocate in repository-ul GitHub.
