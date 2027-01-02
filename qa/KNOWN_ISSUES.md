# QA-EST-001 — Busca e filtros fora do escopo do módulo

## Correção proposta
Os cinco controles de Produtos e Movimentações agora registram `input`/`change` dentro do script module. As funções de renderização continuam locais e os critérios existentes de busca, categoria e status/tipo são preservados.

## Evidência anterior
A versão `590bc31` permanece com 10/11 cenários passando: buscar "Zerado QA" mantém os três produtos visíveis.
GitHub Actions: https://github.com/Dudu02170/almoxarifado-controle-estoque/actions/runs/44330277133
Causa: callbacks inline tentavam chamar `renderEstoque`/`renderHist`, funções internas do módulo.

## Critérios de aceitação e reprodução
- Login com dados fictícios; em Produtos, buscar "Zerado QA" deve mostrar somente esse item.
- Combinar busca, categoria e status deve produzir a interseção dos filtros, inclusive resultado vazio. Limpar os controles restaura os três produtos.
- Em Movimentações, combinar nome e entrada/saída deve filtrar o histórico. Limpar os controles restaura as linhas e sua ordem.
- Filtrar não deve modificar produtos, histórico ou realizar gravações.

Executar `cd qa && npm install && npm test`: 16 cenários Selenium, incluindo a asserção original de QA-EST-001 e duas regressões novas. O resultado da execução remota fica no PR da correção. Não se considera validado antes de conferir o CI.

## Continuidade
Esta entrega depende do PR #1 (`qa/test-automation`), ainda aberto. Revisar a suíte primeiro e depois retargetar a correção para main, sem duplicar commits. Próximo passo: validar sincronização/filtros com Firebase Emulator e conferir os controles de data em outros navegadores; não há integração real com Firebase nesta suíte. Os alertas por estoque mínimo e a lista de reposição já existem.

## Evolução — consulta do histórico por período
A versão anterior só permitia nome e tipo. A entrega acrescenta De/Até com limites inclusivos e independentes, combinados com os filtros existentes. Critérios: janeiro de 2026 inclui 01/01 e 31/01; uma data única limita ao próprio dia; período invertido deve informar erro e remover resultados obsoletos; corrigir/limpar restaura a consulta sem alterar dados ou gravar.

Datas armazenadas continuam em DD/MM/AAAA. A comparação converte somente valores válidos para ISO, sem mudar o armazenamento ou ordenar novamente o histórico. Quando há limite de data, registros sem data reconhecível ficam fora do resultado; sem limites, continuam visíveis. Não há migração nem exclusão de registros.

Validação local: sintaxe e diff --check aprovados; a função real de conversão passou em verificações de virada de ano, ano bissexto, datas impossíveis e valores ausentes. Validação Selenium final e evidências devem ser conferidas no PR #2. A suíte tem 16 casos, incluindo as três novas regressões do período com fixture declarada em qa/sandbox.js.

## QA-EST-002 — Cadastro aceita saldo/mínimo negativos e campo numérico vazio

Reconfirmado em `261c840`: executar o handler real de cadastro com quantidade -2 ou mínimo -3 adiciona o item; campo vazio vira zero por `parseFloat(...)||0`. O atributo HTML `min=0` não bloqueia o botão fora de um formulário validado.

Correção: converter o valor completo com `Number`, exigir campo preenchido, finito e não negativo antes de alterar dados ou limpar os campos. Zero explícito e frações continuam aceitos; controles usam `step=any`. Não migra nem modifica registros anteriores.

Aceitação: negativos, vazios e entrada numérica incompleta não gravam, não alteram itens/histórico e preservam o formulário; corrigir permite cadastrar uma vez. Zero e frações preservam os itens anteriores e atualizam os KPIs. Três regressões Selenium novas, mantendo os 16 cenários anteriores. Validação remota e logs devem ser conferidos no PR #2. O adaptador em memória não valida Firestore real, regras ou concorrência.

## QA-EST-003 — Cadastro limpa rascunho e publica item em memória após falha de escrita

Reconfirmado em `bec67fe`: addItem acrescenta em window.items e limpa campos antes de saveData, que captura rejeição sem informar sucesso ao chamador. A execução do handler real com adaptador de falha reproduziu item apenas em memória e rascunho perdido; não é Firebase real.

Correção: cadastro prepara uma lista candidata e só publica em window.items/limpa campos após confirmação de saveData. Falha mantém formulário, saldos, histórico, categorias e persistência anteriores; informa falha e libera retry. saveData retorna booleano e libera isSaving em finally. Durante envio, campos/botão mostram Adicionando... e ficam bloqueados. As quatro ações de escrita recusam chamadas locais enquanto há envio, evitando repetição/interferência durante a confirmação.

Aceitação: rejeição preserva estado/rascunho e retry inclui exatamente uma vez. Espera mantém memória/persistência anteriores e bloqueia cadastro/categoria/remoção locais; confirmação acrescenta só o candidato e reabilita controles. Dois cenários Selenium novos, total 21, com os 19 anteriores ativos. O adaptador QA ganhou hooks explícitos de espera/rejeição antes de publicar a escrita; não executa Firestore, regras, eventos otimistas, concorrência entre clientes ou durabilidade reais.

Sintaxe e reprodução isolada do handler aprovadas; resultado integral/logs no PR #2/Actions. Entrega limitada ao cadastro e bloqueio local durante gravação; avaliar separadamente tratamento de falha das movimentações/remoções, que mantêm seus fluxos anteriores. Sem backend Java, esquema/migração, dependência nova, e-mail ou dados reais. Mesma branch fix/filtros-estoque-historico dependente do PR #1 aberto. Executar cd qa && npm install && npm test.

## QA-EST-004 — Movimentação rejeitada altera saldo/histórico e fecha o rascunho
Reconfirmado em ed455ed: confirmarMov altera item.qtd/window.hist antes de saveData e fecha o modal mesmo quando o retorno é false. Handler real com adaptadores locais reproduziu saída recusada deixando saldo 7, histórico com uma linha e modal fechado. Não é integração Firebase real.

Correção: monta listas candidatas de itens/histórico e só as publica após confirmação de saveData; falha mantém saldo, histórico, categorias e rascunho/modal. Durante espera, campos/botões ficam bloqueados com Gravando..., e os handlers de abrir/fechar/trocar tipo/confirmar recusam interferência local. Após falha, libera retry com o mesmo rascunho; sucesso publica o lote, fecha e atualiza as telas. Mantém fórmulas, arredondamento e validações anteriores.

Aceitação: entrada e saída fracionárias rejeitadas preservam dados/campos e retry grava uma vez; espera mantém o estado anterior e bloqueia repetição/cancelamento/troca de tipo; confirmação publica saldo e histórico juntos, preservando outros produtos e categorias. Três novos Selenium, total 24, mantendo os 21 anteriores e o adaptador existentes. Handlers públicos são chamados em um passo explícito para testar os guards durante espera; demais passos usam UI real. Resultado integral/logs no PR #2/Actions; handler local aprovado em falha, sucesso e espera com adaptadores.

Limites: Firestore em memória, hooks de rejeição/espera e dados fictícios; sem SDK, regras, eventos otimistas, concorrência entre clientes ou durabilidade reais. Não há backend Java. Sem migração, serviço/dependência nova, e-mail ou dado real. Remoção/categorias continuam com fluxos anteriores e avaliação de falha pendente. Branch fix/filtros-estoque-historico dependente do PR #1 aberto; sem merge/force-push. Executar cd qa && npm install && npm test (Node 22/Chrome).

## QA-EST-005 — Remoção rejeitada desaparece apenas da memória
Reconfirmado em 9405f08: removeItem executava splice antes de saveData e redesenhava a tela apesar de false. O handler real com escrita rejeitada deixou um produto a menos em memória. Corrigido com lista candidata: só publica/remonta telas após confirmação da gravação; falha conserva lista, saldos, histórico, categorias e campos. Cancelar não grava. Índice inválido é recusado antes do diálogo.

Durante espera, os botões de remoção ficam desabilitados e o escolhido mostra Removendo...; guards locais existentes bloqueiam repetição/cadastro/categoria/movimentação. Sucesso remove exatamente o produto solicitado, preserva histórico (inclusive referências antigas ao produto) e recompõe índices, filtros/KPIs e botões. Falha reabilita os botões e permite retry explícito.

Duas novas regressões Selenium, total 26 com os 24 anteriores intactos: remoção pela tabela filtrada com cancelamento, rejeição, retry único e histórico preservado; remoção pelo cadastro em espera sem alteração antecipada, guards, rascunho e índices restantes corretos. Fixture de datas e adaptador/hooks existentes preservados, sem mudar asserções anteriores. Sintaxe/diff locais; resultado integral/logs no Actions/PR #2.

Limites: UI real e Firestore em memória, sem SDK/regras/eventos otimistas/concorrência/durabilidade reais. Não resolve mudança externa de índices ou exclusão concorrente, nem altera fluxo de categorias ainda pendente. Sem backend Java existente, serviço/dependência/migração, dado real ou e-mail externo. Branch fix/filtros-estoque-historico, dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-EST-006 — Categoria rejeitada altera memória e limpa rascunho
Reconfirmado em cc5d9e7: addCat executa push/limpa campo antes de saveData, ignorando false. Categoria recusada aparece apenas em memória/opções e o nome digitado se perde. Correção prepara extraCats candidato e só publica/limpa/recompõe opções depois da confirmação. Falha conserva categorias, opções, produtos, histórico e ambos os rascunhos; retry cria uma categoria. Durante espera, campo/botão Criando... ficam desabilitados, com guards locais existentes bloqueando outras escritas.

Dois novos Selenium, 28 no total, mantendo os 26 anteriores e adaptador/hooks/fixtures/dependências. Cobrem rejeição/recuperação/duplicata, espera/bloqueios, preservação integral de listas/histórico/campos e opção nova selecionável no cadastro/filtro. Sintaxe e reprodução isolada locais; conferir Actions/logs no PR #2 antes de declarar aprovado.

Limites: Firestore em memória e espera/rejeição simuladas; não valida SDK/regras/eventos otimistas/concorrência/durabilidade reais. Bloqueio é local, sem resolver snapshots externos perdidos durante envio. Sem backend Java existente, migração/dependência/serviço novo, dados reais ou e-mail. Mesma branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main, sem merge/force-push. Próximo passo: Firebase Emulator para rejeições/persistência reais e revisão dos snapshots durante envio. Executar cd qa && npm install && npm test.

## QA-EST-007 — Dashboard conserva dados ao remover o último produto
Reconfirmado em 9fc67d6: renderDash retorna imediatamente com items.length===0. KPIs, alertas/lista crítica e gráfico anteriores permanecem após remover o último produto; carga vazia também não renderiza seus indicadores/histórico. A função real isolada reproduziu o painel antigo, com adaptadores mínimos (não navegador/Firestore).

Correção: renderizar totais zero e percentuais zero sem divisão por zero, limpar alertas/lista crítica e destruir gráfico anterior. Sem categorias com produtos, mostrar Nenhum produto cadastrado e ocultar o espaço do gráfico; cadastrar um produto restaura indicadores e espaço. Histórico continua sendo renderizado, inclusive de produtos removidos. Não altera listas/persistência nem semeia estoque vazio.

Aceitação: remoção dos três produtos pela UI termina com KPIs/barras zero, sem alerta antigo, histórico integral preservado e telas de estoque/reposição/pedido vazias coerentes. Banco fictício inicialmente vazio com categoria extra abre sem seed ou gravação adicional; cadastro posterior restaura o painel. Dois Selenium novos, total 30, mantendo os 28 anteriores, adaptadores, fixtures, suporte e dependências intactos. Preparação vazia usa a API do adaptador existente; demais passos são UI real no Chrome/loopback. Conferem listas/histórico/gravações completos. Chart.js permanece substituído pelo stub já existente: não afirmam validação gráfica da biblioteca real.

Sintaxe e sonda da função real aprovadas; resultado integral/logs devem ser conferidos no Actions/PR #2. Sem backend Java existente, Firestore/SDK/regras/concorrência/durabilidade reais, e-mail externo, dependência/migração/serviço ou dado real. Firebase Emulator e snapshots durante envio continuam pendentes. Mesma branch fix/filtros-estoque-historico, base qa/test-automation e PR #1 aberto; fora da main, sem merge/force-push. Executar cd qa && npm install && npm test (Node 22/Chrome).

## Ajustar estoque mínimo de produto existente
Na versão 402ca68, o mínimo só podia ser informado no cadastro; as tabelas ofereciam apenas remoção. Produtos e Cadastro agora oferecem Minimo, que abre um diálogo com o valor atual. Aceita zero e frações finitas não negativas, usando ponto decimal; cancelar, manter o valor ou informar entrada inválida não grava. Configurar mínimo não é movimentação: saldo, histórico, categoria, metadados e demais produtos permanecem intactos.

A edição prepara uma lista candidata e só publica/redesenha após saveData confirmar. Erro conserva o mínimo anterior e reabilita a ação; retry explícito reabre o diálogo para informar novamente o valor. Durante espera, os botões de mínimo ficam desabilitados/Gravando... e os guards locais bloqueiam outras escritas. Sucesso recalcula status, KPIs, reposição e pedido pelas regras existentes, preservando filtros.

Aceitação: edição em tabela filtrada e Cadastro atualiza o produto correto; zero retira item com saldo positivo da reposição, fração o inclui novamente com sugestão recalculada. Cancelamento/igual/inválidos não gravam; falha e espera conservam dados até confirmação, e retry grava uma vez. Três Selenium novos, 33 previstos, mantendo os 30 anteriores e todas as suas asserções, adaptadores, fixtures, suporte e dependências. Função real isolada e sintaxe aprovadas; resultado integral/logs no Actions/PR #2 antes de declarar aprovado.

Limites: diálogo nativo, com ponto decimal; valor digitado precisa ser reinformado após falha. Firestore em memória e Chart.js stub, sem SDK/regras/concorrência/durabilidade reais. O documento inteiro continua sendo gravado pelo mecanismo existente; Firebase Emulator e snapshots durante envio seguem pendentes, sem garantia entre clientes concorrentes. Sem backend Java existente, migração, serviço/dependência nova, e-mail ou dado real. Mesma branch fix/filtros-estoque-historico/PR #2 dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Busca por nome com ou sem acentos
Produtos e Movimentações normalizam somente a comparação de nomes: caixa, acentos compostos/decompostos e espaços nas bordas. Consultas vazias/whitespace mostram todos os itens que atendem aos demais filtros. Categoria/status/tipo/período e erro de intervalo mantêm as regras existentes. Dados, grafia, saldos, histórico e persistência não mudam.

Aceitação: dois Selenium novos (35 previstos, 33 anteriores intactos) cobrem nomes fictícios com acentos compostos/decompostos, busca parcial, resultado vazio/limpeza e combinação completa dos filtros. Comparam estado integral e contagem de escritas após preparação explícita pelo adaptador existente. Suporte, fixture geral, dependências e asserções anteriores preservados. Sintaxe e cinco vetores do normalizador verificados; resultado/logs no Actions/PR #2.

Limites: nomes somente; não altera detecção de duplicata nem normaliza dados salvos. Chrome isolado, Firestore em memória e Chart.js stub; Firebase Emulator/regras/durabilidade/concorrência e snapshots durante envio continuam pendentes. Sem backend Java existente, dado real, serviço novo ou e-mail externo. Mesma branch dependente do PR #1 aberto, fora da main.

## Filtrar histórico por categoria
A versão f590d7f oferece busca por nome, tipo e período, mas não categoria em Movimentações. A entrega adiciona a interseção por categoria exata. Opções vêm de hist.cat textual não vazio, sem depender de produtos atuais/extraCats, e são criadas como texto com Option. Histórico de produto removido continua consultável. Atualização mantém categoria válida; se ela deixar de existir no histórico, somente esse filtro volta a Todas as categorias. Dados e ordem permanecem intactos; sem migração/gravação de consulta.

Aceitação: dois Selenium novos, 37 previstos, mantendo os 35 anteriores e suas asserções. Combinam os quatro filtros, erro de intervalo/recuperação, navegação, categoria de produto removido, snapshot recebido, seleção literal/preservada/obsoleta e estado/gravações completos. Preparação usa somente o adaptador de memória existente. Três sondagens da função real com DOM mínimo e sintaxe aprovadas; resultado integral/logs no Actions/PR #2 antes de declarar aprovado.

Limites: filtro somente sobre categoria salva no histórico, sem inferir categoria atual, alterar grafia/dados ou recategorizar registros. Chrome isolado, Firestore em memória e Chart.js stub; sem SDK/regras/durabilidade/concorrência reais ou backend Java existente. Firebase Emulator e snapshots durante gravações seguem pendentes. Sem dado real, e-mail, serviço/dependência nova. Mesma branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main e sem merge/force-push. Reproduzir: cd qa && npm install && npm test.

## QA-EST-008 — Seletores interpretavam nomes e categorias como HTML
Reconfirmado em 12b477e por inspeção: populateCatFilters interpola rótulos em innerHTML para eCat, cCat e mItem, sem value explícito. Marcação/entidades alteram rótulo e valor selecionável; a movimentação procura pelo nome exato e pode não localizar o produto.

Correção: as três listas são montadas com Option textual e value literal, preservando ordem, placeholders e seleção enquanto ela existir. Se a opção deixa de existir, volta somente ao placeholder. Não normaliza nomes, altera dados, muda pesquisa/duplicata nem regrava consultas. A correção é restrita aos seletores: apresentação textual nas tabelas/relatórios ainda requer revisão separada.

Aceitação: dois Selenium novos, 39 previstos com os 37 anteriores intactos. Categorias com tags/aspas/entidades preservam valor/rótulo, filtram o produto e mantêm seleção entre telas/snapshots; opção removida volta ao placeholder sem perder outra seleção. Produto com marcação/entidade literal é selecionável, cancelar não grava e entrada soma somente seu saldo/histórico com nome/categoria exatos. Estado e contagens de gravação completos comparados. Suporte, fixture geral, adaptador e dependências intactos; logs e resultado integral no Actions/PR #2.

Limites: Chrome real isolado, Firestore em memória e Chart.js stub; sem SDK/regras/durabilidade/concorrência reais ou backend Java existente. Sem dado real, e-mail, migração, serviço/dependência nova. Firebase Emulator, snapshots durante gravação e apresentação nas demais superfícies continuam pendentes. Mesma branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-EST-009 — Tabelas, dashboard e pedido impresso interpretavam textos como HTML
Reconfirmado em 4b5b3e4: renderizações interpolavam nome/categoria/motivo/data em innerHTML e document.write sem escapar. Nome com tag perde a grafia literal; aspas podem criar atributos em title. QA-EST-008 já protegia seletores, mas deixava essas superfícies pendentes.

Correção: escape de texto/atributo HTML nas tabelas de Produtos, Cadastro, Reposição, Pedido e Histórico, nos alertas/críticos/recentes do dashboard e nas linhas do pedido impresso. Nomes/categorias/datas/motivos originais continuam no estado, seletores, filtros, prompts, movimentações e mensagens textuais; não aplica escape ao armazenamento nem ao e-mail de texto. Indicadores, saldos, mínimos, ordem e ações por índice mantêm regras existentes.

Aceitação: dois novos Selenium, 41 previstos com os 39 anteriores intactos. Dados fictícios com tags, aspas e entidades permanecem literais em todas as superfícies/atributos, sem criar elementos/atributos fornecidos; consulta não grava nem modifica estado. Movimentação mantém nome/categoria/motivo exatos e altera somente saldo/histórico esperado; filtro exato continua funcionando; pedido HTML gerado é capturado e analisado pelo DOMParser do Chrome com textos/totais corretos, sem abrir impressão nativa. Adaptadores e dependências intactos. Conferir resultado/logs no Actions/PR #2.

Limites: Chrome isolado, Firestore em memória e Chart.js stub; a captura do pedido valida HTML gerado, não janela/impressora/PDF nativos. Sem SDK/regras/durabilidade/concorrência Firebase reais ou backend Java existente. Firebase Emulator e snapshots durante gravação seguem pendentes; não é auditoria completa de tipos numéricos/dados legados. Sem dado real, e-mail, migração ou serviço/dependência nova. Branch fix/filtros-estoque-historico, PR #2 dependente do PR #1 aberto, fora da main. Executar cd qa && npm install && npm test.

## QA-EST-010 — Entrada podia produzir saldo infinito
Reconfirmado em aa5424c: confirmarMov aceita quantidade positiva sem exigir finitude e calcula o próximo saldo sem validar o resultado. Com saldo 1e308 e entrada 1e308, a soma produz Infinity e segue para saveData. O controle numérico aceita ambos os valores finitos; não depende de digitar Infinity no campo.

Correção: quantidade precisa ser finita e positiva, e saldo calculado precisa ser finito antes de construir/gravar itens e histórico ou bloquear controles. Recusa mostra alerta, preserva formulário/estado e permite corrigir. Mantém arredondamento de saldo a duas casas, comparação de saída insuficiente e regras anteriores. Não é auditoria/reparo de dados legados ou garantia de precisão para magnitudes extremas; não impõe novo limite comercial.

Aceitação: dois Selenium novos, 43 previstos, preservando os 41 anteriores. Snapshot fictício com saldo alto e entrada pelo controle real reproduzem overflow sem mutação/gravação, mantêm campos e permitem corrigir para entrada finita. Quantidades vazia/zero/negativa/não representável são recusadas; entrada/saída fracionárias continuam persistindo somente saldo e histórico esperados. Conferir execução/logs no Actions/PR #2. Adaptadores/dependências intactos.

Limites: Chrome isolado, Firestore em memória e Chart.js stub, sem SDK/regras/durabilidade/concorrência reais, backend Java, dado real ou e-mail externo. Firebase Emulator e snapshots durante gravação continuam pendentes. Mesma branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.


## Limpar todos os filtros do histórico
Movimentações oferece Limpar filtros para esvaziar busca, categoria, tipo e duas datas em uma ação. Redesenha o histórico completo na ordem existente, incluindo registros legados sem data, e devolve foco à busca. Recupera período invertido e consulta vazia; repetir ou limpar um histórico sem registros é seguro. Preserva filtros de Produtos e não grava, exclui ou modifica itens/histórico/categorias.

Aceitação: dois Selenium novos, 45 previstos com os 43 anteriores e suas asserções intactos. Combinam cinco campos, navegação e preservação dos filtros de Produtos, registro sem data, período invertido, resultado vazio, repetição, teclado Enter, foco e banco fictício vazio. Comparam dados completos e contagem de gravações. Adaptadores, fixtures, suporte e dependências intactos; conferir resultado/logs no Actions/PR #2.

Limites: Chrome real isolado, Firestore em memória e Chart.js stub. Não valida SDK/regras/durabilidade/concorrência Firebase ou calendário visual/outros navegadores. Firebase Emulator e snapshots durante gravação continuam pendentes. Sem backend Java existente, dado real, e-mail, migração ou serviço/dependência nova. Branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Resumo das movimentações consultadas
Movimentações mostra total de registros, entradas e saídas da mesma lista filtrada da tabela. Busca/categoria/tipo/período continuam em interseção e registros sem data continuam incluídos sem limite de datas. Tipos legados desconhecidos entram no total e aparecem separadamente em Outros tipos, sem serem contados como saída no resumo. Quantidades de produtos distintos não são somadas.

Período invertido substitui a contagem anterior por Historico: periodo invalido., em vez de apresentar zero como consulta válida. Corrigir/limpar recupera resumo e tabela. Recalcula ao receber snapshot, navegar ou confirmar movimentação. Consulta somente leitura; não altera saldos, histórico ou persistência.

Aceitação: dois Selenium novos, 47 previstos com os 45 anteriores e asserções intactos. Cobrem interseção completa, contagens por tipo, vazio, período inválido/limpeza por Enter, foco, navegação, histórico inicialmente vazio, snapshot com tipo legado e atualização após movimento confirmado com estado/gravações completos. Adaptadores/fixtures/dependências intactos. Conferir regressão/logs no Actions/PR #2 antes de declarar aprovado.

Limites: Chrome isolado, Firestore em memória e Chart.js stub; não valida SDK/regras/durabilidade/concorrência Firebase, calendário visual ou backend Java inexistente. Não recategoriza tipos legados nem muda a apresentação antiga das suas linhas. Firebase Emulator e snapshots durante gravação continuam pendentes. Sem dado real, e-mail, serviço/dependência nova ou migração. Branch fix/filtros-estoque-historico dependente do PR #1 aberto, fora da main e sem merge/force-push.


## QA-EST-011 — Tipo legado era exibido como saída
Reconfirmado em a8c5216: histórico/dashboard usavam entrada ? positivo : saída, classificando ajustes desconhecidos ou tipo ausente como Saida com sinal negativo. O resumo já distinguia Outros tipos.

Correção: apresentação compartilhada preserva Entrada/Saida; string desconhecida mostra Outro tipo: valor literal escapado, e ausência/vazio/tipo não textual mostra Tipo nao informado. Cor neutra e quantidade sem sinal acrescentado para desconhecidos; dashboard usa ? com rótulo acessível. Não infere direção, recategoriza, regrava ou repara registros. Filtros conhecidos e ordem permanecem iguais.

Aceitação: dois Selenium novos (49 previstos, 47 anteriores intactos) verificam tipos conhecidos/legados/ausentes e marcação literal, resumo coerente, consulta sem gravação, filtros/período/limpeza, snapshot e nova entrada preservando histórico/saldo esperado. Adaptadores/fixtures gerais/dependências intactos. Sintaxe app/specs aprovada; renderizadores reais com DOM mínimo reproduziram erro anterior e apresentação neutra/escape/imutabilidade depois, sem constituir navegador. Conferir resultado/logs no Actions/PR #2.

Limites: Chrome isolado, Firestore em memória e Chart.js stub, sem Firebase real/SDK/regras/durabilidade/concorrência ou backend Java existente. Não valida valores numéricos legados nem cria filtro novo para cada tipo. Sem migração, dado real, e-mail ou serviço novo. Branch fix/filtros-estoque-historico, dependente do PR #1 aberto, fora da main. Executar cd qa && npm install && npm test.


## Consultar Outros tipos no histórico — 14/12/2026
O filtro de tipo oferece Outros tipos (legados ou nao informados): inclui todos os registros cujo tipo não é exatamente entrada/saida, inclusive texto desconhecido, vazio, ausente ou tipo não textual. Usa o mesmo agrupamento do resumo e a apresentação neutra existente. Não converte nem regrava registros.

Combina busca/categoria/período, mantém ordem e seleção ao navegar/receber snapshot e acompanha movimentação confirmada. Sem período inclui registros sem data; Limpar filtros restaura Todos e foco na busca. Dois Selenium novos, 51 previstos, com os 49 anteriores literalmente intactos: interseção/resumo/vazio/erro/limpeza/escape, navegação/snapshot/nova entrada e estado/escritas completos. Sintaxe e sete consultas do renderizador real com DOM mínimo aprovadas localmente; conferir integral/logs no Actions/PR #2. Suporte/fixtures gerais/dependências/persistência intactos.

Limites: Chrome isolado, Firestore em memória e Chart stub; sem Firebase/SDK/regras/durabilidade/concorrência reais, backend Java existente, dado real, e-mail ou serviço novo. Não audita números legados. Firebase Emulator continua pendente. Branch fix/filtros-estoque-historico, PR #2 base qa/test-automation dependente do PR #1 aberto, fora da main; sem merge/force-push.


## QA-EST-012 — Quantidade legada inválida interrompia a renderização (15/12/2026)
Reconfirmado por inspeção em add2f726: dashboard/histórico chamam h.qtd.toFixed(1) sem validar tipo. A chamada original reproduziu TypeError para string, null, ausência, objeto e booleano. Números não finitos também podiam aparecer como NaN/Infinity. Reprodução isolada da formatação, sem navegador/Firebase.

Correção: apresentação compartilhada aceita somente number finito não negativo, mantendo o arredondamento/sinal anterior. Demais valores mostram Quantidade invalida sem sinal ou conversão, inclusive negativos. O registro e seu tipo continuam consultáveis, não viram zero e não são regravados. Não altera saldo, agregação por tipo ou regras das movimentações novas. Validação dos campos dos produtos é outro escopo.

Aceitação: dois Selenium novos, 53 previstos com os 51 anteriores literalmente preservados. Snapshot fictício com seis quantidades inválidas e valores válidos verifica recentes/dashboard/gráfico/histórico, navegação, resumo e dados completos sem escrita de consulta; interseção de filtros/período inválido/limpeza, snapshot corrigido e nova entrada preservam todos os registros legados e saldo esperado. Sintaxe app/specs aprovada. Helper real aprovou 27 combinações inválidas e quatro válidas isoladamente; não constitui navegador. Conferir regressão integral/logs no Actions/PR #2.

Limites: Chrome isolado, Firestore em memória e Chart stub; não Firebase real/SDK/regras/durabilidade/concorrência, backend Java ou auditoria completa do estoque legado. Não migra/repara quantidade. Firebase Emulator e outros navegadores pendentes. Sem dados reais, e-mail, serviços/dependências novos, migração, merge ou force-push. Branch fix/filtros-estoque-historico, PR #2 base qa/test-automation dependente do PR #1 aberto, fora da main.


## Buscar produto ou motivo no histórico — 16/12/2026
A busca de Movimentações consulta nome do produto ou motivo, usando a normalização existente de caixa, acentos e espaços nas pontas. Cada registro aparece uma vez mesmo que ambos correspondam. Combina categoria, tipo e período; mantém ordem, resumo, limpeza e seleção na navegação/snapshot. Não consulta outros campos, grava ou modifica registros; motivos ausentes continuam seguros e textos são apresentados literalmente.

Aceitação: dois Selenium novos, 55 previstos com os 53 anteriores literalmente preservados. Motivo acentuado, nome, texto com HTML/aspas, ausência/vazio e interseção completa; filtro de Produtos independente; movimento confirmado/snapshot/navegação/período inválido/limpeza com dados e gravações completos. Seis consultas do render real com DOM mínimo e sintaxe aprovadas localmente, sem navegador. Conferir Actions/logs no PR #2.

Limites: Chrome isolado, Firestore em memória e Chart stub; não valida Firebase/SDK/regras/durabilidade/concorrência reais, backend Java ou outros navegadores. Sem dado real, migração, serviço/dependência nova ou e-mail. Branch fix/filtros-estoque-historico → qa/test-automation, PR #1 aberto, fora da main; sem merge/force-push.


## Ordenação por data no histórico (17/12/2026)

A ordem de registro permanece como padrão. A consulta pode mostrar datas mais antigas ou mais recentes primeiro, com empates na ordem de registro e datas inválidas no fim. Limpar filtros restaura o padrão. O cenário Selenium verifica a combinação com filtros, o resumo e a preservação dos dados.


## Filtrar validade da data no histórico (18/12/2026)

A consulta permite exibir movimentações com ou sem data válida. Ausência, valores não textuais e datas impossíveis entram em “Sem data válida”. O filtro combina com tipo e período. Como o período exige uma data válida, combiná-lo com “Sem data válida” mostra a consulta vazia. Limpar filtros restaura todas as datas e o foco da busca.

Aceitação — o cenário Selenium verifica a consulta, o resumo, a limpeza por teclado e a preservação dos dados e das gravações no adaptador.


## Baixar o histórico visível em JSON (19/12/2026)

A exportação usa as linhas na ordem da consulta e inclui os seis campos exibidos. Consulta vazia ou período inválido desativam o botão. O teste Selenium confere o arquivo preparado no navegador e a ausência de gravações.


## Ordenar produtos por quantidade (20/12/2026)

A tabela de Produtos mantém a ordem de cadastro como padrão e permite ordenar por menor ou maior saldo. A ordem combina com os filtros e preserva as ações por produto e os registros armazenados.


## Produto exato no histórico — 24/12/2026
O seletor usa os nomes presentes nas movimentações, incluindo produtos removidos do estoque, e combina com busca, categoria, tipo, validade/data e ordenação. A seleção acompanha atualizações enquanto o nome existir no histórico; ao desaparecer, volta a Todos sem limpar os demais critérios. Limpar filtros remove também esse seletor. Consultar não grava dados.

Aceitação: dois Selenium novos distinguem nomes parecidos, conferem resumo/interseção/vazio/limpeza/foco/navegação, nomes literais e seleção preservada após remoção do estoque ou retirada do histórico. Usa nome histórico exato, sem inventar ID: produtos distintos com o mesmo nome não são diferenciados. Suporte/fixtures gerais/dependências preservados. Firestore em memória e dados fictícios; sem Firebase real, backend Java ou e-mails. Conferir Actions/logs no PR #2.


## QA-EST-013 — Mínimo textual em outra base (25/12/2026)

O prompt convertia 0x10, 0b11 e 0o10 em 16, 3 e 8, podendo gravar limites diferentes do formato decimal informado ao usuário. A edição agora exige sintaxe decimal antes da conversão. Conserva zero, frações com ponto, sinais, expoente decimal, espaços externos, valor inalterado e validação de número finito não negativo; não muda dados existentes ou fórmulas de reposição.

Aceitação: um Selenium novo recusa seis variantes sem gravação ou mudança de produtos/histórico/filtros e recupera com decimal, recalculando a situação. Os 64 cenários anteriores e asserções permanecem. Sonda local do método real com DOM mínimo reproduziu seis conversões antigas, seis recusas depois e oito entradas decimais equivalentes; não constitui navegador. Sintaxe aprovada; conferir 65 cenários previstos e logs no Actions/PR #2.

Limites: Chrome com Firebase em memória e dados fictícios, sem Firebase real, concorrência, backend Java ou envio de e-mail. Sem migração ou dependência nova. Branch fix/filtros-estoque-historico, PR #2 para qa/test-automation e dependente do PR #1 aberto; fora da main.


## QA-EST-014 — Impressão com pop-up bloqueado (26/12/2026)

Reproduzido TypeError no método printPedido quando window.open retorna null. A ação agora informa que é necessário permitir pop-ups e tentar novamente, sem acessar document inexistente. O pedido e os dados permanecem; a tentativa seguinte usa o fluxo de impressão existente.

Aceitação: um Selenium novo cobre clique real no botão com abertura bloqueada, aviso, ausência de erro global/gravação e recuperação com documento de impressão capturado, título e itens críticos esperados. Os 65 cenários anteriores ficam intactos. Sonda local do método real reproduziu o erro antigo e verificou bloqueio/recuperação com janela fictícia. Conferir 66 cenários e logs no Actions/PR #2.

Limites: janela/documento de impressão controlados no teste, sem impressora/diálogo real, Firebase real ou e-mail externo. Sem dependência nova. Branch fix/filtros-estoque-historico para qa/test-automation, PR #1 ainda aberto; fora da main.


## QA-EST-015 — Movimentação sem efeito no saldo (27/12/2026)

Uma quantidade positiva menor que a precisão de duas casas podia criar histórico mantendo o saldo inalterado. Agora o saldo arredondado é conferido antes de salvar; se for igual ao saldo atual, a ação informa o problema e mantém formulário, estoque e histórico. Quantidades finitas que mudam o saldo conservam o fluxo e arredondamento existentes.

Aceitação: um Selenium novo cobre entrada/saída com duas quantidades sem efeito, zero gravações/histórico e recuperação com entrada válida, uma gravação e histórico correto; os 66 anteriores permanecem, 67 previstos. Sintaxe aprovada. Conferir Actions/logs no PR #2. Não redefine unidade nem repara registros antigos.

Limites: Chrome com Firebase em memória, sem SDK/regras/concorrência reais, backend Java ou e-mail. Sem migração ou dependência nova. Branch fix/filtros-estoque-historico para qa/test-automation, PR #1 aberto; fora da main.


## 28/12/2026 — Ordenar produtos por nome

A tabela oferece Nome A–Z/Z–A, com comparação pt-BR, acentos/caixa equivalentes e números naturais. A projeção combina filtros, mantém índice original nas ações e não reordena dados salvos. Limpar filtros mantém a ordenação. Um Selenium novo cobre números 2/10, ambos os sentidos, interseção de filtros, limpeza/navegação, identidade da ação e estado/gravações completos intactos. Os 67 anteriores permanecem; 68 previstos. Sintaxe aprovada; conferir Actions/logs no PR #2. Chrome/Firebase em memória, sem backend Java ou integração real, migração, dependência ou e-mail. Branch fix/filtros-estoque-historico para qa/test-automation, PR #1 aberto; fora da main.


## 29/12/2026 — Consultar produtos por estoque mínimo

Produtos oferece Todos os mínimos, Mínimo zero e Mínimo maior que zero. O critério exige mínimo numérico finito, sem converter valores legados; a opção Todos mantém o comportamento existente. Combina busca/categoria/situação/ordenação e resumo, permanece ao navegar/redesenhar e é removido ao limpar filtros, preservando ordenação e foco na busca. Não muda regras de situação ou reposição.

Aceitação: um Selenium novo, 69 previstos com os 68 anteriores intactos, verifica mínimo zero e fracionário positivo, interseção/vazio/resumo, índice correto da ação, limpeza por teclado, navegação e ausência de gravações ao consultar. Edição confirmada de 2.5 para zero reaplica o filtro; saldo/histórico/outros produtos ficam preservados. Fixtures/adaptadores/dependências gerais intactos. Conferir regressão integral e logs no Actions/PR #2.

Limites: Chrome com Firebase em memória e Chart stub, sem SDK/regras/concorrência reais, backend Java ou e-mail. Não migra nem repara mínimos legados. Branch fix/filtros-estoque-historico para qa/test-automation, dependente do PR #1 aberto; fora da main.


## 30/12/2026 — Baixar produtos visíveis em JSON

A exportação acompanha busca, categoria, situação, mínimo e ordenação da tabela. Inclui somente nome, categoria, quantidade armazenada (sem arredondar), mínimo e código de situação. Não é backup/importação do banco. Consulta vazia desativa o botão; redesenhar limpa o aviso. Falha informa erro, remove link/revoga URL e permite tentar novamente.

Aceitação: dois Selenium novos conferem JSON/ordem/campos literais/valores fracionários, exclusão de campos internos, vazio/limpeza, falha controlada e recuperação após snapshot, sem gravações da consulta. Os 69 casos anteriores permanecem, 71 previstos; conferir Actions/logs. Sintaxe e sonda do código real com DOM mínimo aprovadas.

Limites: Chrome isolado e Firestore em memória; teste captura Blob e clique do download, sem comprovar gravação no disco do usuário, Firebase real, backend Java ou e-mail. Sem migração ou dependência nova. Branch fix/filtros-estoque-historico, PR #2 para qa/test-automation depende do PR #1 aberto; fora da main.


## QA-EST-016 — Arredondamento invertia a movimentação (31/12/2026)

Com estoque 1.001, entrada 0.001 produzia saldo 1.00; com 1.009, saída 0.001 produzia 1.01. O cadastro admite mais de duas casas, portanto o arredondamento existente podia inverter o sentido do movimento. Agora recusa antes de gravar se entrada reduzir ou saída aumentar saldo, preservando formulário/histórico. Mantém arredondamento de duas casas e a guarda anterior de saldo inalterado; não migra quantidades antigas.

Aceitação: um Selenium novo cobre as duas recusas sem escritas, campos/controles preservados e recuperação com quantidade válida/uma gravação/histórico exato. Os 71 anteriores intactos, 72 previstos. Sintaxe aprovada; sonda aritmética reproduziu duas inversões e verificou duas recuperações. Conferir Actions/logs.

Chrome com Firestore em memória, sem SDK/regras/concorrência reais, backend Java ou e-mail. Sem migração/dependência nova. Branch fix/filtros-estoque-historico, PR #2 depende do #1 aberto; fora da main.


## QA-EST-017 — Saldo desatualizado no modal de movimentação (01/01/2027)

Ao receber snapshot com o modal aberto, o seletor preservava o produto, mas Saldo atual continuava mostrando a quantidade anterior. Produto removido limpava a seleção sem limpar esse saldo. Reabrir também apagava o saldo apesar de manter o produto selecionado. A apresentação agora é recomposta após renderAll e ao abrir, usando o mesmo helper de troca de produto. Não altera quantidade digitada, motivo, direção nem a revalidação/persistência da movimentação.

Aceitação: dois Selenium novos verificam reabertura, snapshot de saldo fracionário, rascunho/direção preservados e saída confirmada sobre o saldo novo; remoção por snapshot limpa seleção/saldo, confirmação exige produto e escolher outro recupera a apresentação sem escrita. Fixtures recebidas têm escritas separadas das ações da aplicação. Os 72 anteriores e asserções intactos; 74 previstos. Conferir Actions/logs no PR #2.

Limites: Chrome com Firestore em memória e dados fictícios; não valida SDK/regras/durabilidade/concorrência Firebase reais nem exclusão mútua. Sem backend Java, dado real, e-mail, migração ou dependência nova. Branch fix/filtros-estoque-historico para qa/test-automation, dependente do PR #1 aberto; fora da main.


## QA-EST-018 — Saldo fracionário aparecia como zero no modal (02/01/2027)

updateSaldoInfo arredondava a uma casa: saldo 0.04 era apresentado como 0. Agora o aviso usa o valor numérico completo já armazenado, sem arredondar. Mantém formatação das tabelas, precisão de gravação das movimentações e dados existentes.

Aceitação: um Selenium novo recebe fixture com saldo 0.04, verifica aviso e consulta sem gravação, saída 0.03 com saldo 0.01/histórico exato e uma escrita, reabertura com valor correto. Os 74 anteriores e asserções preservados; 75 previstos. Conferir Actions/logs no PR #2.

Chrome/Firestore em memória, sem SDK/regras/concorrência Firebase reais, backend Java, migração, dependência ou e-mail. Branch fix/filtros-estoque-historico para qa/test-automation, dependente do PR #1 aberto; fora da main.
