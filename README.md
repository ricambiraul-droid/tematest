# RaulTV v15.2 - Render / Smart TV / TiviOne

Versiune optimizata pentru Xtream Codes si liste mari.

## Ce este nou
- valideaza contul Xtream inainte de import (auth/status)
- cere mai intai `get_live_categories`
- importa doar categoriile detectate Romania / Italia
- cere `get_live_streams&category_id=...` pe categorii, nu lista globala uriasa
- combina sursele si elimina duplicatele dupa numele normalizat
- acelasi canal poate avea Server 1 / 2 / 3; TiviOne are prioritate
- EPG scurt optional prin `get_short_epg` cand deschizi pagina canalului
- cache pentru catalog si EPG
- credentialele raman Environment Variables, nu in GitHub

## Render > Environment
Seteaza doar dupa ce furnizorul iti da legitim datele abonamentului:
- `TIVIONE_XTREAM_SERVER`
- `TIVIONE_XTREAM_USERNAME`
- `TIVIONE_XTREAM_PASSWORD`

Alternativ poti seta `TIVIONE_M3U_URL`.

Optional: `TIVIONE_COUNTRIES=ro,it`.

## Deploy
1. Inlocuieste fisierele din repo cu continutul acestei arhive.
2. Render -> Manual Deploy -> Deploy latest commit.
3. Verifica `/manifest.json`.
4. In Stremio foloseste URL-ul HTTPS public de pe Render, nu 127.0.0.1 pe Smart TV.

Nota: URL-ul direct Xtream de redare contine credentialele conform protocolului Xtream. Nu publica loguri sau capturi care contin URL-urile de stream.
