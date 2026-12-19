// Testes da função "fechar links" (Issue #5), com dados e Drive falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const esperar = (ms = 60) => new Promise((r) => setTimeout(r, ms));

// ---------- Trava das permissões (regra 1 do AGENTS.md) ----------

test('a página de verificação continua só com drive.metadata.readonly e sem DriveApp', () => {
  const m = JSON.parse(ler('apps-script/appsscript.json'));
  assert.deepEqual(m.oauthScopes, ['https://www.googleapis.com/auth/drive.metadata.readonly']);
  assert.doesNotMatch(ler('apps-script/Codigo.gs'), /DriveApp|Permissions\.(remove|create|update)/);
  const web = ler('src/adaptador-web.js');
  assert.match(web, /var ESCOPO = 'https:\/\/www\.googleapis\.com\/auth\/drive\.metadata\.readonly';/);
  assert.doesNotMatch(web, /method:\s*['"](POST|DELETE|PATCH)/i);
});

test('o app de fechar pede só o escopo drive, roda como quem acessa e não usa DriveApp', () => {
  const m = JSON.parse(ler('apps-script-fechar/appsscript.json'));
  assert.deepEqual(m.oauthScopes, ['https://www.googleapis.com/auth/drive']);
  assert.equal(m.webapp.executeAs, 'USER_ACCESSING');
  assert.doesNotMatch(ler('apps-script-fechar/Codigo.gs'), /DriveApp/);
});

// ---------- Servidor (apps-script-fechar/Codigo.gs) com Drive falso ----------

function servidorFalso(arquivos) {
  const chamadas = { remove: [], create: [] };
  const Drive = {
    Files: {
      get(id) {
        const f = arquivos[id];
        if (!f) throw new Error('File not found: ' + id);
        return JSON.parse(JSON.stringify(f));
      }
    },
    Permissions: {
      remove(fileId, permId) {
        chamadas.remove.push([fileId, permId]);
        arquivos[fileId].permissions = arquivos[fileId].permissions.filter((p) => p.id !== permId);
      },
      create(recurso, fileId) {
        chamadas.create.push([fileId, recurso]);
        arquivos[fileId].permissions.push({ id: 'anyoneWithLink', ...recurso });
      }
    }
  };
  const ctx = vm.createContext({ Drive });
  vm.runInContext(ler('apps-script-fechar/Codigo.gs'), ctx);
  return { ctx, chamadas, arquivos };
}

const ID_A = 'aaaaaaaaaaaaaaaa1';
const ID_B = 'bbbbbbbbbbbbbbbb2';
const ID_C = 'cccccccccccccccc3';
const ID_D = 'dddddddddddddddd4';

function base() {
  return {
    [ID_A]: { id: ID_A, ownedByMe: true, permissions: [
      { id: 'dono', type: 'user', role: 'owner' },
      { id: 'pessoa', type: 'user', role: 'writer' },
      { id: 'anyoneWithLink', type: 'anyone', role: 'writer', allowFileDiscovery: false }] },
    [ID_B]: { id: ID_B, ownedByMe: true, permissions: [
      { id: 'anyone', type: 'anyone', role: 'reader', allowFileDiscovery: true }] },
    [ID_C]: { id: ID_C, ownedByMe: false, permissions: [{ id: 'x', type: 'anyone', role: 'reader' }] },
    [ID_D]: { id: ID_D, ownedByMe: true, permissions: [{ id: 'dono', type: 'user', role: 'owner' }] }
  };
}

test('fecharLinks remove só a permissão "anyone" de arquivos próprios e guarda o estado anterior', () => {
  const { ctx, chamadas, arquivos } = servidorFalso(base());
  const r = ctx.fecharLinks([ID_A, ID_B, ID_C, ID_D, 'zzzzzzzzzzzzzzzz9']);
  assert.deepEqual(JSON.parse(JSON.stringify(r[0])), { id: ID_A, ok: true, anterior: { role: 'writer', allowFileDiscovery: false } });
  assert.deepEqual(JSON.parse(JSON.stringify(r[1])), { id: ID_B, ok: true, anterior: { role: 'reader', allowFileDiscovery: true } });
  assert.equal(r[2].ok, false); assert.match(r[2].erro, /não é dono/);
  assert.deepEqual(JSON.parse(JSON.stringify(r[3])), { id: ID_D, ok: true, jaFechado: true });
  assert.equal(r[4].ok, false);
  assert.deepEqual(chamadas.remove, [[ID_A, 'anyoneWithLink'], [ID_B, 'anyone']]);
  // Pessoa adicionada pelo e-mail continua lá
  assert.ok(arquivos[ID_A].permissions.some((p) => p.id === 'pessoa'));
  assert.equal(arquivos[ID_C].permissions.length, 1, 'arquivo de outra pessoa não pode mudar');
});

test('fecharLinks recusa pedidos inválidos', () => {
  const { ctx } = servidorFalso(base());
  assert.throws(() => ctx.fecharLinks([]), /Nenhum arquivo/);
  assert.throws(() => ctx.fecharLinks(['../../etc']), /inválido/);
  assert.throws(() => ctx.fecharLinks(Array.from({ length: 101 }, (_, i) => 'x'.repeat(10) + i)), /no máximo/);
});

test('reabrirLinks recria com o mesmo papel e visibilidade, sem duplicar', () => {
  const { ctx, chamadas } = servidorFalso(base());
  ctx.fecharLinks([ID_A, ID_B]);
  const r = ctx.reabrirLinks([
    { id: ID_A, role: 'writer', allowFileDiscovery: false },
    { id: ID_B, role: 'reader', allowFileDiscovery: true },
    { id: ID_D, role: 'owner', allowFileDiscovery: false }
  ]);
  assert.deepEqual(r.map((x) => x.ok), [true, true, false]);
  assert.deepEqual(JSON.parse(JSON.stringify(chamadas.create)), [
    [ID_A, { type: 'anyone', role: 'writer', allowFileDiscovery: false }],
    [ID_B, { type: 'anyone', role: 'reader', allowFileDiscovery: true }]
  ]);
  ctx.reabrirLinks([{ id: ID_A, role: 'writer', allowFileDiscovery: false }]);
  assert.equal(chamadas.create.length, 2, 'não recria se já estiver aberto');
});

// ---------- Tela ----------

function carregar(arquivo, run) {
  const html = ler(arquivo);
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  const w = dom.window;
  w.google = { script: { get run() {
    let ok, erro;
    const r = { withSuccessHandler(f) { ok = f; return r; }, withFailureHandler(f) { erro = f; return r; } };
    for (const [nome, fn] of Object.entries(run)) {
      r[nome] = (...args) => setTimeout(() => { try { ok(fn(...args)); } catch (e) { erro(e); } });
    }
    return r;
  } } };
  w.eval([...w.document.querySelectorAll('script')].map((s) => s.textContent).join('\n'));
  return w;
}

const LISTA = {
  publico: [{ id: ID_B, nome: 'Proposta <i>X</i>', tipo: 'application/pdf', link: 'https://b', modificado: '2026-10-01T00:00:00Z', papel: 'reader' }],
  link: [
    { id: ID_A, nome: 'Plano', tipo: 'application/vnd.google-apps.spreadsheet', link: 'https://a', modificado: '2026-11-01T00:00:00Z', papel: 'writer' },
    { id: ID_D, nome: 'Foto', tipo: 'image/png', link: 'https://d', modificado: '2025-01-01T00:00:00Z', papel: 'reader' }
  ]
};

test('verificação: mostra o atalho só com URL válida do Apps Script e não mostra caixas de seleção', async () => {
  const com = carregar('apps-script/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c', urlFechar: 'https://script.google.com/macros/s/XYZ/exec' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null })
  });
  com.verificar(); await esperar();
  assert.equal(com.document.getElementById('irFechar').classList.contains('oculto'), false);
  assert.equal(com.document.getElementById('linkFechar').getAttribute('href'), 'https://script.google.com/macros/s/XYZ/exec');
  assert.equal(com.document.querySelectorAll('#linhas input[type=checkbox]').length, 0);
  assert.equal(com.document.getElementById('barraFechar').classList.contains('oculto'), true);

  const ruim = carregar('apps-script/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c', urlFechar: 'javascript:alert(1)' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null })
  });
  ruim.verificar(); await esperar();
  assert.equal(ruim.document.getElementById('irFechar').classList.contains('oculto'), true);
});

test('fechar: seleciona, confirma com a lista certa, fecha e desfaz', async () => {
  const chamadas = { fechar: [], reabrir: [] };
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null }),
    fecharLinks: (ids) => {
      chamadas.fechar.push(ids);
      return ids.map((id) => id === ID_D
        ? { id, ok: false, erro: 'sem permissão' }
        : { id, ok: true, anterior: { role: 'writer', allowFileDiscovery: false } });
    },
    reabrirLinks: (itens) => { chamadas.reabrir.push(itens); return itens.map((i) => ({ id: i.id, ok: true })); }
  });
  const d = w.document;
  assert.match(d.getElementById('titulo').textContent, /fechar links/);
  assert.match(d.getElementById('garantia').textContent, /só do que você marcar/);
  w.verificar(); await esperar();

  assert.equal(d.querySelectorAll('#linhas input[type=checkbox]').length, 3);
  assert.equal(d.getElementById('btnFechar').disabled, true);

  // marca dois arquivos
  for (const id of [ID_A, ID_D]) {
    const cx = d.querySelector('#linhas input[data-id="' + id + '"]');
    cx.checked = true; w.alternar(cx);
  }
  assert.match(d.getElementById('contSel').textContent, /2 selecionados/);
  assert.equal(d.getElementById('btnFechar').disabled, false);

  // confirmação lista exatamente os marcados, com nome escapado
  w.pedirConfirmacao();
  assert.equal(d.getElementById('confirmar').classList.contains('oculto'), false);
  assert.match(d.getElementById('tituloConfirmar').textContent, /2 arquivos/);
  const itens = [...d.querySelectorAll('#listaConfirmar li')].map((li) => li.textContent);
  assert.equal(itens.length, 2);
  assert.ok(itens.some((t) => t.startsWith('Plano')) && itens.some((t) => t.startsWith('Foto')));

  // cancelar não muda nada
  w.fecharConfirmacao();
  assert.equal(chamadas.fechar.length, 0);

  // confirmar
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  assert.deepEqual(JSON.parse(JSON.stringify(chamadas.fechar)), [[ID_A, ID_D]]);
  assert.match(d.getElementById('feito').textContent, /1 link fechado agora/);
  assert.match(d.getElementById('feito').textContent, /Foto: sem permissão/);
  assert.equal(d.querySelector('#linhas input[data-id="' + ID_A + '"]').disabled, true);
  assert.match(d.querySelector('#linhas tr.fechado').textContent, /Fechado agora/);
  assert.doesNotMatch(d.querySelector('#linhas tr.fechado').textContent, /Qualquer pessoa pode editar/);
  assert.equal(d.getElementById('nTotal').textContent, '2', 'o fechado sai da conta');
  assert.equal(d.getElementById('nEditor').textContent, '0');
  // o que falhou continua selecionado e pode ser tentado de novo
  assert.match(d.getElementById('contSel').textContent, /1 selecionado/);

  // desfazer reabre só o que foi fechado, com o estado anterior
  w.desfazer(); await esperar();
  assert.deepEqual(JSON.parse(JSON.stringify(chamadas.reabrir)), [[{ id: ID_A, role: 'writer', allowFileDiscovery: false }]]);
  assert.equal(d.querySelectorAll('#linhas tr.fechado').length, 0);
  assert.equal(d.getElementById('nTotal').textContent, '3', 'desfazer devolve à conta');
  assert.match(d.getElementById('feito').textContent, /Desfeito/);
});

test('fechar: "selecionar todos" respeita o filtro e envia em lotes de 50', async () => {
  const muitos = Array.from({ length: 120 }, (_, i) => ({
    id: 'arquivo' + String(i).padStart(6, '0'), nome: 'Arq ' + i, tipo: 'application/pdf',
    link: 'https://x', modificado: '2026-01-01T00:00:00Z', papel: 'reader'
  }));
  const lotes = [];
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: c === 'link' ? muitos : [], proxima: null }),
    fecharLinks: (ids) => { lotes.push(ids.length); return ids.map((id) => ({ id, ok: true, anterior: { role: 'reader', allowFileDiscovery: false } })); }
  });
  w.verificar(); await esperar();
  const d = w.document;
  d.getElementById('busca').value = 'Arq 1'; w.desenhar(); // Arq 1, Arq 10..19, Arq 100..119 = 31
  w.selecionarTodos(true);
  assert.match(d.getElementById('contSel').textContent, /31 selecionados/);
  d.getElementById('busca').value = ''; w.desenhar();
  w.selecionarTodos(true);
  assert.match(d.getElementById('contSel').textContent, /120 selecionados/);
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar(150);
  assert.deepEqual(lotes, [50, 50, 20]);
  assert.match(d.getElementById('feito').textContent, /120 links fechados/);
});

test('elementos marcados como "oculto" ficam realmente escondidos (não bloqueiam cliques)', () => {
  for (const arquivo of ['apps-script/Index.html', 'apps-script-fechar/Index.html', 'web/public/index.html']) {
    const dom = new JSDOM(ler(arquivo));
    const w = dom.window;
    for (const id of ['confirmar', 'barraFechar', 'feito', 'irFechar', 'resultado', 'erro']) {
      const el = w.document.getElementById(id);
      assert.equal(w.getComputedStyle(el).display, 'none', arquivo + ' #' + id);
    }
  }
});

// ---------- Ajustes da revisão do Gemini no PR #6 ----------

function muitosArquivos(n) {
  return Array.from({ length: n }, (_, i) => ({
    id: 'arquivo' + String(i).padStart(6, '0'), nome: 'Arq ' + i, tipo: 'application/pdf',
    link: 'https://x', modificado: '2026-01-01T00:00:00Z', papel: 'reader'
  }));
}

test('revisão #6, item 1: se um lote falhar no meio, o que já fechou fica registrado e pode ser desfeito', async () => {
  let chamada = 0;
  const reabertos = [];
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: c === 'link' ? muitosArquivos(120) : [], proxima: null }),
    fecharLinks: (ids) => {
      chamada++;
      if (chamada === 2) throw new Error('Tempo esgotado');
      return ids.map((id) => ({ id, ok: true, anterior: { role: 'reader', allowFileDiscovery: false } }));
    },
    reabrirLinks: (itens) => { reabertos.push(itens.length); return itens.map((i) => ({ id: i.id, ok: true })); }
  });
  const d = w.document;
  w.verificar(); await esperar();
  w.selecionarTodos(true);
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar(150);

  assert.equal(d.querySelectorAll('#linhas tr.fechado').length, 50, 'o 1º lote fechou no Drive e aparece fechado');
  assert.match(d.getElementById('feito').textContent, /50 links fechados agora/);
  assert.match(d.getElementById('feito').textContent, /conexão falhou.*Tempo esgotado/);
  assert.ok(d.getElementById('btnDesfazer'), 'Desfazer continua disponível');
  assert.match(d.getElementById('contSel').textContent, /70 selecionados/, 'o que não fechou continua marcado');
  assert.equal(d.getElementById('btnFechar').disabled, false, 'botão não fica preso');
  assert.equal(d.getElementById('btnVerificar').disabled, false);
  assert.equal(d.getElementById('nTotal').textContent, '70');

  w.desfazer(); await esperar(150);
  assert.deepEqual(reabertos, [50], 'desfaz só os 50 que fecharam');
  assert.equal(d.querySelectorAll('#linhas tr.fechado').length, 0);
});

test('revisão #6, item 1: durante a operação, nada pode ser clicado em paralelo', async () => {
  let liberar;
  const chamadas = [];
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: c === 'link' ? muitosArquivos(3) : [], proxima: null }),
    fecharLinks: (ids) => { chamadas.push(ids.length); return ids.map((id) => ({ id, ok: true, anterior: { role: 'reader', allowFileDiscovery: false } })); }
  });
  // atrasa a resposta do servidor até liberarmos
  const runOriginal = Object.getOwnPropertyDescriptor(w.google.script, 'run').get;
  Object.defineProperty(w.google.script, 'run', { get() {
    const r = runOriginal();
    const fechar = r.fecharLinks;
    r.fecharLinks = (...a) => new Promise((ok) => { liberar = ok; }).then(() => fechar(...a));
    return r;
  } });
  const d = w.document;
  w.verificar(); await esperar();
  w.selecionarTodos(true);
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar(20);

  assert.equal(d.getElementById('btnVerificar').disabled, true);
  assert.equal(d.getElementById('btnFechar').disabled, true);
  w.verificar(); w.confirmarFechar(); // devem ser ignorados
  assert.equal(d.querySelectorAll('#linhas tr').length, 3, 'verificar no meio não zera a lista');

  liberar(); await esperar(80);
  assert.deepEqual(chamadas, [3], 'só uma chamada ao servidor');
  assert.equal(d.getElementById('btnVerificar').disabled, false);
  assert.equal(d.activeElement && d.activeElement.id, 'btnDesfazer', 'foco vai para o Desfazer');
});

test('revisão #6, item 2: o atalho para fechar links não aparece quando não há arquivos abertos', async () => {
  const w = carregar('apps-script/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c', urlFechar: 'https://script.google.com/macros/s/XYZ/exec' }),
    buscarPagina: () => ({ arquivos: [], proxima: null })
  });
  w.verificar(); await esperar();
  const d = w.document;
  assert.equal(w.getComputedStyle(d.getElementById('semNada')).display === 'none', false, '"Tudo certo" aparece');
  const atalho = d.getElementById('irFechar');
  assert.ok(d.getElementById('blocoLista').contains(atalho), 'atalho fica dentro da lista');
  assert.equal(w.getComputedStyle(d.getElementById('blocoLista')).display, 'none');
});

test('revisão #6, item 3: o CSV não lista como abertos os arquivos já fechados', async () => {
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null }),
    fecharLinks: (ids) => ids.map((id) => ({ id, ok: true, anterior: { role: 'writer', allowFileDiscovery: false } }))
  });
  w.verificar(); await esperar();
  const cx = w.document.querySelector('#linhas input[data-id="' + ID_A + '"]');
  cx.checked = true; w.alternar(cx);
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  const csv = w.montarCsv();
  assert.doesNotMatch(csv, /"Plano"/);
  assert.match(csv, /"Foto"/);
  assert.equal(csv.split('\r\n').length, 3, 'cabeçalho + 2 ainda abertos');
});

test('revisão #6, detalhe: texto da garantia não fica colado', () => {
  const w = carregar('apps-script-fechar/Index.html', { quemSouEu: () => ({}), buscarPagina: () => ({ arquivos: [], proxima: null }) });
  assert.doesNotMatch(w.document.getElementById('garantia').textContent, /marcar\.Nada/);
});

test('mensagem certa quando fechar ou desfazer falha por inteiro (#11)', async () => {
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null }),
    fecharLinks: (ids) => ids.map((id) => ({ id, ok: true, anterior: { role: 'reader', allowFileDiscovery: false } })),
    reabrirLinks: () => { throw new Error('Tempo esgotado'); }
  });
  const d = w.document;
  w.verificar(); await esperar();
  const cx = d.querySelector('#linhas input[data-id="' + ID_A + '"]');
  cx.checked = true; w.alternar(cx);
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  assert.match(d.getElementById('feito').textContent, /^1 link fechado agora\./);
  w.desfazer(); await esperar();
  const feito = d.getElementById('feito').textContent;
  assert.match(feito, /^Nada foi desfeito\./);
  assert.doesNotMatch(feito, /Desfeito: 0/);
  assert.match(feito, /Tempo esgotado/);
  assert.ok(d.getElementById('btnDesfazer'), 'dá para tentar desfazer de novo');

  const w2 = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null }),
    fecharLinks: (ids) => ids.map((id) => ({ id, ok: false, erro: 'sem permissão' }))
  });
  w2.verificar(); await esperar();
  const c2 = w2.document.querySelector('#linhas input[data-id="' + ID_A + '"]');
  c2.checked = true; w2.alternar(c2);
  w2.pedirConfirmacao(); w2.confirmarFechar(); await esperar();
  assert.match(w2.document.getElementById('feito').textContent, /^Nenhum link foi fechado\..*sem permissão/);
});

test('caixa de resultado fica vermelha (feito-erro) quando nada dá certo e verde em sucesso/parcial (#13)', async () => {
  let modo = 'falha-fechar';
  const w = carregar('apps-script-fechar/Index.html', {
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: LISTA[c], proxima: null }),
    fecharLinks: (ids) => {
      if (modo === 'falha-fechar') return ids.map((id) => ({ id, ok: false, erro: 'sem permissão' }));
      if (modo === 'parcial') {
        return ids.map((id) => id === ID_D
          ? { id, ok: false, erro: 'sem permissão' }
          : { id, ok: true, anterior: { role: 'writer', allowFileDiscovery: false } });
      }
      return ids.map((id) => ({ id, ok: true, anterior: { role: 'reader', allowFileDiscovery: false } }));
    },
    reabrirLinks: (itens) => {
      if (modo === 'falha-desfazer') throw new Error('Tempo esgotado');
      return itens.map((i) => ({ id: i.id, ok: true }));
    }
  });
  const d = w.document;
  const caixa = d.getElementById('feito');
  w.verificar(); await esperar();

  // 1) Falha total ao fechar -> estilo de alerta (feito-erro)
  for (const id of [ID_A, ID_D]) {
    const cx = d.querySelector('#linhas input[data-id="' + id + '"]');
    cx.checked = true; w.alternar(cx);
  }
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  assert.equal(caixa.classList.contains('feito-erro'), true, 'falha total ao fechar usa estilo de alerta');

  // 2) Sucesso parcial -> volta ao estilo verde (sem feito-erro)
  modo = 'parcial';
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  assert.equal(caixa.classList.contains('feito-erro'), false, 'sucesso parcial mantém estilo verde');

  // 3) Falha total ao desfazer -> estilo de alerta (feito-erro)
  modo = 'falha-desfazer';
  w.desfazer(); await esperar();
  assert.equal(caixa.classList.contains('feito-erro'), true, 'falha total ao desfazer usa estilo de alerta');

  // 4) Desfazer seguinte com sucesso -> volta ao estilo verde
  modo = 'ok';
  w.desfazer(); await esperar();
  assert.equal(caixa.classList.contains('feito-erro'), false, 'desfazer bem-sucedido remove estilo de alerta');
});
