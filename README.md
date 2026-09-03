# RaulTV v15.1 — Render / Smart TV / TiviOne

Versiune pregatita pentru deploy pe Render si instalare Stremio de pe Smart TV.

## Manifest public
Dupa deploy foloseste: `https://raultv.onrender.com/manifest.json`
Nu folosi `127.0.0.1` pe Smart TV.

## TiviOne / Xtream
In Render -> Environment adauga:
- `TIVIONE_XTREAM_SERVER`
- `TIVIONE_XTREAM_USERNAME`
- `TIVIONE_XTREAM_PASSWORD`

Sau pentru M3U:
- `TIVIONE_M3U_URL`

Credentialele nu se pun in GitHub. `.env` este exclus prin `.gitignore`.

## Functii
- sursele publice RaulTV existente
- TiviOne Xtream + M3U
- import automat categorii/canale
- Romania / Italia separat
- marcaj TiviOne
- acelasi canal: Server 1 / Server 2 / Server 3
- cache + fallback
- PORT Render automat

Foloseste numai conturi si playlisturi pentru care ai autorizatie.
