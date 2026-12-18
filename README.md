# Magia de Natal

Uma experiência digital de Natal acessada por QR Codes impressos em cartões. Cada pessoa recebe um cartão com um endereço só dela e encontra:

1. uma **raspadinha** que revela três previsões bem-humoradas para o ano novo;
2. uma **mensagem** de Natal com o seu nome;
3. um **certificado** personalizado, que pode ser salvo como imagem.

O projeto tem duas partes: a **aplicação web** (Next.js) e uma **ferramenta local** que monta os cartões em folhas A4, prontas para imprimir. Destinatários, textos, previsões e arte são arquivos de configuração. Não é preciso alterar o código.

## Demonstração

O cartão impresso, com o QR Code de cada pessoa:

<img src="docs/cartao.jpg" alt="Cartão de Natal com uma árvore iluminada e um QR Code na caixa de presente" width="320">

A experiência que se abre ao escanear:

https://github.com/user-attachments/assets/4b908106-cc2e-4deb-b5ee-0450a645e48e

> O QR Code desta imagem é ilustrativo e leva a este repositório.

## Sumário

- [Começo rápido](#começo-rápido)
- [Pré-requisitos](#pré-requisitos)
- [Destinatários](#destinatários)
- [URL da aplicação](#url-da-aplicação)
- [Executar localmente](#executar-localmente)
- [Publicar na Vercel](#publicar-na-vercel)
- [Cartões para impressão](#cartões-para-impressão)
- [Personalizar os textos](#personalizar-os-textos)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Privacidade](#privacidade)
- [Licença](#licença)

## Começo rápido

```bash
npm install
cp names.example.txt names.txt                     # edite com as suas pessoas
npm run dev:add-recipients                         # gera os ids
cp .env.example .env.local                         # edite com a sua URL
npm run dev                                        # http://localhost:3000/{id}
npm run dev:generate-print                         # gera o PDF dos cartões
```

## Pré-requisitos

- [Node.js](https://nodejs.org) 20.9 ou superior
- npm (instalado junto com o Node.js)
- Internet no primeiro `npm run build`, que baixa as fontes do Google e passa a servi-las pelo próprio site

## Destinatários

Copie o exemplo e escreva os nomes, um por linha (linhas vazias e iniciadas por `#` são ignoradas):

```bash
cp names.example.txt names.txt
```

```text
João
Ana Maria
Carlos
```

Depois rode o comando, que gera um id aleatório para cada pessoa e grava tudo em `recipients.local.json`:

```bash
npm run dev:add-recipients
```

Para incluir mais pessoas, acrescente os nomes em `names.txt` e rode o comando de novo:

- os nomes novos entram no fim da lista, cada um com um id novo;
- quem já está na lista **mantém o id**;
- um nome que já existe (ignorando acentos, maiúsculas e espaços) é ignorado. Para duas pessoas com o mesmo nome, inclua o sobrenome;
- ninguém é removido. Para tirar uma pessoa, apague a linha dela em `recipients.local.json` **e** em `names.txt`; senão, ela volta na próxima execução, com outro id.

Ao final, o terminal mostra os ids gerados e a lista em uma linha, pronta para a variável `RECIPIENTS_JSON` da Vercel.

O arquivo gerado tem este formato, e também pode ser editado à mão:

```json
{
  "recipients": [
    { "id": "a82f91", "name": "João" },
    { "id": "b73d25", "name": "Ana" }
  ]
}
```

Os arquivos `names.txt` e `recipients.local.json` estão no `.gitignore` e não vão para o repositório. A aplicação e a ferramenta de impressão leem a mesma lista.

| Campo  | Regras |
| ------ | ------ |
| `id`   | Único. De 4 a 32 letras minúsculas, números ou hífens, sem acentos. Não pode ser o nome da pessoa. |
| `name` | Obrigatório, com até 40 caracteres. É o nome exibido nas telas e no certificado. |

> **Depois de imprimir, não altere os ids.** O QR Code aponta para o id, e as previsões são escolhidas a partir dele. Mudar o `name` é seguro.

Ids duplicados, campos ausentes e JSON malformado interrompem o build e a geração dos cartões, com uma mensagem que aponta cada problema.

### De onde vem a lista

A primeira fonte disponível é usada; as fontes nunca são combinadas.

| Prioridade | Fonte | Quando usar |
| ---------- | ----- | ----------- |
| 1 | Variável `RECIPIENTS_JSON` | Produção (Vercel) |
| 2 | Arquivo `recipients.local.json` | Seu computador |

Se `RECIPIENTS_JSON` estiver definida e for inválida, ocorre um erro em vez de se usar o arquivo local. Assim, um engano não passa despercebido.

## URL da aplicação

Defina em `.env.local` o endereço público do site, usado nos QR Codes:

```bash
APP_BASE_URL=https://magia-de-natal.vercel.app
```

Cada pessoa acessa `APP_BASE_URL/{id}`, por exemplo `https://magia-de-natal.vercel.app/a82f91`.

## Executar localmente

| Comando | O que faz |
| ------- | --------- |
| `npm run dev` | Ambiente de desenvolvimento em `http://localhost:3000` |
| `npm run build` e `npm start` | Versão de produção |
| `npm test` | Testes de configuração, sorteio das previsões e impressão |
| `npm run typecheck` | Verificação de tipos |
| `npm run dev:add-recipients` | Acrescenta os nomes de `names.txt`, com ids gerados |
| `npm run dev:generate-print` | PDF dos cartões (opções em [Cartões para impressão](#cartões-para-impressão)) |

Abra `http://localhost:3000/{id}` com um id da sua lista. Se editar a lista com o servidor aberto, recarregue a página duas vezes para ver um id novo. 
Para testar no celular, conecte-o à mesma rede Wi-Fi e abra o endereço `Network` que o `npm run dev` mostra no terminal, seguido do id (por exemplo, `http://192.168.0.10:3000/a82f91`). Se o computador trocar de rede, reinicie o servidor.

## Publicar na Vercel

1. Envie o projeto para um repositório no GitHub.
2. Na Vercel, escolha **Add New → Project** e importe o repositório. A configuração padrão para Next.js já serve.
3. Em **Settings → Environment Variables**, crie `RECIPIENTS_JSON` com o conteúdo do seu `recipients.local.json`. A variável precisa estar disponível durante o build.
4. Faça o deploy.
5. Coloque a URL final em `APP_BASE_URL`, no seu `.env.local`, **antes** de gerar os cartões.

A variável `APP_BASE_URL` só é usada na impressão; não é necessário criá-la na Vercel.

As páginas são geradas no build. **Sempre que mudar `RECIPIENTS_JSON`, faça um novo deploy.**

> Não use o prefixo `NEXT_PUBLIC_` nessa variável: ele exporia a lista inteira no navegador.

Antes de imprimir tudo, abra o endereço de uma pessoa no celular e confira o nome.

## Cartões para impressão

```bash
npm run dev:generate-print
```

Sem opções, o comando gera o PDF com os valores de `print.config.json`. As opções abaixo são opcionais e vão depois de `--`:

| Opção | O que faz | Exemplo |
| ----- | --------- | ------- |
| `--per-page N` | Cartões por folha A4: `4` ou `6`. Tem prioridade sobre o `perPage` de `print.config.json`. | `npm run dev:generate-print -- --per-page 6` |
| `--preview` | Gera só a imagem de um cartão, para conferir a posição do QR Code, em vez do PDF. | `npm run dev:generate-print -- --preview` |
| `--help` | Mostra a ajuda no terminal. | `npm run dev:generate-print -- --help` |

O PDF é salvo em `output/print/magia-de-natal-cartoes.pdf`, com tantas páginas A4 quantas forem necessárias. A pasta `output/` não vai para o Git.

Os cartões seguem a ordem da lista de destinatários. Cada cartão traz o nome da pessoa em letra pequena no canto inferior esquerdo, para não haver troca na entrega; o terminal também mostra de quem é cada cartão, em cada página.

Na impressora, escolha **tamanho real (100%)** e escaneie um cartão de teste antes de imprimir o restante.

### Trocar a arte do cartão

1. Coloque a imagem em `public/print/` e indique o caminho no campo `art` de `print.config.json`.
2. Confira o resultado:

   ```bash
   npm run dev:generate-print -- --preview
   ```

3. Abra `output/print/magia-de-natal-cartoes-preview.png`. O contorno azul mostra a área encontrada e não aparece no PDF.

Como preparar a arte:

- Formatos: PNG ou JPG, de qualquer proporção. A imagem nunca é distorcida nem cortada.
- Para boa qualidade, use 300 dpi. Um cartão de 105 × 148 mm pede cerca de 1240 × 1748 px.
- Reserve para o QR Code uma área **vazia, clara, lisa e de quatro lados**, que não encoste na borda da imagem. Ela pode estar reta, girada ou inclinada, como a face de uma caixa.
- Prefira uma área grande: no papel, o QR Code fica mais fácil de ler a partir de 20 mm.

> O conteúdo de `public/` fica acessível no site. Se a arte não puder ser pública, guarde-a em outra pasta e ajuste o campo `art`.

### Ajustar o QR Code e a página

Tudo fica em `print.config.json`:

```json
{
  "art": "public/print/card.jpeg",
  "output": "output/print/magia-de-natal-cartoes.pdf",
  "perPage": 4,
  "orientation": "auto",
  "marginMm": 8,
  "gapMm": 6,
  "qr": {
    "area": "auto",
    "errorCorrection": "M",
    "color": "#0B1A33",
    "background": "none"
  },
  "name": {
    "show": true,
    "sizePercent": 1.8,
    "color": "#F3E3C3",
    "leftPercent": 4,
    "bottomPercent": 1.5
  }
}
```

| Campo | Significado |
| ----- | ----------- |
| `art` | Caminho da imagem do cartão. |
| `perPage` | Cartões por folha: `4` ou `6`. O parâmetro `--per-page` tem prioridade. |
| `orientation` | `portrait` (em pé), `landscape` (deitada) ou `auto`, que escolhe a folha em que o cartão fica maior. |
| `marginMm` | Margem mínima da folha, em milímetros. |
| `gapMm` | Espaço entre os cartões, em milímetros. |
| `qr.area` | `"auto"` localiza a área reservada na arte. Também aceita os quatro cantos (veja abaixo). |
| `qr.errorCorrection` | Tolerância a danos: `L`, `M`, `Q` ou `H`. Quanto maior, mais denso o código. |
| `qr.color` | Cor do QR Code, no formato `#RRGGBB`. |
| `qr.background` | `"none"` usa o fundo da própria arte. Uma cor `#RRGGBB` pinta um fundo atrás do QR Code. |
| `name.show` | `true` imprime o nome da pessoa, discreto, no canto inferior esquerdo do cartão; `false` deixa o cartão sem nome. |
| `name.sizePercent` | Tamanho da letra do nome, em % da altura do cartão. |
| `name.color` | Cor do nome, no formato `#RRGGBB`. |
| `name.leftPercent` | Distância entre a borda esquerda do cartão e o nome, em % da largura do cartão. |
| `name.bottomPercent` | Distância entre a borda de baixo do cartão e o nome, em % da altura do cartão. |

As medidas do nome são proporcionais ao cartão, por isso ele fica no mesmo ponto da arte com 4 ou 6 cartões por folha. Se trocar a arte, confira a posição com `npm run dev:generate-print -- --preview` e ajuste `name.leftPercent` e `name.bottomPercent`. Valores muito pequenos deixam o nome tão perto da borda que um recorte torto pode cortá-lo. Há um aviso se a letra ficar pequena demais para ler.

O QR Code ocupa o maior quadrado que cabe na área, centralizado, com a mesma inclinação dela e com a margem de segurança já incluída.

#### Definir a posição manualmente

Se a área não for encontrada, ou se a arte tiver mais de uma área parecida, informe os quatro cantos em **pixels da arte**, medidos em um editor de imagens. A ordem é: superior esquerdo, superior direito, inferior direito, inferior esquerdo.

```json
"area": [[882, 1956], [1267, 1876], [1267, 2316], [886, 2415]]
```

Para um QR Code reto, use os cantos de um retângulo comum. Para ajustar o tamanho, aproxime ou afaste os cantos. A opção `--preview` mostra os cantos em uso, que podem ser copiados como ponto de partida.

Se o trecho escolhido for escuro ou estampado, defina `qr.background` com uma cor clara, como `"#FFFFFF"`.

#### Conferências automáticas

A geração é interrompida se a área não for encontrada, sair da arte ou não tiver contraste suficiente. Cada QR Code é desenhado sobre a arte e lido de volta. Há um aviso se a leitura falhar, se o código ficar pequeno demais ou se a imagem tiver baixa resolução.

## Personalizar os textos

Todos os textos estão em `content/`. Os marcadores `{name}` (destinatário) e `{sender}` (quem presenteia) são substituídos automaticamente.

### Previsões: `content/predictions.json`

Cada categoria tem rótulo, título, ícone e uma lista de frases:

```json
{
  "id": "money",
  "icon": "wallet",
  "label": "Dinheiro",
  "title": "Prosperidade à vista",
  "phrases": ["Primeira frase.", "Segunda frase."]
}
```

Ícones disponíveis: `wallet`, `briefcase` e `clover`. Qualquer outro valor mostra uma estrela.

As frases são escolhidas a partir do `id` do destinatário, separadamente em cada categoria, e não mudam entre visitas. Antes de editar a lista com cartões já entregues, considere:

| Alteração | Efeito |
| --------- | ------ |
| Corrigir o texto de uma frase | Ninguém muda de frase. |
| Acrescentar uma frase **no fim** | Só muda quem for sorteado para a nova. |
| Remover, reordenar ou inserir no meio | Várias pessoas podem receber outra frase. |
| Mudar o `id` da categoria | Todos são sorteados novamente nessa categoria. |

### Telas e mensagem: `content/experience.json`

Reúne o nome de quem presenteia (`senderName`), os textos das três etapas, dos botões, da página inicial e da página de erro. Um trecho entre `*asteriscos*` no campo `scratch.intro` aparece em destaque.

### Certificado: `content/certificate.json`

Contém cabeçalho, título, autorizações, item em destaque, selo, assinaturas (até duas) e rodapé. Nomes longos são ajustados para caber, em até duas linhas, e a lista de autorizações diminui se os textos forem maiores.

Para reaproveitar o projeto em outro ano, procure por `2026` e `2027` na pasta `content/`.

## Estrutura do projeto

```text
content/              textos da experiência, previsões e certificado
docs/                 imagem usada neste README
public/print/         arte do cartão
print.config.json     parâmetros de impressão
names.txt             nomes dos destinatários (ignorado pelo Git)
names.example.txt     exemplo de lista de nomes
recipients.local.json destinatários com ids, gerado pelo comando (ignorado pelo Git)
scripts/print/        ferramenta de impressão, independente do site
scripts/recipients/   comando que acrescenta destinatários e gera os ids
src/app/              rotas, fontes e estilos globais
src/components/       telas e elementos visuais
src/lib/              configuração, sorteio das previsões, raspadinha
src/lib/certificate/  desenho, geração e salvamento do certificado
tests/                testes automatizados
```

O certificado é desenhado uma única vez, em canvas, e a imagem exibida é o próprio arquivo salvo (PNG de 1440 × 2036 px). No iPhone e no iPad, o botão de salvar abre a folha de compartilhamento, com a opção **Salvar Imagem**. Nos demais aparelhos, a imagem é baixada.

## Privacidade

- Não há banco de dados, login, cookies ou rastreamento.
- Cada página contém só o nome e as previsões da própria pessoa; a lista nunca é enviada ao navegador.
- O QR Code contém apenas a URL com o identificador, sem o nome.
- As páginas pedem para não serem indexadas por buscadores.

Os endereços não têm senha: quem tiver o link consegue abrir a página. Use ids aleatórios.

## Licença

[PolyForm Noncommercial 1.0.0](LICENSE.md). Você pode usar, copiar, modificar e distribuir o projeto para fins **não comerciais**, como presentear amigos e família, estudar ou adaptar para uso pessoal. Uso comercial, como vender os cartões ou oferecer a experiência como serviço pago, não é permitido sem autorização.

Ao distribuir o projeto ou uma versão modificada, mantenha o arquivo de licença e o aviso de copyright.
