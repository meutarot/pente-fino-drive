/**
 * Pente fino: fechar links (app OPCIONAL, separado da página de verificação)
 *
 * Lista os arquivos de quem abre que estão "Públicos na web" ou com "Qualquer pessoa com o link"
 * e muda para Restrito os que a pessoa marcar e confirmar. Permite desfazer.
 *
 * Usa o escopo https://www.googleapis.com/auth/drive (o menor do Google que permite remover a
 * permissão "qualquer pessoa" de arquivos que o app não criou). Por isso fica separado: quem só
 * quer verificar nunca precisa dar essa permissão. Aprovado pelo Renan na Issue #5.
 *
 * Só mexe em permissões do tipo "anyone" de arquivos que a pessoa é dona. Não toca em pessoas,
 * grupos ou domínios adicionados, não abre conteúdo e não apaga arquivos.
 */

const LIMITE_POR_CHAMADA = 100;
const PAPEIS_VALIDOS = ['reader', 'commenter', 'writer'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Pente fino: fechar links abertos')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function quemSouEu() {
  const about = Drive.About.get({ fields: 'user(emailAddress,displayName)' });
  return about && about.user
    ? { email: about.user.emailAddress, nome: about.user.displayName }
    : { email: '', nome: '' };
}

const CONSULTAS = {
  publico: "'me' in owners and trashed = false and visibility = 'anyoneCanFind'",
  link: "'me' in owners and trashed = false and visibility = 'anyoneWithLink'"
};

/**
 * O link "qualquer pessoa" deste item vem de uma pasta acima?
 * true = só herdado; false = está no próprio item; null = o Drive não informou.
 */
function herancaDe(permissao) {
  const d = permissao && permissao.permissionDetails;
  if (!d || !d.length) return null;
  return d.every(function (x) { return x.inherited === true; });
}

/** Igual à página de verificação: uma página de resultados de "publico" ou "link". */
function buscarPagina(categoria, pageToken) {
  const q = CONSULTAS[categoria];
  if (!q) throw new Error('Categoria inválida: ' + categoria);
  const args = {
    q: q,
    pageSize: 200,
    orderBy: 'modifiedTime desc',
    fields: 'nextPageToken, files(id,name,mimeType,webViewLink,modifiedTime,parents,' +
      'permissions(type,role,permissionDetails(inherited)))'
  };
  if (pageToken) args.pageToken = pageToken;
  const r = Drive.Files.list(args);
  const arquivos = (r.files || []).map(function (f) {
    const aberto = (f.permissions || []).filter(function (p) { return p.type === 'anyone'; })[0];
    return {
      id: f.id,
      pais: f.parents || [],
      herdado: herancaDe(aberto),
      nome: f.name,
      tipo: f.mimeType,
      link: f.webViewLink,
      modificado: f.modifiedTime,
      papel: aberto ? aberto.role : ''
    };
  });
  return { arquivos: arquivos, proxima: r.nextPageToken || null };
}

function validarIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) throw new Error('Nenhum arquivo selecionado.');
  if (ids.length > LIMITE_POR_CHAMADA) throw new Error('Selecione no máximo ' + LIMITE_POR_CHAMADA + ' arquivos por vez.');
  ids.forEach(function (id) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{10,}$/.test(id)) throw new Error('Identificador de arquivo inválido.');
  });
}

/** Lê de novo o arquivo no servidor (não confia no que veio da página). */
function lerArquivo(id) {
  return Drive.Files.get(id, {
    fields: 'id,name,ownedByMe,parents,permissions(id,type,role,allowFileDiscovery,permissionDetails(inherited))'
  });
}

const PROFUNDIDADE_MAX = 20;

/**
 * Sobe pelas pastas acima do item até achar de onde vem o link "qualquer pessoa":
 * a pasta mais alta, na cadeia, que ainda tem a permissão "anyone".
 * Só lê. Devolve { id, nome, minha, dono, link } ou null se não der para descobrir.
 * `cache` evita reler a mesma pasta quando vários arquivos estão nela.
 */
function acharOrigem(item, cache) {
  let origem = null;
  let primeiraDeOutro = null;
  let pais = item.parents || [];
  for (let n = 0; n < PROFUNDIDADE_MAX && pais.length; n++) {
    const id = pais[0];
    let pasta = cache[id];
    if (pasta === undefined) {
      try {
        pasta = Drive.Files.get(id, {
          fields: 'id,name,ownedByMe,parents,webViewLink,owners(displayName,emailAddress),permissions(type)'
        });
      } catch (e) {
        pasta = null;
      }
      cache[id] = pasta;
    }
    if (!pasta) break;
    const resumo = {
      id: pasta.id,
      nome: pasta.name,
      minha: pasta.ownedByMe === true,
      dono: pasta.owners && pasta.owners[0] ? (pasta.owners[0].displayName || pasta.owners[0].emailAddress || '') : '',
      link: pasta.webViewLink || ''
    };
    if (!resumo.minha && !primeiraDeOutro) primeiraDeOutro = resumo;
    const temAnyone = (pasta.permissions || []).some(function (x) { return x.type === 'anyone'; });
    if (temAnyone) origem = resumo;
    else if (pasta.permissions) break; // pasta sem link aberto: a origem já ficou para trás
    pais = pasta.parents || [];
  }
  // Sem permissão para ver o compartilhamento da pasta (é de outra pessoa): aponta a primeira pasta de outro dono.
  return origem || primeiraDeOutro;
}

function ehErroDeHeranca(e) {
  return /inherited/i.test(String(e && e.message ? e.message : e));
}

/**
 * Remove a permissão "qualquer pessoa" dos arquivos indicados.
 * Devolve, para cada um, o estado anterior (para desfazer) ou o motivo da falha.
 */
function fecharLinks(ids) {
  validarIds(ids);
  const cache = {};
  return ids.map(function (id) {
    let f = null;
    try {
      f = lerArquivo(id);
      if (!f.ownedByMe) return { id: id, ok: false, erro: 'você não é dono deste arquivo' };
      const p = (f.permissions || []).filter(function (x) { return x.type === 'anyone'; })[0];
      if (!p) return { id: id, ok: true, jaFechado: true };
      // Link herdado de uma pasta acima: o Drive não deixa remover aqui. Nem tenta.
      if (herancaDe(p) === true) return { id: id, ok: false, herdado: true, origem: acharOrigem(f, cache) };
      Drive.Permissions.remove(id, p.id);
      return { id: id, ok: true, anterior: { role: p.role, allowFileDiscovery: !!p.allowFileDiscovery } };
    } catch (e) {
      if (f && ehErroDeHeranca(e)) return { id: id, ok: false, herdado: true, origem: acharOrigem(f, cache) };
      return { id: id, ok: false, erro: String(e && e.message ? e.message : e) };
    }
  });
}

/** Desfazer: recria a permissão "qualquer pessoa" com o mesmo papel e visibilidade de antes. */
function reabrirLinks(itens) {
  if (!Array.isArray(itens)) throw new Error('Pedido inválido.');
  validarIds(itens.map(function (i) { return i && i.id; }));
  return itens.map(function (item) {
    try {
      if (PAPEIS_VALIDOS.indexOf(item.role) === -1) return { id: item.id, ok: false, erro: 'permissão anterior inválida' };
      const f = lerArquivo(item.id);
      if (!f.ownedByMe) return { id: item.id, ok: false, erro: 'você não é dono deste arquivo' };
      const jaAberto = (f.permissions || []).some(function (x) { return x.type === 'anyone'; });
      if (!jaAberto) {
        Drive.Permissions.create(
          { type: 'anyone', role: item.role, allowFileDiscovery: item.allowFileDiscovery === true },
          item.id
        );
      }
      return { id: item.id, ok: true };
    } catch (e) {
      return { id: item.id, ok: false, erro: String(e && e.message ? e.message : e) };
    }
  });
}
