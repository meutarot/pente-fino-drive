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

/** Igual à página de verificação: uma página de resultados de "publico" ou "link". */
function buscarPagina(categoria, pageToken) {
  const q = CONSULTAS[categoria];
  if (!q) throw new Error('Categoria inválida: ' + categoria);
  const args = {
    q: q,
    pageSize: 200,
    orderBy: 'modifiedTime desc',
    fields: 'nextPageToken, files(id,name,mimeType,webViewLink,modifiedTime,permissions(type,role))'
  };
  if (pageToken) args.pageToken = pageToken;
  const r = Drive.Files.list(args);
  const arquivos = (r.files || []).map(function (f) {
    const aberto = (f.permissions || []).filter(function (p) { return p.type === 'anyone'; })[0];
    return {
      id: f.id,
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
  return Drive.Files.get(id, { fields: 'id,name,ownedByMe,permissions(id,type,role,allowFileDiscovery)' });
}

/**
 * Remove a permissão "qualquer pessoa" dos arquivos indicados.
 * Devolve, para cada um, o estado anterior (para desfazer) ou o motivo da falha.
 */
function fecharLinks(ids) {
  validarIds(ids);
  return ids.map(function (id) {
    try {
      const f = lerArquivo(id);
      if (!f.ownedByMe) return { id: id, ok: false, erro: 'você não é dono deste arquivo' };
      const p = (f.permissions || []).filter(function (x) { return x.type === 'anyone'; })[0];
      if (!p) return { id: id, ok: true, jaFechado: true };
      Drive.Permissions.remove(id, p.id);
      return { id: id, ok: true, anterior: { role: p.role, allowFileDiscovery: !!p.allowFileDiscovery } };
    } catch (e) {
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
