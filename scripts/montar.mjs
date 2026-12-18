// Gera as páginas finais das duas versões a partir de src/.
//   apps-script/Index.html, apps-script-fechar/Index.html e web/public/index.html
// Uso: node scripts/montar.mjs          (gera os arquivos)
//      node scripts/montar.mjs --checar (só confere se estão atualizados; sai com erro se não)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (p) => readFileSync(join(raiz, p), 'utf8');

const AVISO = '<!-- ARQUIVO GERADO por scripts/montar.mjs. Não edite aqui: edite src/ e rode "npm run montar". -->';

const pagina = ler('src/pagina.html');
const logica = ler('src/logica.js');

const versoes = [
  {
    saida: 'apps-script/Index.html',
    head: '<base target="_top">',
    adaptador: ler('src/adaptador-appsscript.js')
  },
  {
    saida: 'apps-script-fechar/Index.html',
    head: '<base target="_top">',
    adaptador: ler('src/adaptador-appsscript-fechar.js')
  },
  {
    saida: 'web/public/index.html',
    head: [
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<title>Pente fino: links abertos no meu Drive</title>',
      '<script src="/config.js"></script>',
      '<script src="https://accounts.google.com/gsi/client" async defer></script>'
    ].join('\n'),
    adaptador: ler('src/adaptador-web.js')
  }
];

const checar = process.argv.includes('--checar');
let desatualizado = false;

for (const v of versoes) {
  // split/join em vez de replace: evita que "$&" etc. no código seja interpretado
  const html = AVISO + '\n' + pagina
    .split('<!--@@HEAD@@-->').join(v.head)
    .split('/*@@ADAPTADOR@@*/').join(v.adaptador.trimEnd())
    .split('/*@@LOGICA@@*/').join(logica.trimEnd());
  const destino = join(raiz, v.saida);
  if (checar) {
    if (!existsSync(destino) || readFileSync(destino, 'utf8') !== html) {
      console.error('Desatualizado: ' + v.saida + ' (rode "npm run montar")');
      desatualizado = true;
    }
  } else {
    writeFileSync(destino, html);
    console.log('Gerado: ' + v.saida);
  }
}

if (desatualizado) process.exit(1);
