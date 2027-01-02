# Regressão do almoxarifado
Node.js 22+, Chrome, JavaScript e Selenium.
```sh
cd qa
npm install
npm test
```
Dezesseis cenários cobrem login, KPIs, criação, duplicata, entrada, saída, saldo insuficiente, quantidade zero, limites e conservação de saldo fracionário, busca de produtos e combinações/restauração dos filtros de estoque e histórico. Os filtros verificam também a preservação dos dados e a ausência de gravações.
O servidor local substitui somente os imports de Firebase e bibliotecas externas por adaptadores de teste. HTML, handlers e cálculos vêm do código real. Banco em memória reinicia a cada navegador.
Dados e credenciais fictícios: qa@example.test / SenhaQA123!. E-mails são bloqueados.
Não valida o serviço Firebase, permissões de produção, concorrência ou entrega de e-mails. Evolução: usar Firebase Emulator para integração.
JUnit e evidências nas falhas em reports/. CI automática nos PRs.

## Histórico por período
Em Movimentações, preencher De e/ou Até limita a consulta por data, incluindo os dois dias. Os limites podem ser usados separadamente e combinados com busca e tipo. Um período invertido mostra uma mensagem; corrigir ou limpar os campos recupera a consulta. Sem datas, o histórico inteiro volta a aparecer, inclusive registros legados sem data reconhecível.

Três novas regressões usam `/?qaHistory=dates`, com seis movimentações fictícias distribuídas entre dezembro/2025, janeiro/2026, fevereiro/2026 e um registro Sem data. O adaptador QA fornece esses dados antes do login; os demais cenários continuam com o histórico vazio original. Os controles nativos de data recebem valores ISO via DOM e eventos input/change para evitar dependência da configuração regional do Chrome. Isso verifica os listeners e a tabela real, sem validar o calendário visual do navegador.

As verificações cobrem bordas inclusivas, mesmo dia, limites independentes, virada de mês/ano, combinação com nome/tipo, resultado vazio, período invertido, recuperação e ausência de gravações ou alterações de saldo/histórico.

QA-EST-003: dois cenários novos (21 no total) validam cadastro rejeitado com rascunho/estado intactos, retry único e envio em espera bloqueando alterações locais. Hooks explícitos __qaFailNextWrite/__qaHoldNextWrite do adaptador atuam antes da publicação. São falhas/esperas simuladas em memória, sem validação do SDK, regras ou concorrência do Firestore real. Critérios em KNOWN_ISSUES.md.

## Falha na movimentação
Total vigente: 24 Selenium (21 anteriores + três). Entradas/saídas rejeitadas preservam saldo/histórico/formulário; retry publica exatamente um movimento. Espera bloqueia controles e handlers públicos locais sem publicar estado antes da confirmação; sucesso fecha o modal e libera nova abertura. Usa os hooks de falha/espera existentes, sem alterar adaptador ou asserções anteriores. Firestore em memória, sem integração real; critérios e limites em KNOWN_ISSUES.md (QA-EST-004). JUnit/resultado no Actions/PR #2.

## Remoção confirmada pelo armazenamento
QA-EST-005: total vigente 26 Selenium (24 anteriores + duas novas). Tabela filtrada cobre cancelamento/rejeição/retry preservando histórico; cadastro cobre espera sem publicar remoção, bloqueio local, rascunho e índices/KPIs corretos após sucesso. Mesma fixture de datas e hooks de erro/espera, sem alteração de adaptador/dependências ou asserções anteriores. Firestore em memória não comprova integração real; critérios/limites em KNOWN_ISSUES.md e evidência no Actions/PR #2.

## Categoria confirmada antes de publicar
QA-EST-006: total vigente 28 Selenium (26 anteriores + dois). Falha mantém categoria digitada/opções/dados/rascunho do produto; retry inclui uma vez e duplicata não grava. Espera bloqueia campo/botão e handlers locais; confirmação preserva histórico e torna a opção selecionável. Mesmo Firestore em memória, hooks, fixtures, suporte e dependências; não é integração real. Critérios em KNOWN_ISSUES.md, resultado integral/logs no Actions/PR #2.

## Configurar mínimo de produto existente
Produtos e Cadastro oferecem Minimo, com o valor atual em diálogo nativo. Aceita zero/frações não negativas (ponto decimal), sem alterar saldo ou histórico. Cancelar/igual/inválido não grava; falha conserva o mínimo anterior e libera retry, que exige informar novamente. Três Selenium novos: tabela filtrada/Cadastro com reposição/pedido/KPIs; cancelamento/valores inválidos; rejeição/espera/bloqueio e confirmação. Total previsto: 33, com os 30 anteriores intactos e adaptadores/dependências preservados. Critérios e limites em KNOWN_ISSUES.md; resultado integral/logs no Actions/PR #2. Não é integração Firestore real.

## Busca sem acentos
35 Selenium previstos: 33 anteriores e dois novos de busca normalizada em Produtos/Movimentações. Verificam caixa/acentos compostos e decompostos/bordas, filtros combinados, datas/erro de período, resultado vazio e limpeza, com grafia/estado/gravações preservados. Preparação fictícia usa a API do adaptador existente; suporte, fixtures gerais e dependências intactos. Não é integração Firestore real. Critérios/limites em KNOWN_ISSUES.md e resultado integral/logs no Actions/PR #2.

## Categoria no histórico
37 Selenium previstos: 35 anteriores intactos e dois novos combinando categoria/nome/tipo/período, erro de intervalo, navegação e categoria de produto removido. Snapshots fictícios conferem opção literal, preservação da seleção válida e liberação da categoria ausente sem limpar os demais filtros. Comparam estado e gravações completos, descontando somente preparação e remoção explícitas. Adaptadores, suporte e dependências preservados; Firestore em memória, sem integração real. Critérios em KNOWN_ISSUES.md; resultado/logs no Actions/PR #2.

## Opções literais de categoria/produto (QA-EST-008)
39 Selenium previstos: dois novos preservam tags/aspas/entidades em value/rótulo dos seletores, seleção entre telas/snapshots e reset de opção removida. Movimentação seleciona nome literal e altera somente saldo/histórico esperado; consultas/cancelamento não gravam. Mantém os 37 anteriores, suporte, fixture geral e adaptador. Escopo somente seletores, não tabelas/relatórios; Firebase é memória. Resultado/logs integrais no Actions/PR #2 e critérios em KNOWN_ISSUES.md.

## Textos literais nas tabelas e no pedido (QA-EST-009)
Dois Selenium novos, 41 previstos, preservando os 39 anteriores. Cobrem dashboard, Produtos, Cadastro, Reposição, Pedido, Histórico e HTML gerado para impressão, com tags/aspas/entidades literais e sem elementos/atributos fornecidos. Consultas preservam estado/escritas; movimentação conserva textos originais e altera somente saldo/histórico esperado. Pedido é capturado/analisado pelo DOMParser do Chrome, sem testar impressão nativa. Suporte/Firestore de memória/Chart stub/dependências intactos. Critérios e limites em KNOWN_ISSUES.md; resultado/logs no Actions/PR #2.

## Saldo finito em movimentações (QA-EST-010)
Dois novos Selenium mantêm os 41 anteriores: overflow de saldo é recusado antes da persistência, formulário permite correção, quantidades inválidas não gravam e entrada/saída fracionárias preservam dados. Total previsto: 43. Firestore em memória, não integração Firebase real. Critérios e limites em KNOWN_ISSUES.md; conferir resultado integral/logs no Actions/PR #2.


## Limpar todos os filtros do histórico
Movimentações oferece Limpar filtros para esvaziar busca, categoria, tipo e duas datas em uma ação. Redesenha o histórico completo na ordem existente, incluindo registros legados sem data, e devolve foco à busca. Recupera período invertido e consulta vazia; repetir ou limpar um histórico sem registros é seguro. Preserva filtros de Produtos e não grava, exclui ou modifica itens/histórico/categorias.

Aceitação: dois Selenium novos, 45 previstos com os 43 anteriores e suas asserções intactos. Combinam cinco campos, navegação e preservação dos filtros de Produtos, registro sem data, período invertido, resultado vazio, repetição, teclado Enter, foco e banco fictício vazio. Comparam dados completos e contagem de gravações. Adaptadores, fixtures, suporte e dependências intactos; conferir resultado/logs no Actions/PR #2.

Limites: Chrome real isolado, Firestore em memória e Chart.js stub. Não valida SDK/regras/durabilidade/concorrência Firebase ou calendário visual/outros navegadores. Firebase Emulator e snapshots durante gravação continuam pendentes. Sem backend Java existente, dado real, e-mail, migração ou serviço/dependência nova. Branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Resumo da consulta de movimentações
Dois Selenium novos (47 previstos) preservam os 45 anteriores: contagens de total/entrada/saída sobre a lista filtrada, tipo legado separado, vazio, erro/recuperação, Enter/foco/navegação, snapshot e movimento confirmado. Consultar não grava; dados e histórico completos são comparados. O resumo tem role=status e não soma quantidades entre produtos. Adaptadores/dependências intactos; Firestore continua em memória, sem integração real. Critérios/limites em KNOWN_ISSUES.md; execução integral/logs no Actions/PR #2.


## QA-EST-011 — Tipos legados na apresentação
Dois Selenium novos (49 previstos, 47 anteriores intactos): histórico/dashboard com tipos desconhecidos/ausentes, sinal/cor neutros e rótulos literais escapados; resumo, filtros/período/limpeza, snapshot e movimento confirmado com estado/gravações completos. Critérios/limites em KNOWN_ISSUES.md. Renderizadores reais com DOM mínimo e sintaxe app/specs validados localmente, sem navegador local. Conferir Actions/PR #2. Firestore em memória/Chart stub, sem Firebase real, Java/backend, e-mails ou dependências novas.


## Consultar Outros tipos no histórico — 14/12/2026
O filtro de tipo oferece Outros tipos (legados ou nao informados): inclui todos os registros cujo tipo não é exatamente entrada/saida, inclusive texto desconhecido, vazio, ausente ou tipo não textual. Usa o mesmo agrupamento do resumo e a apresentação neutra existente. Não converte nem regrava registros.

Combina busca/categoria/período, mantém ordem e seleção ao navegar/receber snapshot e acompanha movimentação confirmada. Sem período inclui registros sem data; Limpar filtros restaura Todos e foco na busca. Dois Selenium novos, 51 previstos, com os 49 anteriores literalmente intactos: interseção/resumo/vazio/erro/limpeza/escape, navegação/snapshot/nova entrada e estado/escritas completos. Sintaxe e sete consultas do renderizador real com DOM mínimo aprovadas localmente; conferir integral/logs no Actions/PR #2. Suporte/fixtures gerais/dependências/persistência intactos.

Limites: Chrome isolado, Firestore em memória e Chart stub; sem Firebase/SDK/regras/durabilidade/concorrência reais, backend Java existente, dado real, e-mail ou serviço novo. Não audita números legados. Firebase Emulator continua pendente. Branch fix/filtros-estoque-historico, PR #2 base qa/test-automation dependente do PR #1 aberto, fora da main; sem merge/force-push.


## QA-EST-012 — Quantidades inválidas no histórico
Dois Selenium novos, 53 previstos, preservam os 51 anteriores: dashboard/recentes/gráfico/histórico com seis valores inválidos e números válidos; filtros/ordem/resumo/limpeza, snapshot corrigido e nova entrada sem alterar registros legados. Dados/estado/gravações completos conferidos. Sintaxe aprovada e 27 combinações inválidas/quatro válidas do helper real verificadas isoladamente; não é navegador. Conferir Actions/logs no PR #2. Firestore em memória/Chart stub; não SDK/regras Firebase, backend Java, reparo/migração ou auditoria de todos os campos legados. Critérios em KNOWN_ISSUES.md; branch fora da main.


## Buscar produto ou motivo no histórico — 16/12/2026
A busca de Movimentações consulta nome do produto ou motivo, usando a normalização existente de caixa, acentos e espaços nas pontas. Cada registro aparece uma vez mesmo que ambos correspondam. Combina categoria, tipo e período; mantém ordem, resumo, limpeza e seleção na navegação/snapshot. Não consulta outros campos, grava ou modifica registros; motivos ausentes continuam seguros e textos são apresentados literalmente.

Aceitação: dois Selenium novos, 55 previstos com os 53 anteriores literalmente preservados. Motivo acentuado, nome, texto com HTML/aspas, ausência/vazio e interseção completa; filtro de Produtos independente; movimento confirmado/snapshot/navegação/período inválido/limpeza com dados e gravações completos. Seis consultas do render real com DOM mínimo e sintaxe aprovadas localmente, sem navegador. Conferir Actions/logs no PR #2.

Limites: Chrome isolado, Firestore em memória e Chart stub; não valida Firebase/SDK/regras/durabilidade/concorrência reais, backend Java ou outros navegadores. Sem dado real, migração, serviço/dependência nova ou e-mail. Branch fix/filtros-estoque-historico → qa/test-automation, PR #1 aberto, fora da main; sem merge/force-push.
