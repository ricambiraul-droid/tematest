# RaulTV v15.4 – TiviOne SAFE / Stremio / Render

Versiune optimizată pentru abonamente IPTV cu limită de conexiuni simultane.

## Mod SAFE
- Xtream API este folosit numai pentru autentificare, categorii, listă de canale și EPG.
- Categoriile Xtream sunt cerute secvențial, nu în paralel.
- RaulTV NU face probe HEAD/GET pe streamurile video.
- RaulTV NU pornește canale în fundal.
- URL-ul video este returnat către Stremio numai când utilizatorul deschide canalul.
- Catalogul este ținut în cache 30 minute; EPG 15 minute.
- Recomandat: lasă TIVIONE_M3U_URL gol și folosește numai Xtream.

## Render Environment
Setează în Render, nu în GitHub:
- TIVIONE_XTREAM_SERVER
- TIVIONE_XTREAM_USERNAME
- TIVIONE_XTREAM_PASSWORD
- TIVIONE_COUNTRIES=ro,it

Nu publica parola sau URL-ul M3U personal în repository.

## Stremio
După deploy, manifestul este:
https://raultv.onrender.com/manifest.json

## Notă
Modul SAFE reduce cererile și evită redarea/probele paralele, dar nu poate modifica limita de conexiuni stabilită de furnizor. Evită redarea simultană pe mai multe dispozitive.
