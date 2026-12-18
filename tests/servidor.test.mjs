// Sobe o servidor web numa porta livre e confere as rotas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORTA = 3917;

test('servidor web entrega página, config e cabeçalhos de segurança', async (t) => {
  const proc = spawn(process.execPath, [fileURLToPath(new URL('../web/server.js', import.meta.url))], {
    env: { ...process.env, PORT: String(PORTA), GOOGLE_CLIENT_ID: 'abc.apps.googleusercontent.com', DOMINIO_PERMITIDO: 'ateliemedia.ag' },
    stdio: 'pipe'
  });
  t.after(() => proc.kill());
  await new Promise((ok) => proc.stdout.on('data', (d) => String(d).includes('rodando') && ok()));

  const base = 'http://127.0.0.1:' + PORTA;
  const pagina = await fetch(base + '/');
  assert.equal(pagina.status, 200);
  assert.match(await pagina.text(), /Pente fino/);
  assert.match(pagina.headers.get('content-security-policy'), /connect-src 'self' https:\/\/www\.googleapis\.com/);
  assert.equal(pagina.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');

  const cfg = await (await fetch(base + '/config.js')).text();
  assert.equal(cfg, 'window.PENTE_FINO_CONFIG = {"clientId":"abc.apps.googleusercontent.com","dominio":"ateliemedia.ag"};');

  assert.equal((await fetch(base + '/nada')).status, 404);
  assert.equal((await fetch(base + '/', { method: 'POST' })).status, 405);
});
