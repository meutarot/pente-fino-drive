// Servidor mínimo para o Railway: entrega a página e o /config.js.
// Não recebe nem guarda dados do Drive: a consulta acontece no navegador de quem usa.
// Variáveis de ambiente:
//   GOOGLE_CLIENT_ID  (obrigatória) Client ID OAuth "Aplicativo da Web" do Google Cloud
//   DOMINIO_PERMITIDO (opcional)    ex.: ateliemedia.ag — sugere e confere a conta usada
//   PORT              (o Railway define sozinho)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const DOMINIO = process.env.DOMINIO_PERMITIDO || '';
const pagina = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));

if (!CLIENT_ID) console.warn('Aviso: GOOGLE_CLIENT_ID não definido. O login não vai funcionar.');

const CABECALHOS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  // Necessário para o popup de login do Google conversar com a página
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "connect-src 'self' https://www.googleapis.com https://accounts.google.com/gsi/",
    "frame-src https://accounts.google.com/gsi/",
    "img-src 'self' data:",
    "frame-ancestors 'none'"
  ].join('; ')
};

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, CABECALHOS); return res.end();
  }
  if (url.pathname === '/saude') {
    res.writeHead(200, { ...CABECALHOS, 'Content-Type': 'text/plain' }); return res.end('ok');
  }
  if (url.pathname === '/config.js') {
    const js = 'window.PENTE_FINO_CONFIG = ' + JSON.stringify({ clientId: CLIENT_ID, dominio: DOMINIO }) + ';';
    res.writeHead(200, { ...CABECALHOS, 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(js);
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { ...CABECALHOS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(pagina);
  }
  res.writeHead(404, { ...CABECALHOS, 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Página não encontrada');
});

servidor.listen(PORT, () => console.log('Pente fino rodando na porta ' + PORT));
