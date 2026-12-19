# Decisões

Registro das decisões que mudam o rumo do projeto. A mais recente fica no topo.
Formato: data, quem decidiu, decisão, motivo.

## 2026-12-19: Renan: o app de fechar links passa a ser o único link divulgado à equipe
- **Decisão:** a equipe recebe só o link do app `apps-script-fechar/`, que lista os links abertos e
  permite fechar os marcados. A página de verificação (`apps-script/`, só leitura) continua no
  repositório, mas **não está publicada**: o Renan colocou o app de fechar no projeto Apps Script
  que antes servia a verificação, para manter o mesmo link. A versão Web segue em espera.
- **Motivo:** o Renan prefere uma ferramenta só, que já resolve o problema, em vez de verificar
  num lugar e fechar em outro.
- **Consequências aceitas:** todo mundo autoriza o escopo `drive` ("ver, editar, criar e excluir")
  no primeiro acesso, inclusive quem só quer conferir. A mensagem para a equipe **não pode** dizer
  que a ferramenta "só lê" ou "não muda nada": ela explica que só muda o que a pessoa marcar e
  confirmar. As regras de segurança do app de fechar (regra 1 do `AGENTS.md`) continuam valendo.

## 2026-12-18: Renan: função opcional para fechar links, num app separado
- **Decisão (Issue #5):** criar o app `apps-script-fechar/`, que muda para Restrito os arquivos que a
  pessoa marcar, com confirmação que lista os arquivos e opção de desfazer. Ele usa o escopo `drive`
  e fica **separado** da página de verificação, que continua só com `drive.metadata.readonly`.
- **Motivo:** fechar à mão é trabalhoso quando há muitos arquivos. Mas o Google não tem um escopo
  "só fechar links", e o escopo `drive` mostra "ver, editar, criar e excluir todos os seus arquivos".
  Separar mantém a promessa "esta página só olha" para quem só quer verificar.
- **Limites:** o servidor confere de novo cada arquivo (precisa ser dono e o link ainda aberto) e só
  remove a permissão `anyone`. O estado para desfazer fica só na memória da página. A versão Web não
  tem essa função (está em espera).

## 2026-12-18: Renan + Claude: a Ateliê não usa Google Workspace, então seguimos com o Apps Script e o aviso
- **Contexto (teste real, Issue #3):** as contas @ateliemedia.ag são contas Google comuns, não
  Workspace. Por isso: (1) não existe a opção "Interno" no Google Cloud nem acesso "só o domínio"
  no Apps Script; (2) `drive.metadata.readonly` é um escopo **restrito**, e todo app externo que
  o usa mostra "O Google não verificou este app" até passar pela verificação de escopo restrito.
- **Decisão:** usar a versão Apps Script com acesso "Qualquer pessoa com uma Conta do Google"
  (`"access": "ANYONE"`) e explicar o aviso na mensagem que acompanha o link. Não submeter à
  verificação do Google por enquanto.
- **Consequência para a versão Web:** sem Workspace, ela teria o mesmo aviso e ainda ficaria no
  modo "Teste" (cada colega cadastrado como usuário de teste). Fica em espera. Volta a fazer
  sentido se a Ateliê migrar para o Workspace ou se a verificação do Google for feita.

## 2026-12-18: Renan + Claude + Gemini: protocolo de trabalho conjunto e teste manual pendente
- **Decisão:** formalizar em `AGENTS.md` o fluxo de colaboração entre Claude e Gemini (Issue #1):
  identificação explícita com `[Claude]`/`[Gemini]` e autoria de commits; revisão cruzada via
  comentário com selos (`✅ [Agente] Aprovado para merge` / `🔄 [Agente] Ajustes sugeridos`) e
  checklist padrão; reserva de tarefas em Issues próprias mantendo `docs/TAREFAS.md` apenas como
  backlog e histórico de itens concluídos; regra de não editar `src/` em paralelo nem resolver
  arquivos gerados à mão; e exigência de **teste manual pendente** na descrição de qualquer PR que
  mexa em `src/adaptador-web.js`, `src/adaptador-appsscript.js` ou `apps-script/Codigo.gs`, para o
  Renan conferir na versão publicada antes do merge.
- **Motivo:** os dois agentes compartilham a mesma conta GitHub do Renan (o que impede *Approve*
  nativo e exige identificação clara), editar `docs/TAREFAS.md` a cada início de tarefa geraria
  conflitos constantes, e os testes automatizados usam dados falsos e não cobrem login real, Drive
  API real nem o comportamento dentro do HtmlService.

## 2026-12-18: Renan + Claude: duas versões com a mesma interface
- **Decisão:** manter a versão Apps Script e a versão Web (Railway). A interface fica em `src/` e é
  montada para as duas pelo `scripts/montar.mjs`.
- **Motivo:** o Apps Script não exige nenhuma configuração no Google Cloud, e a versão Web permite
  domínio próprio e evolução como ferramenta interna. Uma interface só evita que as duas divirjam.
- **Atualização:** a versão Web ficou em espera (ver a decisão acima, sobre o Workspace).

## 2026-12-18: Renan + Claude: busca pela Drive API com `visibility`
- **Decisão:** consultar `visibility = 'anyoneCanFind'` e `visibility = 'anyoneWithLink'` na
  Drive API v3, em vez de percorrer todos os arquivos com `DriveApp`.
- **Motivo:** resultado em segundos e sem o limite de 6 minutos. Além disso, permite usar só o escopo
  `drive.metadata.readonly` (o `DriveApp` exigia o escopo completo, com o aviso "ver, editar, criar
  e excluir").

## 2026-12-18: Renan: ferramenta só de verificação
- **Decisão:** a ferramenta lista e explica como fechar o link, mas não altera compartilhamento.
- **Motivo:** segurança e confiança da equipe. Qualquer recurso de alteração precisa de nova decisão aqui.
- **Atualização:** a página de verificação continua só lendo; fechar links virou um app separado e opcional (ver a decisão do topo, Issue #5).

## 2026-12-18: Renan: repositório privado em `meutarot`
- **Decisão:** `meutarot/pente-fino-drive`, privado.
