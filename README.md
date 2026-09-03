# RaulTV v15.3 - TiviOne / Render / Smart TV

TiviOne este integrat prin protocolul Xtream Codes si, optional, prin M3U.

## IMPORTANT - credentialele NU sunt incluse in ZIP
Captura cu abonamentul contine date private. Nu le-am scris in cod, `.env.example`, README sau GitHub.

In **Render > Environment** creezi:
- `TIVIONE_XTREAM_SERVER` = serverul primit de la TiviOne
- `TIVIONE_XTREAM_USERNAME` = username-ul primit
- `TIVIONE_XTREAM_PASSWORD` = parola primita
- `TIVIONE_COUNTRIES` = `ro,it`

Alternativ, daca vrei M3U, setezi `TIVIONE_M3U_URL` cu URL-ul personal.

## Ce face v15.3
- verifica autentificarea Xtream (`player_api.php`)
- importa `get_live_categories`
- importa `get_live_streams` numai pentru RO/IT
- foloseste TiviOne ca sursa prioritara
- combina cu sursele publice RaulTV
- acelasi canal: Server 1 / Server 2 / Server 3
- EPG scurt prin `get_short_epg`
- cache pentru a evita apelurile inutile
- nu testeaza/redă simultan zeci de streamuri

## Deploy
1. Urca fisierele in repository-ul RaulTV.
2. Render -> Environment -> introdu cele 4 variabile de mai sus.
3. Render -> Manual Deploy -> Deploy latest commit.
4. Verifica `https://raultv.onrender.com/manifest.json`. Trebuie sa vezi versiunea `15.3.0`.
5. Instaleaza acel manifest in Stremio.

Nu publica `.env`, URL-uri M3U personale sau URL-uri Xtream de redare.
