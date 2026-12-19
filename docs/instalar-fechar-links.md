# Instalar o "Pente fino: fechar links" (o link que vai para a equipe)

> **Este é o app divulgado à equipe** (decisão de 19/12/2026). Ele lista os links abertos e fecha
> os que a pessoa marcar. A página de verificação só leitura continua no repositório, mas não está
> publicada.
>
> **Já tem um projeto da verificação publicado e com o link nas mãos da equipe?** Dá para colar estes
> 3 arquivos nele, por cima, e publicar uma **Nova versão** em *Gerenciar implantações*. O link
> continua o mesmo, e quem já tinha autorizado vê o pedido de permissão de novo, agora maior.
> Foi o que o Renan fez em 19/12/2026.

Este app fica **separado** da página de verificação. Ele pede a permissão completa do Drive
(o Google mostra "ver, editar, criar e excluir todos os seus arquivos"), porque é a única que deixa
mudar o compartilhamento de arquivos que o app não criou. Na prática, ele só faz duas coisas:
**muda para Restrito** os arquivos que a pessoa marcar e confirmar, e **desfaz** isso se ela pedir.

Faça uma vez só, com a mesma conta que publicou a verificação.

## 1. Criar um projeto novo
1. Abra https://script.google.com e clique em **Novo projeto**.
2. Renomeie para **Pente fino fechar links**.
3. Em **Configurações do projeto** (engrenagem), marque **"Mostrar arquivo de manifesto
   'appsscript.json' no editor"**.

## 2. Colar os três arquivos (da pasta `apps-script-fechar/`)
1. **appsscript.json**: apague tudo e cole `apps-script-fechar/appsscript.json`.
2. **Código.gs**: apague tudo e cole `apps-script-fechar/Codigo.gs`.
3. **+** ao lado de Arquivos > **HTML** > nome `Index` > apague tudo e cole `apps-script-fechar/Index.html`.
4. Salve.

## 3. Publicar
1. **Implantar** > **Nova implantação** > engrenagem > **App da Web**.
2. Descrição `versão 1`. **Executar como:** *Usuário que acessa o app da Web*.
   **Quem pode acessar:** *Qualquer pessoa com uma Conta do Google*.
3. **Implantar** e autorize. Vai aparecer o aviso de app não verificado, como na verificação.
   A permissão pedida agora é a do Drive completo: isso é esperado **neste** app.
4. Copie o URL que termina em `/exec`.

## 4. Testar antes de liberar
1. Crie um documento de teste e deixe-o com **Qualquer pessoa com o link**.
2. Abra o app, clique em **Listar meus links abertos**, marque **só** o documento de teste e clique em
   **Mudar para Restrito**. Confira a lista da confirmação e confirme.
3. Abra o documento: em Compartilhar, o Acesso geral deve estar **Restrito**.
4. Volte ao app e clique em **Desfazer**: o documento deve voltar a **Qualquer pessoa com o link**,
   com a mesma permissão de antes.
5. Apague o documento de teste.

## 5. Ligar o atalho na página de verificação (opcional)
No projeto **da verificação** (não neste), abra `Código.gs` e cole o URL na linha:

```js
const URL_FECHAR = 'https://script.google.com/macros/s/.../exec';
```

Salve e publique uma nova versão da verificação (**Implantar** > **Gerenciar implantações** > lápis >
**Nova versão**). A página de verificação passa a mostrar, quando há arquivos abertos, um quadro com
o botão **"Abrir a página de fechar links"**.

## Mensagem para a equipe

Mande o link do app (o que termina em `/exec`) junto com esta mensagem e um print da tela vermelha
de "app não verificado":

> Oi, pessoal! Criei uma ferramenta que mostra quais arquivos do **seu** Google Drive estão
> abertos para "qualquer pessoa com o link" e deixa fechar os que você marcar. Leva 1 minuto: [LINK]
>
> Na primeira vez, o Google mostra um aviso vermelho dizendo que o app não foi verificado
> (print abaixo). É esperado: o app é interno e fui eu que criei. Clique em **"Acessar Pente fino
> fechar links (não seguro)"** e depois em **Permitir**.
>
> O Google vai pedir permissão para "ver, editar, criar e excluir" arquivos do Drive. É a única
> permissão que ele oferece para mudar compartilhamento. Na prática, a ferramenta **só lista** os
> seus links abertos e **só muda para Restrito o que você marcar e confirmar**. Dá para desfazer
> logo depois. Ela não abre o conteúdo, não apaga arquivos, não mexe em quem você adicionou pelo
> e-mail, e ninguém além de você vê o resultado.
>
> Na página, clique em **"Listar meus links abertos"**. Antes de fechar um link, confira se nenhum
> cliente ou fornecedor depende dele.

## O que o app faz e não faz
- Só mexe em arquivos que **você é dono**. O servidor confere isso de novo antes de cada mudança.
- Só remove o acesso de **"qualquer pessoa com o link"** e de **"público na web"**. Pessoas e grupos
  adicionados pelo e-mail continuam com acesso.
- Não abre o conteúdo, não apaga arquivos e não guarda nada fora da página.
- O **Desfazer** vale até você fechar ou recarregar a página.
- Fechar o link de uma **pasta** não fecha os arquivos dentro dela que tenham link próprio.
- **Itens dentro de uma pasta aberta herdam o link dela.** O Google não deixa fechar essa herança item
  por item, só na pasta de origem. A ferramenta mostra "Aberto pela pasta X", não deixa marcar esses
  itens e oferece **Selecionar a pasta**. Se a pasta de origem for de outra pessoa, ela mostra quem é o
  dono: só o dono fecha, ou você move os seus itens para uma pasta sua.
- Sem busca e com o filtro **Todos**, a lista aparece **em árvore**: cada pasta com o que está dentro
  dela logo abaixo, recuado, e quantos itens tem dentro. Com busca ou filtro, a lista fica plana.
