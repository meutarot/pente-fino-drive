// ===== Adaptador: versão Web (Railway) =====
// Login com Google Identity Services, direto no navegador. A página chama a
// Drive API do próprio navegador: os dados dos arquivos não passam pelo servidor.
// O servidor (web/server.js) só entrega a página e o /config.js com o Client ID.
var api = (function () {
  var ESCOPO = 'https://www.googleapis.com/auth/drive.metadata.readonly';
  var CONSULTAS = {
    publico: "'me' in owners and trashed = false and visibility = 'anyoneCanFind'",
    link: "'me' in owners and trashed = false and visibility = 'anyoneWithLink'"
  };
  var CAMPOS = 'nextPageToken, files(id,name,mimeType,webViewLink,modifiedTime,parents,' +
    'permissions(type,role,permissionDetails(inherited)))';
  var cfg = window.PENTE_FINO_CONFIG || {};
  var token = null;
  var validade = 0;

  function pedirToken() {
    return new Promise(function (ok, erro) {
      if (!cfg.clientId) return erro(new Error('GOOGLE_CLIENT_ID não configurado no servidor.'));
      if (!window.google || !google.accounts || !google.accounts.oauth2) {
        return erro(new Error('O login do Google não carregou. Recarregue a página.'));
      }
      var cliente = google.accounts.oauth2.initTokenClient({
        client_id: cfg.clientId,
        scope: ESCOPO,
        hd: cfg.dominio || undefined,
        callback: function (r) {
          if (r.error) return erro(new Error('Login não concluído: ' + r.error));
          token = r.access_token;
          validade = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
          ok(token);
        },
        error_callback: function (e) {
          erro(new Error(e && e.type === 'popup_closed' ? 'A janela de login foi fechada antes de terminar.' : 'Login não concluído.'));
        }
      });
      cliente.requestAccessToken();
    });
  }

  function garantirToken() {
    return token && Date.now() < validade ? Promise.resolve(token) : pedirToken();
  }

  function drive(caminho, params) {
    var url = 'https://www.googleapis.com/drive/v3/' + caminho + '?' + new URLSearchParams(params).toString();
    return fetch(url, { headers: { Authorization: 'Bearer ' + token } }).then(function (r) {
      if (r.status === 401) { token = null; throw new Error('Sua sessão expirou. Clique em verificar de novo.'); }
      if (!r.ok) return r.text().then(function (t) { throw new Error('Drive respondeu ' + r.status + ': ' + t.slice(0, 300)); });
      return r.json();
    });
  }

  return {
    iniciar: function () {
      return Promise.resolve({ aviso: 'Ao clicar em "Verificar meu Drive", o Google vai pedir para você entrar' +
        (cfg.dominio ? ' com sua conta @' + cfg.dominio : ' com sua conta') + '.' });
    },
    entrar: function () {
      return garantirToken()
        .then(function () { return drive('about', { fields: 'user(emailAddress,displayName)' }); })
        .then(function (a) {
          var email = a.user ? a.user.emailAddress : '';
          if (cfg.dominio && email && !email.toLowerCase().endsWith('@' + cfg.dominio.toLowerCase())) {
            token = null;
            throw new Error('Use sua conta @' + cfg.dominio + '. Você entrou com ' + email + '.');
          }
          return { email: email };
        });
    },
    buscarPagina: function (categoria, pageToken) {
      var q = CONSULTAS[categoria];
      if (!q) return Promise.reject(new Error('Categoria inválida: ' + categoria));
      var params = { q: q, pageSize: '200', orderBy: 'modifiedTime desc', fields: CAMPOS };
      if (pageToken) params.pageToken = pageToken;
      return garantirToken().then(function () { return drive('files', params); }).then(function (r) {
        var lista = (r.files || []).map(function (f) {
          var aberto = (f.permissions || []).filter(function (p) { return p.type === 'anyone'; })[0];
          var det = aberto && aberto.permissionDetails;
          var herdado = det && det.length ? det.every(function (x) { return x.inherited === true; }) : null;
          return { id: f.id, nome: f.name, tipo: f.mimeType, link: f.webViewLink, modificado: f.modifiedTime,
            papel: aberto ? aberto.role : '', pais: f.parents || [], herdado: herdado };
        });
        return { arquivos: lista, proxima: r.nextPageToken || null };
      });
    }
  };
})();
