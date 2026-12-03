# Modular Med — residência médica, só para você (v1.4.0)

Site instalável (PWA) que funciona **sem internet** depois da primeira abertura e guarda tudo **no seu aparelho**: plano de estudo por incidência, leitor de PDF (uma página por vez), revisões espaçadas, flashcards, banco de questões, simulados, **notas estilo Word** e **Mídias** (magnet/torrent/vídeo com player e rastreio automático por doença).

Esta pasta é só o **aplicativo**. Nenhum livro, título de livro, flashcard ou questão do pacote privado está aqui — esses arquivos você importa depois, só no seu aparelho.

## v1.4.0 — streaming de torrent de verdade (servidor local, estilo Stremio)

**Por que os torrents ficavam em 0 B:** o navegador só alcança pares WebRTC. O Stremio resolve isso rodando um pequeno **servidor de streaming no seu computador** (o site/app só mostra a tela); o Hydra Launcher é um programa de desktop com cliente de torrent próprio. O Modular Med agora faz o mesmo que o Stremio:

- Programa novo, separado, **`modular-med-stream.zip`** (Node.js + WebTorrent): roda no seu computador, fala com o BitTorrent comum (TCP/UDP/DHT) e entrega o vídeo/PDF ao app por `http://127.0.0.1`, com suporte a "pular" a barra.
- No app: **Ajustes → Servidor de streaming (opcional)** → cole o endereço que a janela do servidor mostra → *Salvar e testar*.
- Com o servidor ligado, **magnet e .torrent** em **Mídias** passam a funcionar como no Stremio (lista de arquivos, Assistir, baixar, guardar no app, print/nota com tempo). Se ele estiver desligado, o app volta sozinho ao torrent do navegador (v1.3.x).
- O endereço fica só no aparelho e **não entra no backup**. O servidor aceita só o próprio computador e exige uma chave.
- **Limites:** só computador (iPhone não roda o servidor; Safari também não aceita falar com ele); o motor real de torrent não pôde ser testado contra um enxame real onde o app foi construído (a parte do app e do servidor foi testada com um motor simulado) — veja o `LEIA-ME.md` do servidor.
- Também: nomes de arquivos longos não quebram mais no meio das palavras no celular.

## v1.3.1 — torrent: diagnóstico de "0 bytes"

- Se o torrent ficar **sem nenhum par por 25 s**, o app agora mostra (e **mantém na tela**) uma explicação e as saídas possíveis, em vez de ficar parado em "0 B baixados".
- O app passou a **acrescentar trackers web (wss) públicos** a todo torrent/magnet, que são os únicos que o navegador consegue usar. Isso só ajuda quando existe algum par WebRTC no enxame; **torrents comuns (só TCP/UDP) continuam sem pares no navegador**.
- Para assistir em streaming um torrent que não tem pares WebRTC: baixe/transmita por um cliente de torrent e use **Mídias → Vídeo do dispositivo** (arquivo) ou **Link direto de vídeo** (endereço http do arquivo).
- Corrigido um texto "null" que aparecia em duas telas de Mídias.

## Novidades da v1.3 — identidade visual nova

| O que | Como ficou |
|---|---|
| **Nome e logo** | O app agora se chama **Modular Med**. A logo é uma **cobra dentro de uma única peça de quebra-cabeça**, desenhada só com contornos pretos e interior branco (no tema escuro as cores se invertem). O mesmo desenho é o ícone do app instalado, o favicon e a tela de bloqueio. |
| **Ícones em SVG** | Todos os símbolos de menus, botões e opções (que eram emojis) viraram **ícones vetoriais de traço**, que ficam nítidos em qualquer tamanho e herdam a cor do texto. Textos de questões, flashcards e notas **nunca** são alterados. |
| **Tema claro sempre ao abrir** | O app **sempre abre no tema claro**. O botão de tema (barra lateral e topo no celular) alterna para o escuro; a escolha vale **só até fechar o app**. Quem preferir pode marcar **Ajustes → Aparência → "Manter o tema escolhido ao reabrir o app"**. |
| **Paleta preto e branco** | Branco e preto de **alto contraste** em todo o app. O que antes era verde/vermelho (acerto/erro) agora usa **ícone + traçado**: acerto = borda grossa e ✓; erro = borda tracejada, hachura e ✕. Os mapas de calor usam tons de cinza; as cores por área foram removidas. O leitor tem os modos **papel** e **noite** (o antigo "sépia" saiu). |
| **Azul só para orientar** | O **azul** aparece apenas em pontos que ajudam a se localizar ou chamam atenção: item ativo do menu, foco do teclado, dia de hoje/seleção, avisos e dicas, barras de progresso (por exemplo "faltam N livros"), links, questão atual e marcadores. |
| **Tipografia** | **Inter** para a interface e **Crimson Text** (serifada) para títulos, números, enunciados, flashcards, editor de notas e PDF das notas. As fontes vão **dentro do app** (pasta `fonts/`, licença OFL) e funcionam offline. |

**Seus dados continuam todos lá.** Por compatibilidade, os nomes internos do banco local e do arquivo de backup não mudaram: um backup feito na v1.2 abre na v1.3 e vice-versa. Para o aparelho pegar a versão nova, abra o app com internet uma vez e feche/abra de novo (ou reinstale o ícone na tela inicial para ver a nova logo).

## Novidades da v1.2 (continuam valendo)

| O que | Como funciona |
|---|---|
| **Mídias** (menu "Mídias") | Cole um **link magnet**, escolha um arquivo **.torrent**, adicione um **vídeo do aparelho** ou um **link direto** de vídeo. O app lê a lista de arquivos, deixa **baixar**, **guardar no app** (toca sem internet) ou **assistir em streaming** com player (velocidade, ±10 s, retoma de onde parou). O link **fica guardado até você excluir**. |
| **Rastreio automático por doença** | Cada arquivo é ligado à trilha (tópico do edital) provável, usando o nome do arquivo e das pastas, nomes alternativos da doença e siglas (ex.: "IAMCSST" → síndromes coronarianas; "TEP" → tromboembolismo pulmonar; "PAC" → pneumonia adquirida na comunidade). Vínculo automático aparece com o ícone de **robô** e tem **× para desfazer**; sugestões aparecem como "＋ tópico"; **ícone de mão = vínculo seu** (o re-rastreio nunca mexe nele). Dá para vincular **uma pasta inteira** de uma vez. Na página de cada tema aparece "Aulas e arquivos desta trilha". |
| **Notas estilo Word** | Em temas, no leitor e **durante o vídeo**: texto justificado, títulos, tópicos/numeração, negrito/itálico/marca-texto, **imagens** (colar, arrastar, enviar), **marcador de minuto** (botão do relógio; clicar volta ao ponto do vídeo), **print do vídeo** (botão da câmera) e **link para a página do livro** (botão "＋pág."). Cada nota pode ser **salva em PDF** (abre a impressão do navegador: escolha "Salvar como PDF"). |
| **Leitor: uma página por vez** | Sempre uma folha, com painel de notas ao lado (botão de expandir amplia) e print da página para a nota. |
| **Livros anônimos na Biblioteca** | A Biblioteca **não lista** quais livros existem nem seus títulos: mostra só uma barra "N de M livros enviados — faltam K". O título de cada livro só aparece depois que você envia o PDF correspondente (o app reconhece sozinho). Os títulos, capítulos e páginas ficam no **pacote privado de livros**, que só existe no seu aparelho. |

## Como abrir

1. **No computador:** na pasta do site, `python3 -m http.server 8000` e acesse `http://localhost:8000` (abrir o `index.html` com duplo clique não funciona).
2. **GitHub Pages (ou outro hospedeiro estático):** publique **só esta pasta**.
3. **No celular:** abra o endereço hospedado e use "Adicionar à tela inicial" (no iPhone isso é importante: o Safari pode apagar dados de sites sem uso).

## Primeiros passos

1. **Ajustes → Perfil e prova:** perfil, **data da prova** e **horas por dia**.
2. **Ajustes → Conteúdo → Importar pacote (.json):** instale o **pacote de livros** (`pacote-livros.json`, fornecido à parte). Depois, na **Biblioteca**, arraste os PDFs — o app reconhece cada um.
3. Importe também o pacote de flashcards e o de questões (Ajustes → Conteúdo), se tiver.
4. (Opcional) **Ajustes → Privacidade:** defina um PIN.
5. Abra **Início** e siga o bloco de hoje.

## Mídias: como funciona e limites (leia)

- **Onde o torrent roda.** O cliente de torrent (WebTorrent) roda num **iframe isolado** (sandbox, sem acesso às suas notas, livros ou progresso). Por padrão ele é carregado da internet (jsDelivr). Para funcionar sem depender de CDN, baixe `webtorrent.min.js` (versão 1.9.7) e coloque em `vendor/webtorrent.min.js`; o app usa esse arquivo primeiro.
- **Só pares WebRTC (sem o servidor local).** Um navegador não consegue falar com pares de torrent comuns (TCP/UDP). Ele só conecta a **pares WebRTC** (outros navegadores, clientes que suportam WebRTC) e a **webseeds**. Por isso, **muitos torrents não acharão nenhum par** no navegador. Quando isso acontece, ligue o **servidor de streaming** (v1.4.0, acima) ou baixe o vídeo num cliente comum (qBittorrent etc.) e use **Mídias → Vídeo do aparelho**: rastreio, player e notas funcionam igual.
- **Ler a lista de arquivos de um magnet** também precisa conectar a algum par. Com um arquivo **.torrent**, a lista é lida na hora, sem internet.
- **Formatos.** O navegador toca `.mp4`, `.webm`, `.mov` (conforme o codec). `.mkv` e `.avi` frequentemente **não tocam**; use "Baixar" e abra em outro player.
- **Memória.** Para baixar ou guardar um arquivo, o navegador o monta na memória: arquivos acima de ~800 MB podem travar o aparelho (o app avisa antes).
- **Privacidade.** Ao usar torrent, seu endereço de IP fica visível para os outros pares. Use só com conteúdo que você tem direito de acessar.
- **Backup.** O backup (Ajustes → Backup) inclui a lista de mídias, vínculos, posições e os arquivos .torrent; **não inclui vídeos guardados no app** nem PDFs.

## Rastreio: precisão (medida)

Medido sobre nomes de arquivo escritos à mão no estilo de cursos (160 nomes) e 493 apelidos/siglas de doenças: cerca de **90–95% de vínculos certos** e ~3% errados; o resto fica como sugestão. Num teste mais duro (títulos de capítulos de 16 livros que o dicionário nunca viu) o acerto cai para ~52%, com ~24% de vínculos errados — por isso todo vínculo automático é marcado com o ícone de robô e pode ser desfeito com um clique. Nomes como "Aula 05.mp4" são ligados pela pasta quando ela diz o assunto.

## Privacidade e proteção

- O código do site **não contém material com direitos autorais**, nem títulos de livros. O dicionário de rastreio público (`data/termos.json`) usa só nomes de doenças e siglas.
- **Não publique** PDFs, pacotes privados (`pacote-*.json`, `.jsonl`, `.bin`) nem backups. O `.gitignore` incluso ignora esses arquivos.
- Se você já publicou uma versão anterior deste site com títulos de livros, o histórico do Git ainda os guarda: crie um repositório novo (ou reescreva o histórico) antes de publicar esta versão.
- O leitor não oferece baixar/imprimir livros; isso **não impede captura de tela**. O PIN protege contra curiosos no mesmo aparelho, mas não é criptografia.

## Estrutura

```
index.html · manifest.webmanifest · sw.js   → aplicativo e modo offline
css/ js/ js/views/                          → código (js/streamsrv.js = conexão com o servidor local) (JavaScript puro, sem build)
icons/ fonts/                               → logo e ícones do app (SVG/PNG) · fontes Inter e Crimson Text (offline)
data/                                       → edital (406 tópicos, sem livros), questões autorais, curiosidades, provas, dicionário do rastreio
vendor/pdfjs/                               → leitor de PDF   ·   vendor/webtorrent.min.js (opcional)
fontes/                                     → fontes das questões autorais (+ script gerador)
```

Depois de mudar arquivos de um site já publicado, aumente `VERSION` em `sw.js` para os aparelhos atualizarem (esta versão: `modular-med-v1.4.0`).
