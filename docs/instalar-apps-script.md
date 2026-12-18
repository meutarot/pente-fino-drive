# Instalar a versão Apps Script

Quem instala faz isso uma vez só. Depois, é só mandar o link para a equipe.

> **A Ateliê não usa Google Workspace.** Cada pessoa tem uma conta Google comum com o e-mail
> da empresa. Por isso, **todo mundo vê a tela "O Google não verificou este app" no primeiro
> acesso**, inclusive quem instalou. Isso é esperado (veja "Aviso de app não verificado" no fim).

## 1. Criar o projeto
1. Abra https://script.google.com e clique em **Novo projeto**.
2. Clique em **Projeto sem título** e renomeie para **Pente fino links abertos**.

## 2. Mostrar o arquivo de configuração
1. Na barra da esquerda, clique na engrenagem (**Configurações do projeto**).
2. Marque **"Mostrar arquivo de manifesto 'appsscript.json' no editor"**.
3. Volte para o editor (ícone `< >`).

## 3. Colar os três arquivos
1. **appsscript.json**: abra, apague tudo e cole o conteúdo de `apps-script/appsscript.json`.
2. **Código.gs**: apague tudo e cole o conteúdo de `apps-script/Codigo.gs`.
3. **Index**: clique no **+** ao lado de "Arquivos" > **HTML**, dê o nome `Index`
   (sem ".html", com I maiúsculo), apague o conteúdo e cole `apps-script/Index.html`.
4. Salve (ícone de disquete).

## 4. Publicar como app da Web
1. Clique em **Implantar** > **Nova implantação**.
2. Na engrenagem ao lado de "Selecionar tipo", escolha **App da Web**.
3. Descrição: `versão 1`.
4. **Executar como:** *Usuário que acessa o app da Web*.
5. **Quem pode acessar:** *Qualquer pessoa com uma Conta do Google*. A pessoa precisa entrar
   com a conta dela, e cada uma vê só os próprios arquivos. Não escolha "Qualquer pessoa"
   (sem login), porque essa opção não funciona com "Executar como usuário que acessa".
6. Clique em **Implantar** e autorize. Vai aparecer "(Unverified)" e depois a tela vermelha
   "O Google não verificou este app": clique em **Acessar … (não seguro)**. A permissão pedida
   deve ser só "ver informações sobre seus arquivos do Google Drive". Se aparecer "editar" ou
   "excluir", pare: o `appsscript.json` não foi aplicado.
7. Copie o **URL do app da Web**, que termina em `/exec`.

## 5. Testar e compartilhar
1. Abra o link, clique em **Verificar meu Drive** e confira o resultado com a sua conta.
2. Mande o link para a equipe **junto com a explicação do aviso** (modelo abaixo).

## Atualizar depois de uma mudança no repositório
1. Cole os arquivos novos por cima dos antigos e salve.
2. **Implantar** > **Gerenciar implantações** > lápis > **Versão: Nova versão** > **Implantar**.
   O link continua o mesmo.

## Se algo der errado
- **"Não foi possível concluir a verificação… Drive is not defined"**: o `appsscript.json` não foi
  colado ou salvo. Ele é o que ativa o serviço avançado do Drive.
- **Colega não consegue abrir**: confira se "Quem pode acessar" está como *Qualquer pessoa com
  uma Conta do Google* e se a pessoa está logada na conta certa. Com várias contas no navegador,
  vale abrir numa janela anônima e entrar só com a conta da Ateliê.

## Aviso de app não verificado

Ele aparece porque a permissão usada (`drive.metadata.readonly`), mesmo sendo só de leitura, está
na lista de escopos **restritos** do Google. Sem Google Workspace, não existe a opção "Interno"
que dispensa o aviso, e remover o aviso exigiria a verificação de escopo restrito do Google
(com avaliação de segurança), que é pesada demais para uma ferramenta interna.

O aviso aparece **uma vez por pessoa**. Modelo de mensagem para a equipe:

> Oi, pessoal! Criei uma página que mostra quais arquivos do **seu** Google Drive estão abertos
> para "qualquer pessoa com o link". Leva 1 minuto: [LINK]
>
> Na primeira vez, o Google mostra um aviso vermelho dizendo que o app não foi verificado
> (print abaixo). É esperado: o app é interno, fui eu que criei, e ele **só lê** nome e
> compartilhamento dos arquivos. Ele não abre o conteúdo, não muda nada e ninguém além de você
> vê o resultado. Para seguir, clique em **"Acessar Pente fino links abertos (não seguro)"**
> e depois em **Permitir**. Na página, clique em **"Verificar meu Drive"**.
