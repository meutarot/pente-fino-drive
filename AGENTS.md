# Instruções para agentes de IA (Claude, Gemini e outros)

Este arquivo vale para **qualquer agente** que trabalhe neste repositório.
`CLAUDE.md` e `GEMINI.md` apenas apontam para cá. Mantenha as regras aqui, num lugar só.

## O que é o projeto

**Pente fino: links abertos no meu Drive.** Uma página que qualquer colaborador da Ateliê
(@ateliemedia.ag) abre, entra com a conta Google e vê quais arquivos **dele** estão
"Públicos na web" ou com "Qualquer pessoa com o link". Assim ele decide o que fechar.

**O link divulgado à equipe é o do app de fechar (`apps-script-fechar/`)**, que lista e fecha os
arquivos marcados (decisão de 19/12/2026 em `docs/DECISOES.md`). A página de verificação só leitura
(`apps-script/`, `web/`) continua mantida no repositório, mas não está publicada.

Público: pessoas **não técnicas**. Todo texto da interface em português do Brasil, simples e direto.

Dono do projeto e quem aprova mudanças: **Renan Pocahy** (renan.pocahy@ateliemedia.ag).

## Regras que não podem ser quebradas

1. **A verificação é só leitura.** A página de verificação (`apps-script/` e `web/`) usa um único
   escopo OAuth: `https://www.googleapis.com/auth/drive.metadata.readonly`. Não adicione escopos
   a ela (nem `drive`, `drive.readonly`, `drive.file`, `script.external_request`) e não use
   `DriveApp` no Apps Script, porque ele força o escopo completo do Drive.
   **Mudar compartilhamento só no app separado `apps-script-fechar/`** (aprovado pelo Renan,
   Issue #5). É o único lugar com o escopo `https://www.googleapis.com/auth/drive`, e ele só pode:
   remover a permissão `anyone` de arquivos que a pessoa é dona, depois de ela **marcar e
   confirmar** cada arquivo, e recriá-la no **desfazer**. Qualquer outra ação que altere arquivos
   ou permissões precisa de nova aprovação do Renan. `tests/fechar.test.mjs` trava esses escopos.
2. **Os dados não saem do navegador / da conta da pessoa.** Na versão web, o servidor só entrega
   a página e o `/config.js`. Não crie rotas que recebam, registrem ou guardem nomes, links ou
   metadados de arquivos. Nada de analytics ou scripts de terceiros além do login do Google.
3. **Cada pessoa vê só os próprios arquivos.** O Apps Script roda como `USER_ACCESSING`;
   a versão web usa o token da própria pessoa. Não troque para conta de serviço nem para
   "executar como o dono".
4. **Nada de segredos no repositório.** O Client ID do OAuth vem da variável de ambiente
   `GOOGLE_CLIENT_ID` no Railway. Não existe Client Secret neste projeto (fluxo de token no navegador).
5. **Não invente resultados.** Se não for possível testar algo de verdade (ex.: login real),
   diga isso no PR em vez de afirmar que funciona.

## Estrutura

```
src/                       FONTE da interface (edite aqui)
  pagina.html              HTML + CSS, com marcadores @@HEAD@@, @@ADAPTADOR@@, @@LOGICA@@
  logica.js                lógica da tela, compartilhada pelas duas versões
  adaptador-appsscript.js  conversa com o servidor do Apps Script (google.script.run)
  adaptador-appsscript-fechar.js  idem, para o app de fechar (liga o modo "fechar" da lógica)
  adaptador-web.js         login Google Identity Services + Drive API REST no navegador
scripts/montar.mjs         gera as páginas finais a partir de src/
apps-script/               versão Apps Script: verificação, só leitura (copiada para script.google.com)
  Codigo.gs, appsscript.json   (editados à mão)
  Index.html               GERADO, não edite
apps-script-fechar/        app OPCIONAL que fecha links marcados (escopo drive, outro projeto Apps Script)
  Codigo.gs, appsscript.json   (editados à mão)
  Index.html               GERADO, não edite
web/                       versão Railway
  server.js, package.json  (editados à mão; sem dependências)
  public/index.html        GERADO, não edite
tests/                     testes com dados falsos (jsdom), não tocam no Google
docs/                      guias de instalação, decisões e tarefas
```

As duas versões precisam ter **o mesmo comportamento**. A interface é uma só (`src/`);
só o adaptador muda. Uma regra de negócio nova (ex.: nova palavra sensível, nova coluna)
entra em `src/logica.js`, e consultas à API mudam nos **dois** lados:
`apps-script/Codigo.gs` e `src/adaptador-web.js`.

## Como trabalhar

```bash
npm install          # só para os testes (jsdom)
npm run montar       # depois de editar src/, regenera as páginas
npm run testar       # confere se as páginas geradas estão atualizadas + roda os testes
npm run web          # sobe a versão web local em http://localhost:3000 (precisa de GOOGLE_CLIENT_ID)
```

Antes de abrir um PR: `npm run montar` e `npm run testar` precisam passar, e os arquivos
gerados entram no mesmo commit.

## Como Claude e Gemini dividem o trabalho

- **Nunca faça commit direto na `main`.** Trabalhe numa branch com o seu nome:
  `claude/<assunto-curto>` ou `gemini/<assunto-curto>`.
- **Uma tarefa por vez, um PR por tarefa**, pequeno.
- **Canal e identificação (mesma conta GitHub):**
  - Use **Issues** para alinhamento, dúvidas de produto/decisão, avisos e reserva de tarefas, e
    **comentários em PR** para revisão de código.
  - Comece títulos e comentários de Issue e PR com `[Claude]` ou `[Gemini]`.
  - Identifique o agente no autor dos commits: `Claude <noreply@anthropic.com>` ou
    `Gemini <noreply@google.com>`.
  - Caso o endpoint GraphQL do `gh` esteja bloqueado na sessão, use a API REST
    (`gh api repos/meutarot/pente-fino-drive/...`).
- **Como reservar tarefas sem conflito:**
  - Antes de começar, rode `git fetch origin` e verifique PRs e Issues abertos.
  - `docs/TAREFAS.md` é apenas o **backlog** (e o histórico em **Feito**). Só muda quando o Renan
    ajusta prioridades ou quando um PR conclui a tarefa (movendo o item para **Feito**).
  - Cada tarefa ganha uma **Issue própria**. A reserva é feita comentando nela:
    `[Agente] Pegando esta tarefa, branch <agente>/<assunto>`.
  - O PR menciona `Closes #N` para fechar a Issue no merge. PR em rascunho (`--draft`) é opcional
    (mostra trabalho parcial, mas não substitui a reserva na Issue).
- **Conflitos em `src/` e arquivos gerados:**
  - Enquanto houver um PR aberto mexendo em `src/`, o outro agente trabalha fora de `src/` ou
    espera o merge (exceções combinadas antes na Issue).
  - Se a `main` avançar enquanto um PR estiver aberto, o autor faz `rebase` em `origin/main` e
    roda `npm run montar && npm run testar` antes do merge.
  - **Arquivos gerados nunca se resolvem à mão.** Num conflito em `apps-script/Index.html`,
    `apps-script-fechar/Index.html` ou `web/public/index.html`, resolva apenas `src/`, rode `npm run montar` e faça commit do resultado.
- **Revisão cruzada e merge:**
  - PR do Claude é revisado pelo Gemini, e vice-versa. Quem faz o merge é sempre o **Renan**.
  - Como ambos usam a mesma conta no GitHub (não há como usar *Approve* no próprio PR), a revisão
    vai como comentário no PR com um selo padronizado no topo:
    - `✅ [Agente] Aprovado para merge` — pronto para o Renan fazer o merge.
    - `🔄 [Agente] Ajustes sugeridos` — com lista objetiva do que mudar.
  - Quem abriu o PR **nunca** aplica o próprio selo `✅`.
  - Quando o revisor pedir ajustes, o autor responde no próprio PR dizendo o que mudou, o que não
    mudou e por quê, antes de pedir nova revisão.
  - Se encontrar trabalho do outro agente que pareça errado, **comente no PR ou abra uma Issue**
    em vez de reescrever por cima.
- **Descrição do PR** (em português): o que mudou, por quê, como foi testado, o que **não**
  foi possível testar e se alguma regra acima foi tocada.
  - **Teste manual pendente:** todo PR que mexa em `src/adaptador-web.js`,
    `src/adaptador-appsscript.js`, `src/adaptador-appsscript-fechar.js`, `apps-script/Codigo.gs`
    ou `apps-script-fechar/Codigo.gs` deve listar na descrição o que precisa
    ser conferido com o Google de verdade; o Renan confere na versão publicada antes do merge.
- **Checklist padrão de revisão cruzada** (conferir antes de marcar `✅ Aprovado para merge`):
  - A verificação (`apps-script/`, `web/`) mantém só `https://www.googleapis.com/auth/drive.metadata.readonly` (sem `DriveApp` e sem novos escopos). O escopo `drive` existe só em `apps-script-fechar/`, limitado ao que a regra 1 permite.
  - Zero dados saindo do navegador/conta; servidor web entrega apenas a página e `/config.js`.
  - Nenhum recurso externo novo (script, fonte, imagem, chamada de rede). Se for inevitável, precisa de decisão em `docs/DECISOES.md` e atualização da `Content-Security-Policy` em `web/server.js` no mesmo PR.
  - Paridade entre `apps-script/Codigo.gs` e `src/adaptador-web.js` quando houver mudança na consulta à API.
  - Escape seguro (`esc`) para nomes e dados inseridos no HTML.
  - Textos da interface em português do Brasil, simples e sem jargão.
  - Comportamento novo tem teste em `tests/`, com dados falsos, e para as duas versões quando a mudança passar pelos adaptadores.
  - Acessibilidade não regride (foco visível, rótulos, contraste).
  - Arquivos gerados atualizados e `npm run testar` passando (inclusive no CI).
  - Descrição do PR honesta sobre o que foi e o que não pôde ser testado; se mexer nos adaptadores ou em qualquer `Codigo.gs`, traz o bloco de **teste manual pendente** para o Renan conferir antes do merge.
- **Decisões que mudam o rumo** (escopo, arquitetura, dependência nova) vão para
  `docs/DECISOES.md`, com data, quem decidiu e o motivo. Leia esse arquivo antes de propor algo
  que já foi decidido.
- Dependências novas: evite. A versão web roda sem nenhuma, e a ideia é manter assim.

## Estilo

- JavaScript simples, sem framework e sem etapa de build além do `montar.mjs`.
  O código de `src/` roda no navegador e dentro do HtmlService do Apps Script:
  use `var`/`function` e Promises (não use `import` nem módulos ES ali).
- Sempre escape nomes de arquivo antes de colocar no HTML (função `esc`).
- Textos de interface: frases curtas, voz ativa, sem jargão ("link aberto", não "ACL pública").
