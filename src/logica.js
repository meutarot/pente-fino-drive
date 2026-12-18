// ===== Lógica da página (compartilhada pelas versões Apps Script e Web) =====
// Depende de um objeto global `api`, definido pelo adaptador de cada versão:
//   api.iniciar()                      -> Promise<{email}|{aviso}|null>  (ao abrir a página)
//   api.entrar()                       -> Promise<{email}>       (antes de verificar)
//   api.buscarPagina(categoria, token) -> Promise<{arquivos:[{nome,tipo,link,modificado,papel}], proxima}>
// categoria: 'publico' (visibility = anyoneCanFind) ou 'link' (visibility = anyoneWithLink)

var arquivos = [];
var filtroAtual = 'todos';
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
  var pub = arquivos.filter(function (a) { return a.categoria === 'publico'; }).length;
  $('nTotal').textContent = arquivos.length;
  $('nPub').textContent = pub;
  $('nLink').textContent = arquivos.length - pub;
  $('nEditor').textContent = arquivos.filter(function (a) { return a.editor; }).length;
  $('resultado').classList.remove('oculto');
  $('semNada').classList.toggle('oculto', arquivos.length > 0);
  $('blocoLista').classList.toggle('oculto', arquivos.length === 0);
  desenhar();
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
  var html = visiveis().map(function (a) {
    var tags = '';
    if (a.editor) tags += '<span class="tag t-editor">Qualquer pessoa pode editar</span>';
    if (a.sensivel) tags += '<span class="tag t-sens">Nome sugere dado sensível</span>';
    return '<tr>' +
      '<td><a href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(a.nome) + '</a><br>' + tags + '</td>' +
      '<td>' + esc(tipoAmigavel(a.tipo)) + '</td>' +
      '<td>' + (a.categoria === 'publico'
        ? '<span class="tag t-pub">Público na web</span>'
        : '<span class="tag t-link">Qualquer pessoa com o link</span>') + '</td>' +
      '<td><span class="tag t-papel">' + esc(PAPEIS[a.papel] || '—') + '</span></td>' +
      '<td class="data">' + esc(dataBr(a.modificado)) + '</td>' +
      '</tr>';
  }).join('');
  $('linhas').innerHTML = html ||
    '<tr><td colspan="5" style="color:var(--suave)">Nenhum arquivo com esse filtro.</td></tr>';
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

api.iniciar().then(mostrarConta).catch(function () { mostrarConta(null); });
