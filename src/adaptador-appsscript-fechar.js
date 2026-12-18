// ===== Adaptador: app Apps Script "fechar links" (apps-script-fechar/Codigo.gs) =====
// Igual ao adaptador da verificação, mais as funções que mudam o compartilhamento.
var api = (function () {
  function chamar(nome) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (ok, erro) {
      var r = google.script.run.withSuccessHandler(ok).withFailureHandler(erro);
      r[nome].apply(r, args);
    });
  }
  return {
    modo: 'fechar',
    iniciar: function () { return chamar('quemSouEu'); },
    entrar: function () { return chamar('quemSouEu'); },
    buscarPagina: function (categoria, token) { return chamar('buscarPagina', categoria, token); },
    fecharLinks: function (ids) { return chamar('fecharLinks', ids); },
    reabrirLinks: function (itens) { return chamar('reabrirLinks', itens); }
  };
})();
