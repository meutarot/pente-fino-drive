// Links herdados de pastas (Issue #17): o Drive não deixa fechar a herança no item, só na pasta de origem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const esperar = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const json = (x) => JSON.parse(JSON.stringify(x));
const ERRO_HERANCA = 'The authenticated user cannot delete the permission. If the permission is inherited, limited access must be leveraged';

// ---------- Servidor (apps-script-fechar/Codigo.gs) com uma árvore falsa ----------
//  pastaOutro (de outra pessoa, link aberto)
//    └ pastaMinha (minha, herda)            ← "Projeto"
//        └ arqHerdado (meu, herda; o Drive NÃO informa permissionDetails)
//  pastaTopo (minha, link próprio)
//    └ arqDetalhe (meu, herda; o Drive informa permissionDetails.inherited)
const IDS = {
  outro: 'pastaOutro000001', minha: 'pastaMinha000002', arq: 'arqHerdado000003',
  topo: 'pastaTopo0000004', det: 'arqDetalhe000005', solto: 'arqSolto00000006'
};

function arvore() {
  return {
    [IDS.outro]: { id: IDS.outro, name: 'Clientes 2019', ownedByMe: false, parents: [], webViewLink: 'https://drive.google.com/x',
      owners: [{ displayName: 'Fulana Agência' }], permissions: [{ id: 'anyoneWithLink', type: 'anyone', role: 'reader' }] },
    [IDS.minha]: { id: IDS.minha, name: 'Projeto', ownedByMe: true, parents: [IDS.outro],
      permissions: [{ id: 'anyoneWithLink', type: 'anyone', role: 'reader' }] },
    [IDS.arq]: { id: IDS.arq, name: 'IRPF.pdf', ownedByMe: true, parents: [IDS.minha],
      permissions: [{ id: 'anyoneWithLink', type: 'anyone', role: 'reader' }] },
    [IDS.topo]: { id: IDS.topo, name: 'Fotos', ownedByMe: true, parents: ['raiz'], webViewLink: 'https://drive.google.com/topo',
      permissions: [{ id: 'anyoneWithLink', type: 'anyone', role: 'reader', permissionDetails: [{ inherited: false }] }] },
    [IDS.det]: { id: IDS.det, name: 'foto.jpg', ownedByMe: true, parents: [IDS.topo],
      permissions: [{ id: 'anyoneWithLink', type: 'anyone', role: 'reader', permissionDetails: [{ inherited: true }] }] },
    [IDS.solto]: { id: IDS.solto, name: 'solto.doc', ownedByMe: true, parents: ['raiz'],
      permissions: [{ id: 'anyoneWithLink', type: 'anyone', role: 'writer' }] },
    raiz: { id: 'raiz', name: 'Meu Drive', ownedByMe: true, parents: [], permissions: [] }
  };
}

function servidor(arquivos) {
  const removidos = [];
  const herdaDeAlguem = (id) => {
    let p = (arquivos[id].parents || [])[0];
    while (p && arquivos[p]) {
      if ((arquivos[p].permissions || []).some((x) => x.type === 'anyone')) return true;
      p = (arquivos[p].parents || [])[0];
    }
    return false;
  };
  const Drive = {
    Files: { get(id) { if (!arquivos[id]) throw new Error('not found'); return json(arquivos[id]); } },
    Permissions: {
      remove(fileId, permId) {
        if (herdaDeAlguem(fileId)) throw new Error('Falha na chamada de API para drive.permissions.delete com o erro ' + ERRO_HERANCA);
        removidos.push(fileId);
        arquivos[fileId].permissions = arquivos[fileId].permissions.filter((p) => p.id !== permId);
      },
      create() {}
    }
  };
  const ctx = vm.createContext({ Drive });
  vm.runInContext(ler('apps-script-fechar/Codigo.gs'), ctx);
  return { ctx, removidos };
}

test('servidor: herança sem permissionDetails — tenta, o Drive recusa, e devolve a pasta de origem (de outra pessoa)', () => {
  const { ctx, removidos } = servidor(arvore());
  const [r] = json(ctx.fecharLinks([IDS.arq]));
  assert.equal(r.ok, false);
  assert.equal(r.herdado, true);
  assert.equal(r.erro, undefined, 'não mostra o erro técnico do Google');
  assert.equal(r.origem.id, IDS.outro, 'origem é a pasta mais alta com link aberto');
  assert.equal(r.origem.minha, false);
  assert.equal(r.origem.dono, 'Fulana Agência');
  assert.deepEqual(removidos, []);
});

test('servidor: herança informada por permissionDetails — nem tenta remover', () => {
  const { ctx, removidos } = servidor(arvore());
  const [r] = json(ctx.fecharLinks([IDS.det]));
  assert.equal(r.herdado, true);
  assert.equal(r.origem.id, IDS.topo);
  assert.equal(r.origem.minha, true);
  assert.deepEqual(removidos, []);
});

test('servidor: fechar a pasta de origem funciona, e o que estava dentro passa a constar como já fechado', () => {
  const { ctx, removidos } = servidor(arvore());
  const res = json(ctx.fecharLinks([IDS.topo, IDS.solto]));
  assert.deepEqual(res.map((x) => x.ok), [true, true]);
  assert.deepEqual(removidos, [IDS.topo, IDS.solto]);
});

test('servidor: listagem devolve pais e herdado (verificação e fechar, mesma regra)', () => {
  for (const arquivo of ['apps-script/Codigo.gs', 'apps-script-fechar/Codigo.gs']) {
    let args;
    const Drive = { Files: { list(a) { args = a; return { files: [
      { id: 'a', name: 'A', parents: ['p'], permissions: [{ type: 'anyone', role: 'reader', permissionDetails: [{ inherited: true }] }] },
      { id: 'b', name: 'B', parents: ['p'], permissions: [{ type: 'anyone', role: 'reader', permissionDetails: [{ inherited: false }, { inherited: true }] }] },
      { id: 'c', name: 'C', permissions: [{ type: 'anyone', role: 'reader' }] }
    ] }; } } };
    const ctx = vm.createContext({ Drive });
    vm.runInContext(ler(arquivo), ctx);
    const r = json(ctx.buscarPagina('link', null));
    assert.match(args.fields, /parents/, arquivo);
    assert.match(args.fields, /permissionDetails\(inherited\)/, arquivo);
    assert.deepEqual(r.arquivos.map((x) => [x.id, x.herdado, x.pais]), [['a', true, ['p']], ['b', false, ['p']], ['c', null, []]], arquivo);
  }
});

test('web: consulta pede pais e permissionDetails e calcula herdado igual ao Apps Script', () => {
  const web = ler('src/adaptador-web.js');
  assert.match(web, /parents/);
  assert.match(web, /permissionDetails\(inherited\)/);
});

// ---------- Tela ----------

function carregar(run) {
  const dom = new JSDOM(ler('apps-script-fechar/Index.html'), { runScripts: 'outside-only' });
  const w = dom.window;
  w.google = { script: { get run() {
    let ok, erro;
    const r = { withSuccessHandler(f) { ok = f; return r; }, withFailureHandler(f) { erro = f; return r; } };
    for (const [nome, fn] of Object.entries(run)) r[nome] = (...a) => setTimeout(() => { try { ok(fn(...a)); } catch (e) { erro(e); } });
    return r;
  } } };
  w.eval([...w.document.querySelectorAll('script')].map((s) => s.textContent).join('\n'));
  return w;
}

const P = 'application/vnd.google-apps.folder';
const LISTA = [
  { id: 'pasta1', nome: 'Projeto', tipo: P, pais: ['fora'], herdado: null, papel: 'reader', link: 'https://x', modificado: '2026-01-01T00:00:00Z' },
  { id: 'sub1', nome: 'Exportados', tipo: P, pais: ['pasta1'], herdado: null, papel: 'reader', link: 'https://x', modificado: '2026-01-01T00:00:00Z' },
  { id: 'arq1', nome: 'IRPF.pdf', tipo: 'application/pdf', pais: ['sub1'], herdado: null, papel: 'reader', link: 'https://x', modificado: '2026-01-01T00:00:00Z' },
  { id: 'proprio', nome: 'Proposta.pdf', tipo: 'application/pdf', pais: ['pasta1'], herdado: false, papel: 'reader', link: 'https://x', modificado: '2026-01-01T00:00:00Z' },
  { id: 'longe', nome: 'Foto.jpg', tipo: 'image/jpeg', pais: ['outra'], herdado: true, papel: 'reader', link: 'https://x', modificado: '2026-01-01T00:00:00Z' }
];

test('tela: itens dentro de pasta aberta ficam bloqueados, com a pasta indicada e atalho para selecioná-la', async () => {
  const w = carregar({ quemSouEu: () => ({}), buscarPagina: (c) => ({ arquivos: c === 'link' ? json(LISTA) : [], proxima: null }) });
  const d = w.document;
  w.verificar(); await esperar();
  const cx = (id) => d.querySelector('#linhas input[data-id="' + id + '"]');
  assert.equal(cx('pasta1').disabled, false, 'a pasta de cima pode ser marcada');
  assert.equal(cx('sub1').disabled, true);
  assert.equal(cx('arq1').disabled, true);
  assert.equal(cx('proprio').disabled, false, 'link próprio pode ser fechado mesmo dentro da pasta');
  assert.equal(cx('longe').disabled, true, 'herdado de pasta fora da lista');
  const linha = (id) => cx(id).closest('tr').textContent;
  assert.match(linha('arq1'), /Aberto pela pasta “Projeto”/, 'aponta a pasta mais alta da lista');
  assert.match(linha('longe'), /Aberto por uma pasta acima/);

  w.selecionarTodos(true);
  assert.match(d.getElementById('contSel').textContent, /2 selecionados/, 'selecionar todos ignora os bloqueados');
  assert.equal(d.querySelectorAll('#linhas button').length, 0, 'na árvore, sem botão repetido em cada linha');
  w.selecionarTodos(false);
  d.getElementById('busca').value = 'IRPF'; w.desenhar();
  assert.ok([...d.querySelectorAll('#linhas button')].some((b) => /Selecionar a pasta/.test(b.textContent)), 'na lista com busca, o atalho aparece');
  w.selecionarPasta('pasta1'); // também limpa a busca para mostrar a pasta
  assert.match(d.getElementById('contSel').textContent, /1 selecionado/);
  assert.equal(cx('pasta1').checked, true);
});

test('tela: fechar a pasta fecha junto o que estava dentro; desfazer reabre tudo', async () => {
  const chamadas = [];
  const w = carregar({
    quemSouEu: () => ({}),
    buscarPagina: (c) => ({ arquivos: c === 'link' ? json(LISTA) : [], proxima: null }),
    fecharLinks: (ids) => { chamadas.push(ids); return ids.map((id) => ({ id, ok: true, anterior: { role: 'reader', allowFileDiscovery: false } })); },
    reabrirLinks: (itens) => itens.map((i) => ({ id: i.id, ok: true }))
  });
  const d = w.document;
  w.verificar(); await esperar();
  w.selecionarTodos(true); // pasta1 e proprio
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  assert.deepEqual(json(chamadas), [['pasta1', 'proprio']], 'pasta vai primeiro');
  const feito = d.getElementById('feito').textContent;
  assert.match(feito, /2 links fechados agora, mais 2 itens dentro das pastas\./);
  assert.match(feito, /Verificar de novo/);
  assert.equal(d.querySelectorAll('#linhas tr.fechado').length, 4);
  assert.match(d.querySelector('input[data-id="arq1"]').closest('tr').textContent, /Fechado junto com a pasta/);
  assert.equal(d.getElementById('nTotal').textContent, '1', 'só o "Foto.jpg" (pasta fora da lista) continua aberto');

  w.desfazer(); await esperar();
  assert.equal(d.querySelectorAll('#linhas tr.fechado').length, 0);
  assert.equal(d.querySelector('input[data-id="arq1"]').disabled, true, 'volta a ficar bloqueado pela pasta');
});

test('tela: quando a pasta de origem é de outra pessoa, explica quem é o dono, sem erro técnico', async () => {
  const w = carregar({
    quemSouEu: () => ({}),
    buscarPagina: (c) => ({ arquivos: c === 'link' ? json(LISTA.slice(0, 3)) : [], proxima: null }),
    fecharLinks: (ids) => ids.map((id) => ({ id, ok: false, herdado: true,
      origem: { id: 'fora', nome: 'Clientes <2019>', minha: false, dono: 'Fulana Agência', link: 'https://drive.google.com/x' } }))
  });
  const d = w.document;
  w.verificar(); await esperar();
  w.selecionarPasta('pasta1');
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  const feito = d.getElementById('feito');
  assert.match(feito.textContent, /^Nenhum link foi fechado\./);
  assert.match(feito.textContent, /“Projeto” está aberto porque fica dentro da pasta “Clientes <2019>”, que é de Fulana Agência/);
  assert.match(feito.textContent, /Só o dono pode fechar/);
  assert.doesNotMatch(feito.textContent, /permissions\.delete|inherited/);
  assert.equal(feito.querySelector('b').textContent, '“Clientes <2019>”', 'nome escapado, não vira HTML');
  assert.equal(feito.classList.contains('feito-erro'), true);
  // A pasta passa a constar como bloqueada pela origem externa, e os itens dentro dela perdem o atalho
  const linhaPasta = d.querySelector('input[data-id="pasta1"]');
  assert.equal(linhaPasta.disabled, true);
  assert.match(linhaPasta.closest('tr').textContent, /Aberto pela pasta “Clientes <2019>”, de Fulana Agência/);
  assert.equal([...d.querySelectorAll('#linhas button')].filter((b) => /Selecionar a pasta/.test(b.textContent)).length, 0);
});

test('tela: quando a origem é uma pasta minha da lista, oferece selecioná-la', async () => {
  const w = carregar({
    quemSouEu: () => ({}),
    buscarPagina: (c) => ({ arquivos: c === 'link' ? json([LISTA[0], LISTA[3]]) : [], proxima: null }),
    fecharLinks: (ids) => ids.map((id) => ({ id, ok: false, herdado: true, origem: { id: 'pasta1', nome: 'Projeto', minha: true } }))
  });
  const d = w.document;
  w.verificar(); await esperar();
  const cx = d.querySelector('input[data-id="proprio"]');
  cx.checked = true; w.alternar(cx);
  w.pedirConfirmacao(); w.confirmarFechar(); await esperar();
  const feito = d.getElementById('feito');
  assert.match(feito.textContent, /por causa da pasta “Projeto”\. Feche a pasta e ele fecha junto\./);
  const botao = [...feito.querySelectorAll('button')].find((b) => /Selecionar a pasta/.test(b.textContent));
  assert.ok(botao);
  assert.equal(botao.getAttribute('onclick'), "selecionarPasta('pasta1')");
  w.selecionarPasta('pasta1'); // jsdom 'outside-only' não executa onclick em atributo
  assert.equal(d.querySelector('input[data-id="pasta1"]').checked, true);
});

test('verificação (só leitura): mostra a pasta de origem, sem caixas nem botões', async () => {
  const dom = new JSDOM(ler('apps-script/Index.html'), { runScripts: 'outside-only' });
  const w = dom.window;
  w.google = { script: { get run() {
    let ok; const r = { withSuccessHandler(f) { ok = f; return r; }, withFailureHandler() { return r; },
      quemSouEu() { setTimeout(() => ok({})); }, buscarPagina(c) { setTimeout(() => ok({ arquivos: c === 'link' ? json(LISTA) : [], proxima: null })); } };
    return r;
  } } };
  w.eval([...w.document.querySelectorAll('script')].map((s) => s.textContent).join('\n'));
  w.verificar(); await esperar();
  assert.match(w.document.getElementById('linhas').textContent, /Aberto pela pasta “Projeto”/);
  assert.equal(w.document.querySelectorAll('#linhas button, #linhas input').length, 0);
});

test('árvore: em "Todos" sem busca, cada pasta aparece com o que está dentro, recuado; com filtro, lista plana', async () => {
  const w = carregar({ quemSouEu: () => ({}), buscarPagina: (c) => ({ arquivos: c === 'link' ? json(LISTA) : [], proxima: null }) });
  const d = w.document;
  w.verificar(); await esperar();
  const ordem = () => [...d.querySelectorAll('#linhas input[type=checkbox]')].map((cx) => cx.getAttribute('data-id'));
  const recuo = (id) => d.querySelector('input[data-id="' + id + '"]').closest('tr').children[1].style.paddingLeft;
  const o = ordem();
  // Projeto > Exportados > IRPF, e Proposta (link próprio) também dentro de Projeto
  assert.ok(o.indexOf('pasta1') < o.indexOf('sub1') && o.indexOf('sub1') < o.indexOf('arq1'), o.join(','));
  assert.ok(o.indexOf('pasta1') < o.indexOf('proprio'));
  assert.equal(o.length, LISTA.length, 'nenhum item some');
  assert.equal(recuo('pasta1'), '');
  assert.equal(recuo('sub1'), '40px');
  assert.equal(recuo('arq1'), '64px');
  assert.match(d.querySelector('input[data-id="pasta1"]').closest('tr').textContent, /3 itens dentro/);
  assert.match(d.querySelector('input[data-id="sub1"]').closest('tr').textContent, /1 item dentro/);

  // Com busca: plana, sem recuo nem contagem
  d.getElementById('busca').value = 'IRPF'; w.desenhar();
  assert.deepEqual(ordem(), ['arq1']);
  assert.equal(recuo('arq1'), '');
  d.getElementById('busca').value = ''; w.desenhar();
  assert.equal(recuo('arq1'), '64px');
});

test('limpeza #20: botão "Selecionar a pasta" com alvo de toque de pelo menos 24px', async () => {
  const w = carregar({ quemSouEu: () => ({}), buscarPagina: (c) => ({ arquivos: c === 'link' ? json(LISTA) : [], proxima: null }) });
  const d = w.document;
  w.verificar(); await esperar();
  d.getElementById('busca').value = 'IRPF'; w.desenhar();
  const b = [...d.querySelectorAll('#linhas button')].find((x) => /Selecionar a pasta/.test(x.textContent));
  assert.match(b.getAttribute('style'), /min-height:24px/);
});
