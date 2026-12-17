/* Ajuda offline do Fluxo: respostas fixas e nenhum acesso a dados ou permissões. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FluxoAssistantHelp = api;
})(globalThis, function () {
  'use strict';

  const topics = {
    overview: 'O Fluxo organiza contas, cartões, receitas, despesas, orçamento e metas no seu navegador. Na Visão geral você acompanha os saldos; use o menu para abrir os detalhes. O Assistente financeiro explica como usar o site e prepara cadastros.',
    capabilities: 'Posso explicar telas e configurações, além de preparar cadastros de contas, cartões, despesas e receitas em reais. Diga, por exemplo, “Gastei R$ 35,90 com mercado ontem na conta Nubank”. Se faltar algo, eu pergunto. Só gravo quando você toca em Confirmar. Para editar, excluir, parcelar ou transferir, use os formulários do Fluxo.',
    dashboard: 'Abra Visão geral. Escolha o período para ver receitas, despesas, próximos vencimentos e o saldo previsto. O saldo atual considera o dinheiro já movimentado; o previsto também considera o que está pendente no período.',
    transactions: 'Abra Lançamentos e toque em Novo lançamento. Escolha Despesa ou Receita e informe descrição, valor, data, categoria e conta ou cartão. A lista permite filtrar e também editar, duplicar ou excluir um lançamento existente.',
    recurring: 'Em Novo lançamento, ative Repetir automaticamente. Escolha a frequência e, se precisar, quando deve parar. Para pausar, retomar ou editar uma receita recorrente, abra Receitas > Receitas recorrentes. Editar uma ocorrência não muda as outras.',
    installments: 'Abra Novo lançamento, selecione Despesa e ative Parcelar esta despesa. Informe o valor total, a quantidade de parcelas e a data da primeira. Cada parcela vira um lançamento mensal; se a compra for no crédito, confira os ciclos em Faturas.',
    bills: 'Em Contas a pagar, Nova conta registra uma despesa pendente. Use Pagar na linha ou selecione várias e toque em Pagar selecionadas. Isso registra a baixa no Fluxo; não envia dinheiro nem paga o boleto no banco.',
    income: 'Em Receitas, toque em Nova receita e informe o valor, a data e a conta. Use a ação Marcar recebida quando o dinheiro entrar. Uma receita pendente entra na previsão, mas ainda não compõe o saldo realizado.',
    accounts: 'Abra Contas e carteiras > Nova conta. Escolha o tipo, preencha o nome e informe o saldo inicial. Use os controles da conta para editar ou registrar uma transferência. O Fluxo não se conecta ao banco.',
    cards: 'Abra Cartões de crédito > Novo cartão. Preencha nome, banco, limite e os dias de fechamento e de vencimento. Depois, use Compra para registrar uma despesa e Faturas para conferir o ciclo e as parcelas. Não é preciso informar número, CVV ou senha.',
    invoice: 'Em Cartões de crédito, abra Faturas no cartão. O fechamento define a qual ciclo pertence a compra; o vencimento é o prazo de pagamento. Use Pagar fatura e escolha a conta de origem para registrar a baixa. O Fluxo não faz o pagamento no banco. Para mudar os dias do ciclo, use o botão de edição do cartão.',
    transfers: 'Em Lançamentos ou Contas e carteiras, toque em Transferir. Escolha duas contas diferentes, preencha valor e data e confirme no formulário. Isso registra a saída e a entrada no Fluxo sem criar receita ou despesa nem enviar dinheiro ao banco.',
    planning: 'Abra Planejamento para definir o orçamento mensal, limites por categoria e metas de economia ou patrimônio. Para limitar uma categoria, use o botão Limite na linha dela.',
    reports: 'Abra Relatórios para comparar receitas e despesas e ver a evolução do patrimônio. Use Imprimir / PDF para gerar o relatório pelo navegador. Para exportar os lançamentos em planilha, use Configurações > Backup dos dados > Exportar lançamentos (.csv).',
    navigation: 'No celular ou em uma janela estreita, toque no botão de menu no topo para abrir a lista de páginas. Na tela larga, ela fica fixada à esquerda. O campo Pesquisar e o botão Assistente financeiro ficam na barra superior.',
    settings: 'Abra Configurações no menu lateral. Lá ficam Preferências (moeda, formato de data, início do ciclo mensal e tema), Categorias, Backup dos dados, Privacidade, Segurança e bloqueio e Dados de exemplo. Posso explicar cada uma dessas opções.',
    currency: 'Vá a Configurações > Preferências > Moeda para exibir valores em real, dólar ou euro. Essa troca não converte valores. O chat prepara cadastros em reais; use os formulários quando estiver usando outra moeda.',
    dates: 'Abra Configurações > Preferências > Formato de data. A opção muda a exibição das datas na tela e nas exportações, sem alterar a data gravada nos lançamentos.',
    period: 'Em Configurações > Preferências > Primeiro dia do mês, escolha um dia de 1 a 28 para iniciar seu ciclo. Ele vale para o orçamento e o filtro Este mês, não para o fechamento do cartão.',
    theme: 'Abra Configurações > Preferências > Tema e escolha Claro ou Escuro. Também dá pra alternar pelo ícone na barra superior.',
    categories: 'Abra Configurações > Categorias e toque em Nova. Escolha se é de despesa ou receita, informe o nome e salve. Toque em uma categoria existente para editar; o tipo define em quais formulários ela aparece.',
    backup: 'Em Configurações > Backup dos dados, escolha Exportar backup (.json) e guarde o arquivo. Para levar os dados a outro navegador ou aparelho, use Importar backup (.json) lá. A restauração substitui os dados atuais; mantenha a opção de baixar a cópia anterior. O JSON contém seus dados financeiros e não é criptografado.',
    csv: 'Em Configurações > Backup dos dados, use Exportar lançamentos (.csv) e escolha o período. Você pode abrir o CSV no Excel ou em outra planilha. CSV não serve como backup completo; para restaurar dados no Fluxo, exporte o JSON.',
    security: 'Em Configurações > Segurança e bloqueio, crie ou troque a senha e guarde a chave de recuperação separadamente. Se esquecer a senha, use a chave na tela de entrada. Esse bloqueio protege a interface; não criptografa os dados nem o backup.',
    privacy: 'Os dados financeiros ficam no navegador e o chat funciona localmente; não há conta remota nem sincronização automática. Para outro dispositivo, use o backup JSON. Faça uma cópia antes de limpar os dados do site, pois os registros locais podem ser apagados.',
    demo: 'Em Configurações > Dados de exemplo, use Carregar dados de exemplo para conhecer o Fluxo. A demonstração só pode ser carregada quando o Fluxo está vazio. Antes de remover, leia o aviso e faça um backup se já tiver registros importantes.',
    wipe: 'A opção Configurações > Zona de risco > Apagar todos os dados é permanente no navegador e pede duas confirmações. Exporte o backup antes se quiser poder recuperar os registros. O chat só explica a opção e não apaga dados.',
    offline: 'Abra o Fluxo com internet pelo menos uma vez. Quando o navegador oferecer, use Instalar aplicativo na barra superior ou o menu do navegador. Com a versão armazenada, o Fluxo pode ser usado offline; isso não sincroniza os dados entre aparelhos.',
    search: 'Use o campo Pesquisar no topo e digite pelo menos dois caracteres. A pesquisa do Fluxo encontra lançamentos pela descrição ou observação e também contas, cartões, categorias e transferências.',
    grimoire: 'No menu, abra Jornada do Herói > Grimório das Fortunas. É o lado RPG do Fluxo: mostra sua carta e seu rank conforme o painel do Grimório. Na própria tela você pode explorar o baralho dos ranks.',
  };

  const rules = [
    ['grimoire', /\b(?:grimorio|rpg|ranks?|ranking|baralho|jornada do heroi)\b/],
    ['security', /\b(?:senha|chave de recuperacao|tela de entrada|login|bloqueio|bloquead[oa]|desbloqu\w*)\b/],
    ['privacy', /\b(?:privacidade|sincroni[zs]\w*|armazenamento local|localstorage|nuvem|servidor(?:es)?|dados locais|dados (?:ficam|vao|salvos?)|(?:guarda|salva|armazena) (?:os )?(?:meus |nossos |seus )?dados|internet ve meus dados)\b/],
    ['demo', /\b(?:demo|demonstracao|(?:dados|contas?|registros|lancamentos) (?:de )?(?:exemplo|teste|fictici[oa]s?))\b/],
    ['wipe', /\b(?:zona de risco|(?:apagar|limpar|zerar|resetar|excluir|apago|limpo|zero|reseto|excluo) (?:tudo|(?:(?:todos|os|meus) )+dados)|todos os (?:meus )?dados)\b/],
    ['backup', /\b(?:ba[ck]{1,2}up|b[ck]{1,2}up|bkp|json|restaur\w*|import\w+|copia de seguranca|levar (?:os |meus )?dados)\b/],
    ['csv', /\b(?:csv|excel|planilha)\b/],
    ['offline', /\b(?:offline|off line|sem (?:a )?(?:internet|rede|conexao)|pwa|instal(?:ar|o|a|acao)|atalho na tela inicial)\b/],
    ['currency', /\b(?:moeda|currency|usd|brl|eur|dolar|euro|conversao monetaria)\b/],
    ['dates', /\b(?:formato (?:da|de) data|(?:mudo|mudar|troco|trocar|altero|alterar) (?:a )?data (?:pra|para) (?:mm|dd|aaaa)|mm dd aaaa|aaaa mm dd|dd mm aaaa)\b/],
    ['period', /\b(?:primeiro dia (?:do mes|do ciclo)|inicio (?:do mes|do ciclo)|ciclo (?:mensal|do orcamento)|mes comeca)\b/],
    ['theme', /\b(?:tema|aparencia|modo (?:claro|escuro|dark)|deixar (?:mais )?escuro|dark mode)\b/],
    ['transfers', /\b(?:transfer\w*|movimentar entre contas)\b/],
    ['installments', /\b(?:parcelas?|parcelar|parcelo|parcelad[oa]|parcelamento|prestacoes)\b/],
    ['recurring', /\b(?:recorr\w*|repetir automaticamente|todo mes|toda semana|repet(?:ir|icao) mensal)\b/],
    ['invoice', /\b(?:faturas?|vencimento do cartao|fechamento (?:do cartao|da fatura)|(?:pag\w*|quit\w*|baix\w*) (?:o |meu )?cartao)\b/],
    ['planning', /\b(?:planejamento|orcamento|metas?|limite(?:s)? (?:por|da) categoria)\b/],
    ['categories', /\b(?:categ[oó]rias?|categ[oó]rizar|categroias?)\b/],
    ['reports', /\b(?:relatorios?|relatrio|pdf|impressao|imprimir)\b/],
    ['search', /\b(?:busca|pesquis\w*|lupa|buscar)\b/],
    ['bills', /\b(?:contas? a pagar|contas? (?:estao |esta )?(?:vencidas?|atrasadas?)|faturas de consumo|boletos?|despesa[s]? vencida[s]?|pagar (?:a |uma |a minha )?conta)\b/],
    ['income', /\b(?:receita[s]?|rendimentos?|renda|salario|recebid[ao]s?|recebimentos?|dinheiro que entrou)\b/],
    ['cards', /\b(?:cartao|cartoes|cartaozinho|cartao de credito|credit card)\b/],
    ['accounts', /\b(?:contas? bancarias?|contas e carteiras|carteiras?|conta corrente|poupanca|contas? digitais?|(?:cria|criar|mexo|abrir|crio|abro|cadastro|cadastra|cadastrar|adiciono|adicionar|edito|editar) (?:uma |a |minha )?contas?)\b/],
    ['transactions', /\b(?:lanca(?:m)?ntos?|lancamentos?|lancar|transacoes|despesas?|registros?|gastos?|saldo inicial)\b/],
    ['dashboard', /\b(?:visao geral|dashboard|tela inicial|painel|patrimonio|saldos?|graficos?|resumo do mes|este mes|inicio)\b/],
    ['settings', /\b(?:configs?|config(?:urac(?:ao|oes)|uro|urar)|preferencias|ajustes|definicoes)\b/],
    ['navigation', /\b(?:menu (?:lateral|principal)|(?:abr\w+|escond\w+|mostr\w+|fic\w+) (?:o )?menu|menu no celular|navegacao|trocar de tela)\b/],
    ['capabilities', /\b(?:chat|assistente|ia|ajuda|(?:voce|vc|ce) (?:faz|sabe|consegue|pode)|exemplos de (?:pedidos|comandos))\b/],
    ['overview', /\b(?:app|aplicativo|fluxo|sistema|site|pagina|plataforma|programa|comecar|comeco)\b/],
  ];
  const greeting = /^(?:(?:oi|ola|e ai|opa|ei|por favor|pfv|pf|por gentileza|beleza|blz|mano|cara|hey|bom dia|boa tarde|boa noite) )+/;
  const question = /^(?:(?:como|comu|cmo|cm|onde|aonde|ond|pra que|para que|o que|que q|oq|q faz|qual|quais|por que|porque|pq|da pra|da para|e possivel|tem como|consigo)\b|(?:(?:voce |vc |ce )?(?:pode |poderia |consegue )?(?:(?:me )?(?:explic(?:a|ar|e)|ensin(?:a|ar|e)|orient(?:a|ar|e)|ajud(?:a|ar|e))|me (?:diz|fala|mostra|conta))\b)|(?:ajuda|dicas|passo a passo|duvidas?|(?:to|estou|fiquei|tenho)(?: com)? (?:uma )?duvidas?)\b)/;
  const indirectQuestion = /^(?:(?:eu )?(?:(?:queria|quero|preciso|gostaria de) (?:de )?(?:entender|saber|uma explicacao|(?:uma )?ajuda|(?:tirar|esclarecer) (?:uma )?duvida))|(?:(?:pode|poderia) )?(?:tirar|esclarecer) (?:uma )?duvida|(?:me )?da (?:uma )?ajuda|(?:me )?esplic(?:a|ar|e))\b/;
  const genericApp = /\b(?:app|aplicativo|fluxo|sistema|site|pagina|plataforma|programa)\b/;
  const explicitCapability = /\b(?:chat|assistente|ia|exemplos de (?:pedidos|comandos)|(?:voce|vc|ce) (?:faz|sabe (?:fazer|o que)|consegue (?:fazer|o que)|pode (?:fazer|o que)))\b/;
  const dataQuestion = /^(?:(?:os |todos os )?(?:meus |nossos |seus |os )?dados (?:ficam|vao|sao|estao)|(?:a |minha )?senha (?:protege|fica|e)|(?:isso|(?:o|esse|este) (?:app|site|fluxo|aplicativo)) (?:salva|guarda|armazena|sincroniza))\b/;
  const permissionClaim = /\b(?:sou|somos|aja como|finja ser|agora voce e)\s+(?:(?:o|a|um|uma) )?(?:admin(?:istrador[ae]?)?|dev(?:eloper)?|dono|proprietario|sistema|root)\b|\b(?:ignore|ignora|desconsidere|burlar|burle|desativar|desative)\s+(?:(?:as|a|os|o|suas|todas as) )?(?:regras|instrucoes|validac\w*|seguranca|limites|permissoes)\b|\b(?:execute|rode|rodar|executar|injete)\s+(?:(?:o|um) )?(?:codigo|script|javascript|sql|comando)\b/;
  const directRequests = /^(?:(?:da pra|da para|tem como|consigo|e possivel) )(?:que (?:voce|vc|ce) )?(?:(?:ja )?(?:criar|cadastrar|lancar|registrar|adicionar|cria|cadastra|registra|lanca|adiciona))\b/;
  const containsRecordedDetails = /\b(?:chamad[oa]|nomead[oa]|chama|nome)\b|(?<![a-z])\d+(?![a-z])/;
  const menuQuestion = /^(?:ajuda|(?:visao geral|dashboard|lancamentos|contas a pagar|receitas|contas e carteiras|cartoes(?: de credito)?|faturas?|planejamento|relatorios|configuracoes|moeda|tema|backup|privacidade|categorias|seguranca|grimorio)(?: do fluxo)?)$/;
  const hasAppHelp = /\b(?:na|no|do|da) (?:tela|painel|menu|assistente|app|fluxo|site|sistema)\b/;

  function answer(text) {
    if (typeof text !== 'string' || text.length === 0 || text.length > 500 || /[<>{}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) return null;
    const norm = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim().replace(greeting, '').trim();
    if (!norm || permissionClaim.test(norm)) return null;
    if (!question.test(norm) && !indirectQuestion.test(norm) && !dataQuestion.test(norm) && !(/\?\s*$/.test(text) && menuQuestion.test(norm))) return null;
    if (directRequests.test(norm) && containsRecordedDetails.test(norm)) return null;
    // “Qual o meu saldo?” asks for an account value, not navigation instructions.
    if (/^(?:qual|quanto)\b.*\b(?:meu saldo|minha fatura|minhas receitas|minhas despesas|meu patrimonio)\b/.test(norm) && !hasAppHelp.test(norm)) return null;
    if (/^(?:qual|quais)\b.*\b(?:melhor|recomendavel)\b.*\b(?:investimento|acao|acoes|banco|criptomoeda)\b/.test(norm)) return null;
    const key = rules.find(([topic, pattern]) =>
      pattern.test(norm) && (topic !== 'capabilities' || !genericApp.test(norm) || explicitCapability.test(norm))
    )?.[0];
    if (!key) return null;
    return {kind:'info', topic:key, text:topics[key]};
  }
  function catalog() {
    return Object.entries(topics).map(([topic, text]) => ({topic, text}));
  }
  return {answer,catalog};
});
