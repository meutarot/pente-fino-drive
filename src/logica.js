// ===== Lógica da página (compartilhada pelas versões Apps Script e Web) =====
// Depende de um objeto global `api`, definido pelo adaptador de cada versão:
//   api.iniciar()                      -> Promise<{email}|{aviso}|null>  (ao abrir a página)
//   api.entrar()                       -> Promise<{email}>       (antes de verificar)
//   api.buscarPagina(categoria, token) -> Promise<{arquivos:[{id,nome,tipo,link,modificado,papel}], proxima}>
// categoria: 'publico' (visibility = anyoneCanFind) ou 'link' (visibility = anyoneWithLink)
// Só no app "fechar links" (api.modo === 'fechar'):
//   api.fecharLinks(ids)    -> Promise<[{id, ok, jaFechado?, anterior?:{role, allowFileDiscovery}, erro?}]>
//   api.reabrirLinks(itens) -> Promise<[{id, ok, erro?}]>   itens: [{id, role, allowFileDiscovery}]
// Na página de verificação, api.iniciar/entrar podem devolver {urlFechar} para mostrar o atalho.

var arquivos = [];
var filtroAtual = 'todos';
var MODO_FECHAR = api.modo === 'fechar';
var selecionados = {};      // id -> true
var ultimoLote = [];        // [{id, role, allowFileDiscovery}] do último fechamento, para desfazer
var LOTE = 50;              // arquivos por chamada ao servidor
var SENSIVEL = /contrat|cpf|cnpj|\brg\b|sal[aá]ri|holerite|folha|senha|login|acesso|financ|fatura|pagament|boleto|banc[oá]|extrato|nota fiscal|\bnf-?e?\b|cliente|propost|or[cç]amento|admiss|demiss|rescis|passaporte|cnh|documento|pessoal|confidencial|sigilos/i;
var TIPOS = {
  'application/vnd.google-apps.document': 'Documento',
  'application/vnd.google-apps.spreadsheet': 'Planilha',
  'application/vnd.google-apps.presentation': 'Apresentação',
  'application/vnd.google-apps.folder': 'Pasta',
  'application/vnd.google-apps.form': 'Formulário',
  'application/vnd.google-apps.drawing': 'Desenho',
  'application/vnd.google-apps.site': 'Site',
  'application/pdf': 'PDF'
};
var PAPEIS = { reader: 'Leitor', commenter: 'Comentarista', writer: 'Editor' };
var TEXTO_BUSCA = {
  publico: 'Procurando arquivos públicos na web…',
  link: 'Procurando arquivos com "qualquer pessoa com o link"…'
};

function $(id) { return document.getElementById(id); }

function tipoAmigavel(m) {
  if (TIPOS[m]) return TIPOS[m];
  if (!m) return 'Arquivo';
  if (m.indexOf('image/') === 0) return 'Imagem';
  if (m.indexOf('video/') === 0) return 'Vídeo';
  if (m.indexOf('audio/') === 0) return 'Áudio';
  if (/sheet|excel|csv/.test(m)) return 'Planilha (arquivo)';
  if (/word|document/.test(m)) return 'Documento (arquivo)';
  if (/presentation|powerpoint/.test(m)) return 'Apresentação (arquivo)';
  if (/zip|compressed|rar/.test(m)) return 'Compactado';
  return 'Arquivo';
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function dataBr(iso) {
  return iso ? new Date(iso).toLocaleDateString('pt-BR') : '';
}

function mostrarConta(u) {
  if (u && u.email) $('conta').textContent = 'Conta verificada: ' + u.email;
  else $('conta').textContent = u && u.aviso ? u.aviso : '';
  if (!MODO_FECHAR && u && typeof u.urlFechar === 'string' && u.urlFechar.indexOf('https://script.google.com/') === 0) {
    $('linkFechar').setAttribute('href', u.urlFechar);
    $('irFechar').classList.remove('oculto');
  }
}

function prepararModo() {
  if (!MODO_FECHAR) return;
  document.title = 'Pente fino: fechar links abertos';
  $('titulo').textContent = 'Pente fino: fechar links abertos';
  $('subtitulo').innerHTML = 'Marque os arquivos que <b>você é dono</b> e que não precisam mais ficar abertos para ' +
    '<b>qualquer pessoa com o link</b>. A página muda o acesso deles para <b>Restrito</b>.';
  $('garantia').innerHTML = '<strong>Esta página muda o compartilhamento, mas só do que você marcar.</strong>' +
    'Nada muda antes de você confirmar, e dá para desfazer logo depois. Ela só tira o acesso de ' +
    '"qualquer pessoa com o link": quem você adicionou pelo e-mail continua com acesso. ' +
    'Ela não abre o conteúdo nem apaga arquivos. O resultado aparece só para você, nesta tela.';
  $('btnVerificar').textContent = 'Listar meus links abertos';
  $('thSel').classList.remove('oculto');
  $('barraFechar').classList.remove('oculto');
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('confirmar').classList.contains('oculto')) fecharConfirmacao();
  });
}

function falhou(e) {
  var box = $('erro');
  box.textContent = 'Não foi possível concluir a verificação. Tire um print desta mensagem e envie para quem te mandou o link: ' +
    (e && e.message ? e.message : e);
  box.classList.remove('oculto');
  $('status').textContent = '';
  $('btnVerificar').disabled = false;
}

function buscarTudo(categoria, token) {
  return api.buscarPagina(categoria, token).then(function (r) {
    r.arquivos.forEach(function (a) {
      a.categoria = categoria;
      a.fechado = false;
      a.editor = a.papel === 'writer';
      a.sensivel = SENSIVEL.test(a.nome || '');
      a.atencao = a.editor || a.sensivel || categoria === 'publico';
      arquivos.push(a);
    });
    $('status').textContent = TEXTO_BUSCA[categoria] + ' ' + arquivos.length + ' encontrados até agora.';
    return r.proxima ? buscarTudo(categoria, r.proxima) : null;
  });
}

function verificar() {
  arquivos = [];
  selecionados = {};
  ultimoLote = [];
  $('feito').classList.add('oculto');
  $('erro').classList.add('oculto');
  $('btnVerificar').disabled = true;
  $('status').textContent = 'Conectando à sua conta Google…';
  api.entrar()
    .then(function (u) {
      mostrarConta(u);
      $('status').textContent = TEXTO_BUSCA.publico;
      return buscarTudo('publico', null);
    })
    .then(function () {
      $('status').textContent = TEXTO_BUSCA.link;
      return buscarTudo('link', null);
    })
    .then(function () {
      $('status').textContent = 'Verificação concluída em ' + new Date().toLocaleString('pt-BR') + '.';
      $('btnVerificar').disabled = false;
      $('btnVerificar').textContent = 'Verificar de novo';
      mostrar();
    })
    .catch(falhou);
}

function peso(a) {
  return (a.editor ? 0 : 4) + (a.categoria === 'publico' ? 0 : 2) + (a.sensivel ? 0 : 1);
}

function mostrar() {
  arquivos.sort(function (x, y) {
    return peso(x) - peso(y) || (y.modificado || '').localeCompare(x.modificado || '');
  });
  $('resultado').classList.remove('oculto');
  $('semNada').classList.toggle('oculto', arquivos.length > 0);
  $('blocoLista').classList.toggle('oculto', arquivos.length === 0);
  desenhar();
}

// Os números do topo contam só o que continua aberto (no app de fechar, os fechados saem da conta).
function atualizarNumeros() {
  var abertos = arquivos.filter(function (a) { return !a.fechado; });
  var pub = abertos.filter(function (a) { return a.categoria === 'publico'; }).length;
  $('nTotal').textContent = abertos.length;
  $('nPub').textContent = pub;
  $('nLink').textContent = abertos.length - pub;
  $('nEditor').textContent = abertos.filter(function (a) { return a.editor; }).length;
}

function filtrar(btn) {
  filtroAtual = btn.getAttribute('data-f');
  document.querySelectorAll('.chip').forEach(function (c) { c.classList.toggle('ativo', c === btn); });
  desenhar();
}

function visiveis() {
  var termo = $('busca').value.trim().toLowerCase();
  return arquivos.filter(function (a) {
    if (termo && (a.nome || '').toLowerCase().indexOf(termo) === -1) return false;
    if (filtroAtual === 'atencao') return a.atencao;
    if (filtroAtual === 'editor') return a.editor;
    if (filtroAtual === 'publico') return a.categoria === 'publico';
    return true;
  });
}

function desenhar() {
  atualizarNumeros();
  var html = visiveis().map(function (a) {
    var tags = '';
    if (a.fechado) tags += '<span class="tag t-fechado">Fechado agora</span>';
    if (a.editor && !a.fechado) tags += '<span class="tag t-editor">Qualquer pessoa pode editar</span>';
    if (a.sensivel) tags += '<span class="tag t-sens">Nome sugere dado sensível</span>';
    var sel = MODO_FECHAR
      ? '<td class="col-sel"><input type="checkbox" data-id="' + esc(a.id) + '"' +
        (selecionados[a.id] ? ' checked' : '') + (a.fechado ? ' disabled' : '') +
        ' aria-label="Selecionar ' + esc(a.nome) + '" onchange="alternar(this)"></td>'
      : '';
    return '<tr' + (a.fechado ? ' class="fechado"' : '') + '>' + sel +
      '<td><a href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(a.nome) + '</a><br>' + tags + '</td>' +
      '<td>' + esc(tipoAmigavel(a.tipo)) + '</td>' +
      '<td>' + (a.fechado
        ? '<span class="tag t-fechado">Restrito</span>'
        : a.categoria === 'publico'
          ? '<span class="tag t-pub">Público na web</span>'
          : '<span class="tag t-link">Qualquer pessoa com o link</span>') + '</td>' +
      '<td><span class="tag t-papel">' + esc(a.fechado ? '—' : (PAPEIS[a.papel] || '—')) + '</span></td>' +
      '<td class="data">' + esc(dataBr(a.modificado)) + '</td>' +
      '</tr>';
  }).join('');
  $('linhas').innerHTML = html ||
    '<tr><td colspan="' + (MODO_FECHAR ? 6 : 5) + '" style="color:var(--suave)">Nenhum arquivo com esse filtro.</td></tr>';
  atualizarBarra();
}

// ===== Seleção e fechamento (só no app "fechar links") =====

function porId(id) {
  for (var i = 0; i < arquivos.length; i++) if (arquivos[i].id === id) return arquivos[i];
  return null;
}

function idsSelecionados() {
  return Object.keys(selecionados).filter(function (id) { var a = porId(id); return a && !a.fechado; });
}

function atualizarBarra() {
  if (!MODO_FECHAR) return;
  var n = idsSelecionados().length;
  $('contSel').innerHTML = '<b>' + n + '</b> ' + (n === 1 ? 'selecionado' : 'selecionados');
  $('btnFechar').disabled = n === 0;
  var abertosVisiveis = visiveis().filter(function (a) { return !a.fechado; });
  $('selTodos').checked = abertosVisiveis.length > 0 && abertosVisiveis.every(function (a) { return selecionados[a.id]; });
}

function alternar(caixa) {
  var id = caixa.getAttribute('data-id');
  if (caixa.checked) selecionados[id] = true; else delete selecionados[id];
  atualizarBarra();
}

function selecionarTodos(marcar) {
  visiveis().forEach(function (a) {
    if (a.fechado) return;
    if (marcar) selecionados[a.id] = true; else delete selecionados[a.id];
  });
  desenhar();
}

function pedirConfirmacao() {
  var ids = idsSelecionados();
  if (!ids.length) return;
  $('tituloConfirmar').textContent = ids.length === 1
    ? 'Mudar 1 arquivo para Restrito?'
    : 'Mudar ' + ids.length + ' arquivos para Restrito?';
  $('listaConfirmar').innerHTML = ids.map(function (id) {
    var a = porId(id);
    return '<li>' + esc(a.nome) + ' <span style="color:var(--suave)">(' + esc(tipoAmigavel(a.tipo)) + ')</span></li>';
  }).join('');
  $('confirmar').classList.remove('oculto');
  $('btnConfirmar').disabled = false;
  $('btnConfirmar').focus();
}

function fecharConfirmacao() {
  $('confirmar').classList.add('oculto');
  $('btnFechar').focus();
}

function emLotes(lista, fn) {
  var resultados = [];
  var i = 0;
  function proximo() {
    if (i >= lista.length) return Promise.resolve(resultados);
    var lote = lista.slice(i, i + LOTE);
    i += LOTE;
    return fn(lote).then(function (r) { resultados = resultados.concat(r); return proximo(); });
  }
  return proximo();
}

function confirmarFechar() {
  var ids = idsSelecionados();
  $('btnConfirmar').disabled = true;
  $('confirmar').classList.add('oculto');
  $('btnFechar').disabled = true;
  $('status').textContent = 'Fechando ' + ids.length + (ids.length === 1 ? ' link…' : ' links…');
  emLotes(ids, api.fecharLinks).then(function (res) {
    ultimoLote = [];
    var falhas = [];
    res.forEach(function (r) {
      var a = porId(r.id);
      if (!a) return;
      if (r.ok) {
        a.fechado = true;
        delete selecionados[r.id];
        if (r.anterior) ultimoLote.push({ id: r.id, role: r.anterior.role, allowFileDiscovery: r.anterior.allowFileDiscovery });
      } else {
        falhas.push(a.nome + ': ' + (r.erro || 'erro desconhecido'));
      }
    });
    var ok = res.filter(function (r) { return r.ok; }).length;
    $('status').textContent = '';
    mostrarFeito(ok + (ok === 1 ? ' link fechado agora.' : ' links fechados agora.'), falhas, ultimoLote.length > 0);
    desenhar();
  }).catch(falhou);
}

function desfazer() {
  var itens = ultimoLote.slice();
  if (!itens.length) return;
  $('status').textContent = 'Reabrindo ' + itens.length + (itens.length === 1 ? ' link…' : ' links…');
  emLotes(itens, api.reabrirLinks).then(function (res) {
    var falhas = [];
    res.forEach(function (r) {
      var a = porId(r.id);
      if (!a) return;
      if (r.ok) a.fechado = false; else falhas.push(a.nome + ': ' + (r.erro || 'erro desconhecido'));
    });
    ultimoLote = [];
    var ok = res.filter(function (r) { return r.ok; }).length;
    $('status').textContent = '';
    mostrarFeito('Desfeito: ' + ok + (ok === 1 ? ' link voltou' : ' links voltaram') + ' a ficar aberto(s) como antes.', falhas, false);
    desenhar();
  }).catch(falhou);
}

function mostrarFeito(texto, falhas, podeDesfazer) {
  var html = '<span>' + esc(texto) + '</span>';
  if (podeDesfazer) html += '<button class="sec" onclick="desfazer()">Desfazer</button>';
  if (falhas.length) {
    html += '<div style="flex-basis:100%;color:var(--alerta)">Não foi possível mudar: ' +
      falhas.map(esc).join('; ') + '</div>';
  }
  $('feito').innerHTML = html;
  $('feito').classList.remove('oculto');
}

function baixarCsv() {
  var cab = ['Nome', 'Tipo', 'Quem acessa', 'Permissão', 'Modificado', 'Atenção', 'Link'];
  var linhas = arquivos.map(function (a) {
    var aviso = [a.editor ? 'Qualquer pessoa pode editar' : '', a.sensivel ? 'Nome sugere dado sensível' : '']
      .filter(Boolean).join('; ');
    return [a.nome, tipoAmigavel(a.tipo), a.categoria === 'publico' ? 'Público na web' : 'Qualquer pessoa com o link',
      PAPEIS[a.papel] || '', dataBr(a.modificado), aviso, a.link];
  });
  var csv = [cab].concat(linhas).map(function (l) {
    return l.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';');
  }).join('\r\n');
  var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'links-abertos-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
}

prepararModo();
api.iniciar().then(mostrarConta).catch(function () { mostrarConta(null); });
