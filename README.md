# Almoxarifado · Controle de Estoque

Sistema web de almoxarifado para uma indústria controlar materiais de escritório, brindes, informática, limpeza e itens de produção. A equipe registra entradas e saídas, vê o que está acabando e gera o pedido de compra com um clique.

> Versão de portfólio: o nome da empresa, os e-mails e as credenciais foram removidos.

## Funcionalidades

- **Dashboard** com totais, itens críticos, últimas movimentações e gráfico de itens por categoria (Chart.js).
- **Busca por nome:** Produtos e Movimentações aceitam consultas com ou sem acentos e ignoram espaços nas bordas, preservando a grafia original e os demais filtros.
- **Produtos** com busca e filtros por categoria e por situação: **OK**, **Repor** (abaixo do mínimo) e **Zerado**.
- **Movimentações** de entrada e saída com motivo e histórico filtrável por produto, categoria, tipo e período (datas inicial/final inclusivas).
- **Preservação na gravação:** cadastro e movimentações só publicam os dados após confirmação. Falha mantém o rascunho para nova tentativa; durante o envio, a ação fica bloqueada contra repetição local.
- **Reposição:** lista automática dos itens abaixo do estoque mínimo, com quantidade sugerida (dobro do mínimo).
- **Pedido de compra** pronto para imprimir ou enviar por e-mail (EmailJS).
- **Resumo semanal** do almoxarifado enviado por e-mail.
- **Cadastro** de itens e categorias.
- **Estoque mínimo ajustável:** em Produtos ou Cadastro, use **Minimo** para alterar o limite do produto existente. Aceita zero e frações com ponto decimal; recalcula indicadores, reposição e pedido sem mudar saldo ou histórico. Cancelar ou manter o valor não grava. Erro conserva o mínimo anterior; reabra a ação para tentar novamente.
- **Sincronização em tempo real** entre computadores com Cloud Firestore e login com Firebase Authentication.

## Como rodar

1. Crie um projeto no [Firebase](https://console.firebase.google.com) com **Authentication (e-mail e senha)** e **Cloud Firestore**.
2. No `index.html`, preencha o objeto `firebaseConfig` com os dados do seu app da Web.
3. Em `EMAILS_DESTINO`, coloque os e-mails que vão receber o pedido de compra e o resumo.
4. Para o envio de e-mail, crie uma conta gratuita no [EmailJS](https://www.emailjs.com/) e informe o Service ID, o Template ID e a Public Key na tela de envio.
5. Abra o `index.html` com um servidor estático (`npx serve .`) ou publique com `firebase deploy --only hosting`.

## Tecnologias

JavaScript (módulos ES) · HTML · CSS · Firebase Authentication · Cloud Firestore · Chart.js · EmailJS

## Autor

**Eduardo Consul** · [LinkedIn](https://www.linkedin.com/in/eduardo-consul/) · [GitHub](https://github.com/Dudu02170)

A remoção de produtos exige confirmação e só altera a lista visível após a gravação ser aceita. Falhas preservam o produto e permitem tentar novamente; o histórico anterior permanece disponível. Durante o envio, repetição local fica bloqueada.

Criar categoria também aguarda a confirmação da gravação. Falha preserva o nome digitado, as opções existentes e o rascunho do produto; permite nova tentativa. Durante o envio, o campo e o botão de categoria ficam bloqueados.

Com o estoque vazio, o dashboard mostra indicadores zerados e informa que não há produtos cadastrados. Remover o último produto limpa os alertas e o gráfico anteriores, preservando o histórico. Cadastrar um novo produto recompõe o painel.

O filtro de categoria das Movimentações usa as categorias presentes no próprio histórico, incluindo produtos removidos. Mantém a seleção entre consultas e atualizações enquanto ela existir; se a categoria desaparecer do histórico, volta a Todas as categorias sem limpar os demais filtros. Consultar não grava dados.

Os seletores de categoria e de produto preservam nomes com sinais, aspas e entidades como texto literal. Seleção válida permanece ao atualizar listas; opção removida volta ao placeholder. A movimentação utiliza o nome original, sem renomear produtos ou alterar dados durante consultas.

Em Movimentações, o resumo informa total, entradas e saídas da consulta atual, combinando os filtros. Tipos legados desconhecidos aparecem separadamente; quantidades de produtos diferentes não são somadas. Período inválido apresenta erro até ser corrigido ou limpo. Consultar não altera dados.

Tipos de movimentação legados desconhecidos aparecem como **Outro tipo: valor original**, e ausentes como **Tipo nao informado**, tanto no histórico quanto nos recentes do dashboard. Usam apresentação neutra, sem sinal de saída acrescentado. Isso não altera nem recategoriza registros; Entrada e Saida mantêm os indicadores anteriores.

Em Movimentações, **Outros tipos (legados ou nao informados)** permite revisar registros diferentes de entrada/saída, combinando busca, categoria e período. Inclui ausência de tipo sem inferir direção; não altera registros. Limpar filtros restaura a consulta completa.


Quantidades inválidas em movimentações legadas aparecem como **Quantidade invalida** no histórico e nos recentes do dashboard, permitindo continuar consultando os registros. Texto numérico, ausência, tipos incompatíveis, números não finitos ou negativos não são convertidos nem tratados como zero. Saldos e histórico permanecem intactos; os números válidos mantêm a formatação anterior. Isso não repara registros ou valida todo o estoque legado.


A busca do histórico aceita nome do produto ou motivo da movimentação, ignorando caixa e acentos. Combina categoria, tipo e período e não altera dados ou saldos.


Em **Produtos**, o filtro de estoque mínimo permite localizar itens com **Mínimo zero** ou **Mínimo maior que zero**, combinando busca, categoria, situação e ordenação. Limpar filtros restaura Todos os mínimos. Consultar não altera saldos, limites ou histórico; uma edição confirmada do mínimo atualiza a consulta.
