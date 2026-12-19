// Testes de acessibilidade (WCAG 2.2 AA, Issue #9), com dados falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const esperar = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const PAGINAS = ['apps-script/Index.html', 'apps-script-fechar/Index.html', 'web/public/index.html'];

function luminancia(hex) {
  const [r, g, b] = hex.slice(1).match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a, b) {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function carregarFechar(run) {
  const html = ler('apps-script-fechar/Index.html');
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

test('a11y: semântica, rótulos, ARIA e foco visível nas 3 páginas geradas', () => {
  for (const arquivo of PAGINAS) {
    const html = ler(arquivo);
    const dom = new JSDOM(html);
    const d = dom.window.document;

    assert.equal(d.documentElement.getAttribute('lang'), 'pt-BR', arquivo + ': lang');
    assert.ok(d.querySelector('main#conteudo'), arquivo + ': landmark main#conteudo');

    // Identidade visual Atelier Media (versão só o nome, sem recursos externos)
    const marca = d.querySelector('main#conteudo header.topo-marca .am-nome');
    assert.ok(marca, arquivo + ': marca atelier media dentro do main');
    assert.equal(marca.getAttribute('aria-label'), null, arquivo + ': não usa aria-label em <p>');
    const marcaSr = marca.querySelector('.sr-only');
    assert.equal(marcaSr && marcaSr.textContent, 'Atelier Media', arquivo + ': texto acessível da marca com espaço');
    assert.ok(marca.querySelector('[aria-hidden="true"] .am-media'), arquivo + ': parte visual da marca isolada com aria-hidden');
    assert.equal(d.querySelectorAll('link[rel="stylesheet"], img').length, 0, arquivo + ': sem fontes/imagens externas');

    // Hierarquia de cabeçalhos: h1 único e sem pular níveis (sem h3/h4 órfãos)
    assert.equal(d.querySelectorAll('h1').length, 1, arquivo + ': h1 único');
    assert.equal(d.querySelectorAll('h3, h4, h5, h6').length, 0, arquivo + ': sem pulo de nível de heading');

    // Rótulo explícito para a busca
    const labelBusca = d.querySelector('label[for="busca"]');
    assert.ok(labelBusca && labelBusca.textContent.trim().length > 0, arquivo + ': label da busca');

    // Regiões vivas (WCAG 4.1.3)
    assert.equal(d.getElementById('status').getAttribute('role'), 'status', arquivo + ': #status role');
    assert.equal(d.getElementById('status').getAttribute('aria-live'), 'polite', arquivo + ': #status aria-live');
    assert.equal(d.getElementById('erro').getAttribute('role'), 'alert', arquivo + ': #erro role');
    assert.equal(d.getElementById('feito').getAttribute('role'), 'status', arquivo + ': #feito role');
    assert.equal(d.getElementById('semNada').getAttribute('role'), 'status', arquivo + ': #semNada role');

    // Grupo de filtros com aria-pressed inicial coerente
    const grupo = d.querySelector('.grupos-filtro[role="group"][aria-label]');
    assert.ok(grupo, arquivo + ': grupo de filtros');
    const chips = [...d.querySelectorAll('.chip')];
    assert.equal(chips[0].getAttribute('aria-pressed'), 'true', arquivo + ': chip Todos pressionado');
    assert.ok(chips.slice(1).every((c) => c.getAttribute('aria-pressed') === 'false'), arquivo + ': outros chips não pressionados');

    // Tabela acessível: caption, scope="col" e container rolável por teclado
    const tabelaRegiao = d.querySelector('.tabela[role="region"][tabindex="0"][aria-label]');
    assert.ok(tabelaRegiao, arquivo + ': região rolável da tabela');
    assert.ok(d.querySelector('table caption'), arquivo + ': caption da tabela');
    const ths = [...d.querySelectorAll('table thead th')];
    assert.ok(ths.length >= 5 && ths.every((th) => th.getAttribute('scope') === 'col'), arquivo + ': th scope=col');

    // Todos os botões têm type="button"
    const botoes = [...d.querySelectorAll('button')];
    assert.ok(botoes.every((b) => b.getAttribute('type') === 'button'), arquivo + ': button type=button');

    // Modal acessível: dialog + modal + labelledby + describedby
    const modal = d.getElementById('confirmar');
    assert.equal(modal.getAttribute('role'), 'dialog', arquivo + ': modal role');
    assert.equal(modal.getAttribute('aria-modal'), 'true', arquivo + ': modal aria-modal');
    assert.ok(d.getElementById(modal.getAttribute('aria-labelledby')), arquivo + ': aria-labelledby válido');
    assert.ok(d.getElementById(modal.getAttribute('aria-describedby')), arquivo + ': aria-describedby válido');

    // CSS contém foco visível e scroll-margin-top (WCAG 2.4.7 e 2.4.11)
    assert.match(html, /:focus-visible\s*\{[^}]*outline:/, arquivo + ': estilo :focus-visible');
    assert.match(html, /scroll-margin-top:/, arquivo + ': scroll-margin-top contra barra sticky');
  }
});

test('a11y: contraste WCAG 2.2 AA (>= 4.5:1 texto, >= 3:1 controles e foco)', () => {
  const css = ler('src/pagina.html');
  const vars = {};
  for (const [, nome, hex] of css.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)) {
    vars[nome] = hex.toLowerCase();
  }
  const paresTexto = [
    ['--tinta sobre --fundo', vars.tinta, vars.fundo],
    ['--tinta sobre --cartao', vars.tinta, vars.cartao],
    ['--tinta sobre --papel-escuro', vars.tinta, vars['papel-escuro']],
    ['--suave sobre --fundo', vars.suave, vars.fundo],
    ['--suave sobre --cartao', vars.suave, vars.cartao],
    ['--suave sobre --papel-escuro', vars.suave, vars['papel-escuro']],
    ['--fundo sobre --acao (botão primário)', vars.fundo, vars.acao],
    ['--alerta sobre --alerta-fundo', vars.alerta, vars['alerta-fundo']],
    ['--alerta sobre --cartao', vars.alerta, vars.cartao],
    ['#ffffff sobre --alerta', '#ffffff', vars.alerta],
    ['--atencao sobre --atencao-fundo', vars.atencao, vars['atencao-fundo']],
    ['--ok sobre --ok-fundo', vars.ok, vars['ok-fundo']],
    ['--alerta sobre --ok-fundo (falhas em #feito)', vars.alerta, vars['ok-fundo']],
    ['--sistema sobre --cartao', vars.sistema, vars.cartao]
  ];
  for (const [desc, a, b] of paresTexto) {
    assert.ok(contraste(a, b) >= 4.5, `${desc}: contraste ${contraste(a, b).toFixed(2)} < 4.5`);
  }

  const paresControles = [
    ['--pessoa sobre --cartao (números grandes 38px bold)', vars.pessoa, vars.cartao],
    ['--borda-controle sobre --cartao', vars['borda-controle'], vars.cartao],
    ['--borda-controle sobre --fundo', vars['borda-controle'], vars.fundo],
    ['--foco sobre --cartao', vars.foco, vars.cartao],
    ['--foco sobre --fundo', vars.foco, vars.fundo],
    ['--foco sobre --papel-escuro', vars.foco, vars['papel-escuro']],
    ['--foco sobre --atencao-fundo', vars.foco, vars['atencao-fundo']],
    ['--foco sobre --ok-fundo', vars.foco, vars['ok-fundo']],
    ['--foco sobre --alerta-fundo', vars.foco, vars['alerta-fundo']]
  ];
  for (const [desc, a, b] of paresControles) {
    assert.ok(contraste(a, b) >= 3.0, `${desc}: contraste ${contraste(a, b).toFixed(2)} < 3.0`);
  }
});

test('a11y: filtros atualizam aria-pressed, links avisam nova aba e selTodos usa indeterminate', async () => {
  const lista = {
    publico: [{ id: 'aaaaaaaaaaaaaaaa1', nome: 'Proposta', tipo: 'application/pdf', link: 'https://a', modificado: '2026-10-01T00:00:00Z', papel: 'reader' }],
    link: [{ id: 'bbbbbbbbbbbbbbbb2', nome: 'Planilha', tipo: 'application/vnd.google-apps.spreadsheet', link: 'https://b', modificado: '2026-11-01T00:00:00Z', papel: 'writer' }]
  };
  const w = carregarFechar({
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({ arquivos: lista[c], proxima: null })
  });
  w.verificar(); await esperar();
  const d = w.document;

  // Links avisam que abrem em nova aba
  const links = [...d.querySelectorAll('#linhas td a')];
  assert.equal(links.length, 2);
  assert.ok(links.every((a) => /abre em nova aba/i.test(a.textContent)));

  // Seleção parcial -> indeterminate
  const cx = d.querySelector('#linhas input[data-id="aaaaaaaaaaaaaaaa1"]');
  cx.checked = true; w.alternar(cx);
  const todos = d.getElementById('selTodos');
  assert.equal(todos.checked, false);
  assert.equal(todos.indeterminate, true, 'seleção parcial ativa indeterminate');

  // Seleção total -> checked=true, indeterminate=false
  w.selecionarTodos(true);
  assert.equal(todos.checked, true);
  assert.equal(todos.indeterminate, false);

  // Filtro atualiza aria-pressed
  const btnPub = d.querySelector('.chip[data-f="publico"]');
  const btnTodos = d.querySelector('.chip[data-f="todos"]');
  w.filtrar(btnPub);
  assert.equal(btnPub.getAttribute('aria-pressed'), 'true');
  assert.equal(btnTodos.getAttribute('aria-pressed'), 'false');
});

test('a11y: modal prende o foco (Tab/Shift+Tab), oculta <main> e devolve foco após fechar/desfazer', async () => {
  const ID_A = 'aaaaaaaaaaaaaaaa1';
  const w = carregarFechar({
    quemSouEu: () => ({ email: 'a@b.c' }),
    buscarPagina: (c) => ({
      arquivos: c === 'link' ? [{ id: ID_A, nome: 'Plano', tipo: 'application/pdf', link: 'https://a', modificado: '2026-11-01T00:00:00Z', papel: 'writer' }] : [],
      proxima: null
    }),
    fecharLinks: (ids) => ids.map((id) => ({ id, ok: true, anterior: { role: 'writer', allowFileDiscovery: false } })),
    reabrirLinks: (itens) => itens.map((i) => ({ id: i.id, ok: true }))
  });
  w.verificar(); await esperar();
  const d = w.document;
  const main = d.getElementById('conteudo');

  w.selecionarTodos(true);
  w.pedirConfirmacao();

  assert.equal(main.getAttribute('aria-hidden'), 'true', '<main> oculto de leitores de tela durante modal');
  assert.equal(d.activeElement.id, 'btnConfirmar');

  // Tab no último botão (#btnConfirmar) volta para o primeiro (#btnCancelar)
  const evTab = new w.KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
  d.dispatchEvent(evTab);
  assert.equal(evTab.defaultPrevented, true);
  assert.equal(d.activeElement.id, 'btnCancelar');

  // Shift+Tab no primeiro botão (#btnCancelar) volta para o último (#btnConfirmar)
  const evShiftTab = new w.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true });
  d.dispatchEvent(evShiftTab);
  assert.equal(evShiftTab.defaultPrevented, true);
  assert.equal(d.activeElement.id, 'btnConfirmar');

  // Escape fecha modal, restaura <main> e devolve foco para #btnFechar
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(d.getElementById('confirmar').classList.contains('oculto'), true);
  assert.equal(main.getAttribute('aria-hidden'), null);
  assert.equal(d.activeElement.id, 'btnFechar');

  // Confirmar fecha e foca #btnDesfazer; ao desfazer, foco vai para #feito (não cai no body)
  w.pedirConfirmacao();
  w.confirmarFechar(); await esperar();
  assert.equal(main.getAttribute('aria-hidden'), null);
  assert.equal(d.activeElement.id, 'btnDesfazer');

  w.desfazer(); await esperar();
  assert.equal(d.activeElement.id, 'feito', 'foco vai para #feito quando #btnDesfazer some do DOM');
});
