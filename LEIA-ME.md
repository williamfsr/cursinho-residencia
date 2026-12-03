# Cursinho de Residência — só para você

Site instalável (PWA) que funciona **sem internet** depois da primeira abertura, guarda tudo **no seu aparelho** e transforma seus livros em um cursinho: plano por incidência, leitura direto no capítulo, flashcards, questões, simulados e revisão espaçada. Sem videoaulas.

## O que tem

| Recurso | Como funciona |
|---|---|
| **Plano (cronograma)** | 373 tópicos em 7 áreas (Clínica, Cirurgia, Pediatria, GO, Saúde Coletiva, MFC, Saúde Mental). Ordem por *incidência* (peso da área na prova × peso do tópico), mas cobrindo tudo antes do prazo de leitura. Faltou um dia? O plano se refaz sozinho, redistribui os blocos e, se precisar, aumenta as horas diárias (até +50%) avisando você. Tem "dia difícil — só o essencial" e "dia mínimo viável" (25 min mantêm a sequência). |
| **Leitor de PDF** | Cada tópico abre **direto no capítulo/páginas certas** do livro, com virada de página animada, índice, busca, marcadores, bloco de notas e cronômetro. Sem botão de baixar/imprimir; o PDF fica só no navegador (IndexedDB). |
| **Revisões programadas** | Tópicos lidos entram em revisões em 3–10–30–90 dias (conforme a incidência). Flashcards e questões usam o algoritmo **FSRS** (retenção ajustável em Ajustes). |
| **Flashcards** | Pacote de 762 cartões (31 baralhos, 304 imagens) gerado do seu material Estratégia MED + cartões que você cria (inclusive a partir de questões erradas). |
| **Questões** | 244 questões **autorais** comentadas (veja "Banco de questões"), caderno de erros com motivo do erro, favoritas, treino por tema/área, mistas. Você pode importar mais. |
| **Simulados** | O site diz **quando** fazer (sábados, a cada 14→10→7 dias, último completo ~10 dias antes da prova) e **quantas questões** (mini 25 → 50 → prova completa). Cronômetro, correção por área, revisão dos erros e simulado externo (lançar o gabarito de prova em PDF/papel). |
| **Extras** | Curiosidades e pérolas clínicas (65), calculadoras (Glasgow, Apgar, CURB-65, CHA₂DS₂-VASc, HAS-BLED, Wells, Child-Pugh, Cockcroft-Gault, Na/Ca corrigidos, ânion gap, Parkland…), guia do método de estudo e formatos de prova. |
| **Constância** | XP e níveis, sequência flexível com "folgas", conquistas e recompensas pequenas — sem culpa quando você falha. |

## Como abrir (3 opções)

**1. No computador (mais simples).** Instale o Python, abra a pasta do site no terminal e rode:

```
python3 -m http.server 8000
```

Acesse `http://localhost:8000`. (O site precisa de um servidor — abrir `index.html` com duplo clique não funciona.)

**2. GitHub Pages ou outro hospedeiro estático.** Publique **só esta pasta** (`cursinho-residencia`). Ela não contém nenhum livro nem os flashcards — só o "aplicativo". Funciona também em subpasta (ex.: `usuario.github.io/cursinho/`).

**3. No celular.** Abra o endereço hospedado e use "Adicionar à tela inicial" (Android/Chrome ou iPhone/Safari). **No iPhone, instalar na tela inicial é importante**: o Safari pode apagar os dados de sites que ficam muito tempo sem uso.

## Primeiros passos (10 minutos)

1. **Ajustes → Perfil e prova:** escolha o perfil mais próximo (Enamed/ENARE, ENARE R+, USP-SP ou personalizado), informe a **data da prova** e as **horas por dia**. Ajuste o peso de cada área se o edital pedir.
2. **Biblioteca:** arraste os 15 PDFs. O site reconhece cada livro pelo tamanho/nome; se não reconhecer, ele pergunta qual é.
3. **Ajustes → Conteúdo → Importar pacote:** escolha o arquivo `pacote-privado/pacote-flashcards.json`.
4. (Opcional) **Ajustes → Privacidade:** defina um PIN.
5. Abra **Início** e siga o bloco de hoje.

## Backup e transferência entre aparelhos

Seu progresso, plano, notas e cartões ficam no navegador. Em **Ajustes → Backup**, use **Baixar backup** (arquivo `.json`) e **Restaurar backup** no outro aparelho. Faça um backup por semana — o navegador pode limpar dados se o armazenamento do aparelho encher. Os **PDFs e o pacote de flashcards não vão no backup** (são grandes e protegidos): importe-os em cada aparelho. Há também exportação do cronograma em CSV.

## Privacidade e proteção dos livros — leia

- O código do site **não contém material com direitos autorais**. Os PDFs e o pacote de flashcards só existem no seu aparelho, depois que você os importa.
- **Não publique** os PDFs nem `pacote-flashcards.json` em GitHub, Drive público ou qualquer site. O `.gitignore` incluso já ignora `*.pdf`, `*.rar`, a pasta `pacote-privado/` e arquivos de backup.
- O leitor não oferece download/impressão e bloqueia clique direito, arrastar e atalhos Ctrl+S/P. **Isso não impede captura de tela nem quem tem acesso ao seu aparelho** — nenhum site consegue impedir isso. O PIN protege contra curiosos no mesmo aparelho, mas não é criptografia dos arquivos.
- Se hospedar o site publicamente, qualquer pessoa pode abrir o aplicativo vazio, mas só vê conteúdo quem importar os próprios arquivos.

## Cobertura e lacunas (honestidade)

- **Pediatria:** só o **volume 1** do Tratado da SBP foi enviado. Cerca de 15 tópicos do volume 2 (Kawasaki, AIJ, bronquiolite, pneumonia, fibrose cística, ITU, HAS e nefro/onco pediátricas, vasculite por IgA…) aparecem marcados "sem capítulo" com apoio em outras fontes. Os flashcards cobrem vários deles.
- **Medicina Preventiva / Epidemiologia / Bioestatística / SUS:** não há livro-texto nos PDFs. O site usa o Gusso (MFC) como apoio parcial; estude também as Leis 8.080 e 8.142 e o material do edital.
- **Oftalmologia, ortopedia pediátrica, HPB, doença carotídea:** apoio limitado.
- No total, **29 dos 373 tópicos** têm lacuna sinalizada (aviso na tela do tópico/Edital). Os outros 344 abrem direto em capítulo(s) dos livros.
- O **peso das áreas** por prova é uma estimativa editável. Confirme formato, conteúdo e datas no edital da instituição.

## Banco de questões

- As 244 questões foram **escritas para este projeto** (não são questões oficiais de banca) com base em conteúdo consolidado e diretrizes brasileiras. **Revise-as com seus livros** — diretrizes mudam (calendário do PNI, rastreamento de mama/colo, etc.) e podem conter erros. O comentário de cada questão indica o raciocínio; se achar divergência, corrija em `fontes/questoes/*.txt` e rode `python3 fontes/gerar_questoes.py`.
- Para **importar mais questões** pelo site: Ajustes → Conteúdo → Importar questões (texto no formato `@ CM|Insuficiência cardíaca|2 … A) … = B > comentário`, ou JSON). Use "Exportar modelo" para ver o formato.
- Distribuição atual: Clínica 99, GO 42, Pediatria 36, Cirurgia 32, Coletiva 20, Saúde Mental 9, MFC 6 — com ~219 tópicos tocados; priorizei os de maior incidência. Complete as áreas menores com seu banco preferido.

## Limites técnicos

- Depende de navegador moderno (Chrome, Edge, Safari 16+, Firefox). O leitor guarda os livros no IndexedDB (~470 MB para os 15 PDFs): em aparelhos com pouco espaço, importe só os livros que mais usa.
- O PDF.js (vendorizado em `vendor/pdfjs/`) funciona offline; a primeira abertura precisa de internet para baixar o site.
- Para testar o plano ao longo do tempo, Ajustes tem uma ferramenta de **simular dias** (não apaga nada; desfaça quando terminar).

## Estrutura da pasta

```
index.html · manifest.webmanifest · sw.js   → aplicativo e modo offline
css/ js/ js/views/                          → código (JavaScript puro, sem build)
data/                                       → edital (373 tópicos), livros, questões, curiosidades, provas
vendor/pdfjs/                               → leitor de PDF
fontes/                                     → fontes das questões (+ script gerador)
```

Para editar curiosidades ou formatos de prova, altere `data/curiosities.json` e `data/exams.json`. Depois de mudar arquivos do site já publicado, aumente `VERSION` em `sw.js` para os aparelhos atualizarem.

Bons estudos, Will.
