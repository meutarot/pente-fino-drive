/**
 * Pente fino: links abertos no meu Drive
 * Página (app da Web) que lista os arquivos de quem a abre que estão
 * "Públicos na web" ou com "Qualquer pessoa com o link".
 *
 * Só LÊ informações dos arquivos (permissão drive.metadata.readonly).
 * Não consegue abrir o conteúdo, mudar compartilhamento nem apagar nada.
 */

/**
 * Endereço do app "Pente fino: fechar links" (pasta apps-script-fechar/), se ele estiver publicado.
 * Cole aqui o URL que termina em /exec. Vazio = a página não mostra o atalho.
 */
const URL_FECHAR = '';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Pente fino: links abertos no meu Drive')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function quemSouEu() {
  const about = Drive.About.get({ fields: 'user(emailAddress,displayName)' });
  return about && about.user
    ? { email: about.user.emailAddress, nome: about.user.displayName, urlFechar: URL_FECHAR }
    : { email: '', nome: '', urlFechar: URL_FECHAR };
}

/**
 * O link "qualquer pessoa" deste item vem de uma pasta acima?
 * true = só herdado; false = está no próprio item; null = o Drive não informou.
 */
function herancaDe(permissao) {
  const d = permissao && permissao.permissionDetails;
  if (!d || !d.length) return null;
  return d.every(function (x) { return x.inherited === true; });
}

const CONSULTAS = {
  publico: "'me' in owners and trashed = false and visibility = 'anyoneCanFind'",
  link: "'me' in owners and trashed = false and visibility = 'anyoneWithLink'"
};

/** Busca uma página de resultados de uma categoria ("publico" ou "link"). */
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
