const { serveHTTP } = require("stremio-addon-sdk");
const addonInterface = require("./addon");

// Render seteaza PORT automat. Local folosim 7000.
const port = Number(process.env.PORT || 7000);
serveHTTP(addonInterface, { port });
console.log(`[RaulTV] v15.3 TiviOne pornit pe portul ${port}`);
console.log(`[RaulTV] manifest: /manifest.json`);
