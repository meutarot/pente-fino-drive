// Testa as duas páginas geradas com dados falsos, sem tocar no Google.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const DADOS = {
  publico: [
    { name: 'Proposta Cliente X', mimeType: 'application/pdf', webViewLink: 'https://a', modifiedTime: '2026-10-01T10:00:00Z', permissions: [{ type: 'anyone', role: 'reader' }] }
  ],
  link: [
    { name: 'Plano <b>mídia</b>', mimeType: 'application/vnd.google-apps.spreadsheet', webViewLink: 'https://b', modifiedTime: '2026-11-01T10:00:00Z', permissions: [{ type: 'user', role: 'owner' }, { type: 'anyone', role: 'writer' }] },
    { name: 'Foto', mimeType: 'image/png', webViewLink: 'https://c', modifiedTime: '2025-01-01T10:00:00Z', permissions: [{ type: 'anyone', role: 'reader' }] }
  ]
};

// Formato que o Codigo.gs devolve (já mapeado)
function mapear(f) {
  const aberto = (f.permissions || []).find((p) => p.type === 'anyone');
  return { nome: f.name, tipo: f.mimeType, link: f.webViewLink, modificado: f.modifiedTime, papel: aberto ? aberto.role : '' };
}

function carregar(arquivo, prepararJanela) {
  const html = readFileSync(new URL('../' + arquivo, import.meta.url), 'utf8');
  const dom = new JSDOM(html.replace(/<script src=[^>]+><\/script>/g, ''), { runScripts: 'outside-only' });
  const w = dom.window;
  prepararJanela(w);
  const scripts = [...w.document.querySelectorAll('script')].map((s) => s.textContent).join('\n');
  w.eval(scripts);
  return w;
}

const esperar = (ms = 50) => new Promise((r) => setTimeout(r, ms));

function conferirResultado(w) {
  const d = w.document;
  assert.equal(d.getElementById('nTotal').textContent, '3');
  assert.equal(d.getElementById('nPub').textContent, '1');
  assert.equal(d.getElementById('nLink').textContent, '2');
  assert.equal(d.getElementById('nEditor').textContent, '1');
  const linhas = [...d.querySelectorAll('#linhas tr')];
  assert.equal(linhas.length, 3);
  // Editor aberto vem primeiro, depois público na web
  assert.match(linhas[0].textContent, /Plano <b>mídia<\/b>/); // nome escapado, aparece como texto
  assert.match(linhas[0].textContent, /Qualquer pessoa pode editar/);
  assert.match(linhas[1].textContent, /Proposta Cliente X.*Nome sugere dado sensível/);
  assert.match(linhas[2].textContent, /Foto/);
  assert.equal(d.querySelector('#linhas b'), null, 'HTML do nome não pode ser interpretado');
}

test('versão Apps Script: lista, ordena e escapa', async () => {
  const w = carregar('apps-script/Index.html', (w) => {
    w.google = {
      script: {
        get run() {
          let ok;
          const r = {
            withSuccessHandler(f) { ok = f; return r; },
            withFailureHandler() { return r; },
            quemSouEu() { setTimeout(() => ok({ email: 'pessoa@ateliemedia.ag' })); },
            buscarPagina(c) { setTimeout(() => ok({ arquivos: DADOS[c].map(mapear), proxima: null })); }
          };
          return r;
        }
      }
    };
  });
  w.verificar();
  await esperar();
  assert.match(w.document.getElementById('conta').textContent, /pessoa@ateliemedia\.ag/);
  conferirResultado(w);
});

test('versão Web: faz login, consulta a Drive API e lista', async () => {
  const pedidos = [];
  const w = carregar('web/public/index.html', (w) => {
    w.PENTE_FINO_CONFIG = { clientId: 'teste.apps.googleusercontent.com', dominio: 'ateliemedia.ag' };
    w.google = {
      accounts: {
        oauth2: {
          initTokenClient(cfg) {
            assert.equal(cfg.scope, 'https://www.googleapis.com/auth/drive.metadata.readonly');
            return { requestAccessToken() { setTimeout(() => cfg.callback({ access_token: 'tok', expires_in: 3600 })); } };
          }
        }
      }
    };
    w.fetch = async (url, opts) => {
      pedidos.push(url);
      assert.equal(opts.headers.Authorization, 'Bearer tok');
      const u = new URL(url);
      if (u.pathname.endsWith('/about')) return { ok: true, status: 200, json: async () => ({ user: { emailAddress: 'pessoa@ateliemedia.ag' } }) };
      const q = u.searchParams.get('q');
      const cat = q.includes('anyoneCanFind') ? 'publico' : 'link';
      return { ok: true, status: 200, json: async () => ({ files: DADOS[cat] }) };
    };
  });
  w.verificar();
  await esperar();
  conferirResultado(w);
  assert.ok(pedidos.every((p) => p.startsWith('https://www.googleapis.com/drive/v3/')));
});

test('versão Web: recusa conta de fora do domínio', async () => {
  const w = carregar('web/public/index.html', (w) => {
    w.PENTE_FINO_CONFIG = { clientId: 'x', dominio: 'ateliemedia.ag' };
    w.google = { accounts: { oauth2: { initTokenClient: (cfg) => ({ requestAccessToken() { setTimeout(() => cfg.callback({ access_token: 't' })); } }) } } };
    w.fetch = async () => ({ ok: true, status: 200, json: async () => ({ user: { emailAddress: 'alguem@gmail.com' } }) });
  });
  w.verificar();
  await esperar();
  assert.match(w.document.getElementById('erro').textContent, /Use sua conta @ateliemedia\.ag/);
  assert.equal(w.document.getElementById('nTotal').textContent, '0');
});
