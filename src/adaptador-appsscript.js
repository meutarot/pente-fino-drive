// ===== Adaptador: versão Apps Script =====
// Chama as funções do servidor (apps-script/Codigo.gs) via google.script.run.
// O login já aconteceu quando a pessoa abriu o link do app da Web.
var api = (function () {
  function chamar(nome) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (ok, erro) {
      var r = google.script.run.withSuccessHandler(ok).withFailureHandler(erro);
      r[nome].apply(r, args);
    });
  }
  return {
    iniciar: function () { return chamar('quemSouEu'); },
    entrar: function () { return chamar('quemSouEu'); },
    buscarPagina: function (categoria, token) { return chamar('buscarPagina', categoria, token); }
  };
})();
