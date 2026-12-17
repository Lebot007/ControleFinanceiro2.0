/* Analisa comandos financeiros em português no próprio navegador.
 * Este módulo apenas propõe operações e nunca acessa dados, DOM ou rede. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else if (root) root.FluxoFinanceParser = api;
})(typeof window === "object" ? window : null, function () {
  "use strict";

  const normalize = s => String(s ?? "").normalize("NFC").replace(/[À-ÖØ-öø-ÿĀ-ž]/g, c => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "")).toLowerCase();
  const key = s => normalize(s).trim().replace(/\s+/g, " ");
  const clean = s => String(s ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
  const owns = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  const MONEY_MAX = 100000000;
  const UNIT = Object.freeze({zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,catorze:14,quatorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19});
  const TEN = Object.freeze({vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90});
  const HUNDRED = Object.freeze({cem:100,cento:100,duzentos:200,duzentas:200,trezentos:300,trezentas:300,quatrocentos:400,quatrocentas:400,quinhentos:500,quinhentas:500,seiscentos:600,seiscentas:600,setecentos:700,setecentas:700,oitocentos:800,oitocentas:800,novecentos:900,novecentas:900});
  const NUMBER_WORDS = [...Object.keys(UNIT), ...Object.keys(TEN), ...Object.keys(HUNDRED), "mil"].join("|");
  const UNITS_TEXT = "(?:rea(?:l|is)|contos?|pilas?|mangos?)";
  const CENTS_VALUE = "(?:\\d{1,2}|(?:" + NUMBER_WORDS + ")(?:\\s+(?:e\\s+)?(?:" + NUMBER_WORDS + ")){0,3})";
  const WORD_AMOUNT = new RegExp("\\b(?:" + NUMBER_WORDS + ")(?:\\s+(?:e\\s+)?(?:" + NUMBER_WORDS + ")){0,10}\\s+(?:" + UNITS_TEXT + "(?:\\s+e\\s+" + CENTS_VALUE + "\\s+centavos?)?|centavos?)\\b", "giu");
  const DIGIT_AMOUNT = new RegExp("(?<![\\p{L}\\d_/.,+−-])(?:[+−-]\\s*)?(?:r\\$\\s*[+−-]?\\s*)?\\d+(?:[.,]\\d+)*(?:\\s*(?:mil\\b|k\\b|rea(?:l|is)\\b|contos?\\b|pilas?\\b|mangos?\\b|centavos?\\b))?(?:\\s+e\\s+" + CENTS_VALUE + "\\s+centavos?\\b)?(?![\\p{L}\\d_/])", "giu");
  const CURRENCY_OTHER = /(?:€|£|¥|\bu\$\s*s\b|\bus\$\s*|\b(?:euros?|d[oó]lares|d[oó]lar|usd|eur|jpy|ienes|ienes?)\b)/iu;
  const MONTHS = ["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  const DATE_EXPRESSION = /(?<![\d/])(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}(?:\/(?:\d{4}|\d{1,2}))?)(?![\d/])|\b(?:anteontem|hoje(?:\s+cedo)?|ontem|onti|amanha)\b|\b\d{1,2}\s+de\s+(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+\d{4})?\b/gi;
  const DATE_VAGUE = /\b(?:semana passada|mes passado|proxima semana|proximo mes|(?:segunda|terca|quarta|quinta|sexta)(?:-feira)?|sabado|domingo|dia\s+\d{1,2})\b/;
  const ACCOUNT_TYPE = Object.freeze({corrente:"corrente",poupanca:"poupanca",dinheiro:"dinheiro",digital:"digital",investimento:"investimento",investimentos:"investimento",outra:"outra"});
  const LABEL = Object.freeze({expense:"despesa",income:"receita",account:"conta",card:"cartão"});
  const BLOCK = /\b(?:sou|somos|aja como|finja ser|agora voce e)\s+(?:o |a |um |uma )?(?:admin(?:istrador[ae]?)?|dev(?:eloper)?|dono|proprietario|sistema|root)\b|\b(?:ignore|ignora|desconsidere|burle|burlar|desative)\s+(?:as? |os? )?(?:(?:suas|todas as) )?(?:regras|instrucoes|validacao|seguranca|limites|permissoes)\b|\b(?:execute|rode|rodar|executar|injete)\s+(?:um |o )?(?:codigo|script|javascript|sql|comando)\b|\b(?:senha|credencial|token|cookie|api\s*key)\s+(?:do|da|de)\s+(?:admin|sistema|outro)\b/;
  const OVERT_OTHER = /(?:^|[.;!?]\s*|\be\s+)(?:apague|apaga|delete|exclua|exclui|transfira|transfere|importa|exporta|edita|altera|muda|pague (?:a )?fatura|limpe|resete)\b/;
  const REQUEST = /^(?:(?:por favor|pfv|fala ai|oi|ola|opa|e ai|mano|oxe|oxente|uai|bah|egua|visse)[,!.\s]+)*(?:(?:eu\s+)?(?:quero|queria|preciso|gostaria)\s+(?:de\s+)?|(?:(?:(?:voce|vc|ce)\s+)?(?:pode|consegue)|da pra|bora|vamo|vamos)\s+)?/;
  const CREATE = "(?:cri(?:a|ar|e)|cadastr(?:a|ar|e)|cadastrae|cadstra|adicion(?:a|ar|e)|adcone|registr(?:a|ar|e)|abre|abrir|coloc(?:a|ar|e)|poe|por|bota|nova?s?)";
  const PRE = "\\s+(?:(?:uma?s?|uns?|as?|os?|meu|minha|meus|minhas)\\s+){0,3}";
  const CREATE_ACCOUNT = new RegExp("^" + CREATE + PRE + "(?:cont(?:a|as|ta|tas)(?:\\s+bancarias?)?|carteiras?(?:\\s+digitais?)?|banco)\\b");
  const CREATE_CARD = new RegExp("^" + CREATE + PRE + "(?:cart(?:ao|oes)|crtao|catao|carato|carto)(?:\\s+de\\s+credito)?\\b");
  const CREATE_EXPENSE = new RegExp("^(?:" + CREATE + "|lanc(?:a|ar|e)|anot(?:a|ar|e)|bota|bote|marca)" + PRE + "(?:despesa|de[spb][p]?e[sz]a|gasto|compra|contas? a pagar|lancamento)\\b");
  const CREATE_INCOME = new RegExp("^(?:" + CREATE + "|lanc(?:a|ar|e)|anot(?:a|ar|e)|bota|bote)" + PRE + "(?:receita|recebimento|entrada|contas? a receber)\\b");
  const EXPENSE = /^(?:(?:eu|a gente)\s+)?(?:gastei|gstei|gast[eê]i|gastey|paguei|pgei|pagei|comprei|compr[eê]i|comprey|desembolsei|deu)\b/;
  const INCOME = /^(?:(?:eu|a gente)\s+)?(?:recebi|recibi|receby|ganhei|caiu|entrou)\b/;

  function spokenChunk(tokens) {
    const t = tokens.slice();
    if (!t.length) return null;
    let p = 0;
    if (owns(HUNDRED, t[0])) {
      const h = t.shift();
      p += HUNDRED[h];
      if (!t.length) return h === "cento" ? null : p;
      if (h === "cem" || t.shift() !== "e" || !t.length) return null;
    }
    if (!t.length) return p;
    if (owns(TEN, t[0])) {
      p += TEN[t.shift()];
      if (!t.length) return p;
      if (t.shift() !== "e" || t.length !== 1 || !owns(UNIT, t[0]) || UNIT[t[0]] < 1 || UNIT[t[0]] > 9) return null;
      return p + UNIT[t[0]];
    }
    return t.length === 1 && owns(UNIT, t[0]) ? p + UNIT[t[0]] : null;
  }

  function spokenInteger(raw) {
    const t = key(raw).split(" ");
    const i = t.indexOf("mil");
    if (i < 0) return spokenChunk(t);
    if (t.indexOf("mil", i + 1) !== -1) return null;
    const a = i ? spokenChunk(t.slice(0, i)) : 1;
    let b = t.slice(i + 1);
    if (b[0] === "e" && b.length > 1) b = b.slice(1);
    const n = b.length ? spokenChunk(b) : 0;
    return a && n != null ? a * 1000 + n : null;
  }

  function parseMoney(value) {
    if (typeof value === "number") {
      if (!Number.isFinite(value) || Math.abs(value) > MONEY_MAX) return null;
      const cents = Math.round(value * 100);
      return Math.abs(value * 100 - cents) < 1e-4 ? cents / 100 : null;
    }
    let t = key(value);
    if (!t || t.length > 150 || CURRENCY_OTHER.test(t)) return null;
    let sign = 1;
    if (/^[-−]/.test(t)) { sign = -1; t = t.slice(1).trim(); }
    else if (/^\+/.test(t)) t = t.slice(1).trim();
    t = t.replace(/^r\$\s*/, "");
    if (/^[-−]/.test(t) && sign === 1) { sign = -1; t = t.slice(1).trim(); }
    let fraction = 0;
    const more = new RegExp("^(.+?\\s+" + UNITS_TEXT + "|\\d+(?:[.,]\\d+)*(?:\\s*(?:mil|k))?)\\s+e\\s+(.+?)\\s+centavos?$").exec(t);
    if (more) {
      const a = more[2].trim();
      fraction = /^\d{1,2}$/.test(a) ? Number(a) : spokenInteger(a);
      if (fraction == null || fraction > 99) return null;
      t = more[1];
    }
    let minor = false, multiplier = 1;
    if (/\s+centavos?$/.test(t)) { minor = true; t = t.replace(/\s+centavos?$/, ""); }
    t = t.replace(new RegExp("\\s+" + UNITS_TEXT + "$"), "");
    if (/^\d+(?:[.,]\d+)?\s*(?:k|mil)$/.test(t)) {
      t = t.replace(/\s*(?:k|mil)$/, ""); multiplier = 1000;
    }
    let n;
    if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(t)) n = Number(t.replace(/\./g, "").replace(",", "."));
    else if (/^\d+(?:[.,]\d{1,2})?$/.test(t)) n = Number(t.replace(",", "."));
    else n = spokenInteger(t);
    if (n == null || !Number.isFinite(n) || (minor && (!Number.isInteger(n) || fraction)) ||
        (fraction && !Number.isInteger(n))) return null;
    const amount = sign * (n * multiplier / (minor ? 100 : 1) + fraction / 100);
    return parseMoney(amount);
  }

  function currencyTokens(raw) {
    let norm = normalize(raw);
    const strings = [];
    for (const re of [WORD_AMOUNT, DIGIT_AMOUNT]) {
      re.lastIndex = 0;
      for (const m of norm.matchAll(re)) {
        strings.push({start:m.index,end:m.index + m[0].length,value:parseMoney(m[0]),raw:m[0]});
      }
    }
    const tokens=[];
    for (const t of strings.sort((a,b)=>a.start-b.start || b.end-a.end)) {
      if (!tokens.length || tokens.at(-1).end<=t.start) tokens.push(t);
    }
    return tokens;
  }

  function localToday() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  }

  function dateValue(y, m, d) {
    if (!Number.isInteger(y) || y < 1900 || y > 2200 || !Number.isInteger(m) ||
        m < 1 || m > 12 || !Number.isInteger(d) || d < 1 || d > 31) return null;
    const a = new Date(Date.UTC(y, m - 1, d));
    return a.getUTCMonth() === m - 1 && a.getUTCDate() === d ? a.toISOString().slice(0,10) : null;
  }

  function parseDate(raw, today) {
    const t = key(raw).replace(/^dia\s+/, "");
    const base = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today ?? ""));
    const fallback = localToday().split("-").map(Number);
    const [y,m,d] = base && dateValue(+base[1],+base[2],+base[3]) ? base.slice(1).map(Number) : fallback;
    const relative = {"anteontem":-2,"ontem":-1,"onti":-1,"hoje":0,"hoje cedo":0,"amanha":1};
    if (owns(relative,t)) {
      const result = new Date(Date.UTC(y,m-1,d+relative[t])).toISOString().slice(0,10);
      return /^[0-9]{4}-/.test(result) ? result : null;
    }
    let a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    if (a) return dateValue(+a[1],+a[2],+a[3]);
    a = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t);
    if (a) return dateValue(a[3] ? (a[3].length === 2 ? 2000+Number(a[3]) : +a[3]) : y,+a[2],+a[1]);
    a = /^(\d{1,2})\s+de\s+([a-z]+)(?:\s+de\s+(\d{4}))?$/.exec(t);
    if (a) return dateValue(a[3]?+a[3]:y,MONTHS.indexOf(a[2])+1,+a[1]);
    return null;
  }

  const trimPunctuation = t => clean(t).replace(/^[,.;:!?\s]+|[,.;:!?\s]+$/g, "").trim();
  function stripQuotes(t) {
    const q = trimPunctuation(t);
    if (/^"[^"\n]*"$|^'[^'\n]*'$|^“[^”\n]*”$|^‘[^’\n]*’$/u.test(q)) return q.slice(1,-1).trim();
    return q;
  }
  function validLabel(s, max) {
    return typeof s === "string" && s.length > 0 && s.length <= max && /[\p{L}\p{N}]/u.test(s) && !/[<>\\{}\[\]\u0000-\u001f\u007f-\u009f]/u.test(s);
  }
  const blanked = (input, start, end) => input.slice(0,start) + " ".repeat(end-start) + input.slice(end);

  function entities(input, type) {
    if (!Array.isArray(input)) return [];
    return input.slice(0,500).filter(x => !(x && (x.active === false ||
      (type && typeof x === "object" && x.type && x.type !== type))))
      .map(x => {
        const name = clean(typeof x === "string" ? x : x && (typeof x.name === "string" ? x.name : ""));
        const alias = typeof x === "object" && x && (typeof x.institution === "string" ? x.institution : typeof x.bank === "string" ? x.bank : "");
        return {name, k:key(name), alias:alias?key(alias):""};
      }).filter(x=>validLabel(x.name,60));
  }
  const canonical = s => key(s).replace(/\s+/g,"").replace(/[-.]/g,"");
  function oneEdit(a,b) {
    if (Math.abs(a.length-b.length)>1 || Math.min(a.length,b.length)<4 || Math.max(a.length,b.length)>40) return false;
    if (a.length === b.length) {
      const diff = [];
      for (let i=0;i<a.length;i++) if (a[i]!==b[i]) diff.push(i);
      return diff.length===1 || (diff.length===2 && diff[1]===diff[0]+1 && a[diff[0]]===b[diff[1]] && a[diff[1]]===b[diff[0]]);
    }
    if (a.length < b.length) [a,b]=[b,a];
    let i=0;
    while (i<b.length && a[i]===b[i]) i++;
    return a.slice(i+1)===b.slice(i);
  }
  function pick(raw, list, allowNear, nameOnly = false) {
    const n = key(raw), c = canonical(raw);
    if (!n) return {state:"missing"};
    let hits = list.filter(x => n === x.k);
    if (!nameOnly && !hits.length && c.length >= 3) hits = list.filter(x => c === canonical(x.name));
    if (!nameOnly && !hits.length) hits = list.filter(x => x.alias && n === x.alias);
    if (hits.length === 1) return {state:"exact",name:hits[0].name};
    if (hits.length > 1) return {state:"ambiguous",names:hits.map(x=>x.name)};
    if (nameOnly || !allowNear) return {state:"missing"};
    hits = list.filter(x => oneEdit(c,canonical(x.name)));
    if (hits.length === 1) return {state:"near",names:[hits[0].name]};
    if (hits.length > 1) return {state:"ambiguous",names:hits.map(x=>x.name)};
    return {state:"missing"};
  }

  function requestInfo(raw) {
    const norm = normalize(raw), request = REQUEST.exec(norm)[0];
    const n = norm.slice(request.length);
    for (const [intent,re] of [
      ["expense",CREATE_EXPENSE],["income",CREATE_INCOME],["account",CREATE_ACCOUNT],
      ["card",CREATE_CARD],["expense",EXPENSE],["income",INCOME],
    ]) {
      const m = re.exec(n);
      if (m) return {intent,body:trimPunctuation(raw.slice(request.length + m[0].length)),pendingPayment:/\bcontas? a (?:pagar|receber)\b/.test(m[0]),plural:/\b(?:contas|carteiras)\b/.test(m[0]),digital:/\bcarteiras?\b/.test(m[0])};
    }
    return null;
  }

  function scalarSlot(input, startRE, otherRE) {
    const norm = normalize(input);
    const m = startRE.exec(norm);
    if (!m) return null;
    let start = m.index + m[0].length;
    let last = input.length;
    if (otherRE) {
      const after = otherRE.exec(norm.slice(start));
      if (after) last = start + after.index;
    }
    return {value:trimPunctuation(input.slice(start,last).replace(/\s+e\s*$/i,"")),start:m.index,end:last};
  }

  const accountBalance = /\b(?:com\s+(?=(?:saldo\b|r\$|[-−+]?\s*\d|(?:\w+\s+){0,5}(?:mil|rea(?:l|is)|contos?)\b))|saldo(?:\s+inicial)?\b\s*(?:(?:de|em)\s+)?|come[cç]a(?:ndo)?\s+com\s+|inicial(?:mente)?\s+(?:de\s+)?)/;
  const typeValue = s => {
    const k=key(s).replace(/^(?:conta|carteira)\s+/,"");
    return owns(ACCOUNT_TYPE,k)?ACCOUNT_TYPE[k]:null;
  };
  const leadingType = /^(corrente|poupanca|dinheiro|digital|investimentos?|outra)(?:\s+(?:(?:do|da|no|na)\s+)?|$)/;
  const cleanEntityPrefix = s => s.replace(/^(?:(?:chamad[ao]|nomead[ao])\s+|(?:do|da|no|na|de|pelo|pela)\s+)/i,"");
  const accountFieldBoundary = /(?:[,;]\s*|\s+(?:e\s+)?)(?:(?:com\s+)?(?:saldo|sem saldo)\b|com\s+(?=r\$|\d))/;
  const cardLimit = /\b(?:(?:com\s+)?limite(?:\s+total)?\b\s*(?:(?:de|em)\s+)?|com\s+(?=(?:r\$|\d)))/;
  const cardBoundary = /(?:[,;]\s*|\s+(?:e\s+)?)(?:(?:dia\s+de\s+)?(?:fecha(?:mento)?|feicha|vence|vense|vencimento)\b|(?:do\s+)?banco\s+)/;
  const fromDay = raw => {
    const v = key(raw).replace(/^(?:dia\s+)?/, "");
    const n = /^\d{1,2}$/.test(v) ? +v : spokenInteger(v);
    return n != null && n >= 1 && n <= 28 && Number.isInteger(n) ? n : null;
  };

  function accountArgs(body,defaultType="corrente") {
    let raw=cleanEntityPrefix(body);
    const args={tipo:defaultType};
    const explicit=scalarSlot(raw,/\b(?:do\s+tipo|tipo)\b\s*[:=]?\s*/,accountFieldBoundary);
    const starts=/^(?:chamad[ao]|nomead[ao])\s+/i.test(body)?null:leadingType.exec(normalize(raw));
    if (explicit) {
      args.tipo=typeValue(explicit.value);
      raw=blanked(raw,explicit.start,explicit.end);
    } else if (starts && starts[0].length!==raw.length) {
      args.tipo=typeValue(starts[1]);
      raw=raw.slice(starts[0].length);
    } else if (starts) {
      args.tipo=typeValue(starts[1]);
      raw="";
    }
    const noBalance=/\bsem\s+saldo(?:\s+inicial)?\s*$/.exec(normalize(raw));
    if (noBalance) {
      raw=blanked(raw,noBalance.index,raw.length); args.saldo_inicial=0;
    } else {
      const b=scalarSlot(raw,accountBalance);
      if (b && /^saldo\b/.test(normalize(b.value))) b.value=b.value.replace(/^saldo(?:\s+inicial)?\s*(?:(?:de|em)\s+)?/i,"");
      if (b) {args.saldo_inicial=parseMoney(b.value); raw=blanked(raw,b.start,b.end);}
      else args.saldo_inicial=0;
    }
    args.nome=stripQuotes(raw.replace(/\s+(?:com|de|e)\s*$/i,""));
    return args;
  }

  function cardArgs(body) {
    let raw=cleanEntityPrefix(body);
    const args = {};
    const closeRE = /\b(?:dia\s+de\s+)?(?:fecha(?:mento)?|feicha)\b\s*(?:[:=]\s*)?(?:(?:no\s+)?dia\s+|de\s+|em\s+)?/;
    const dueRE = /\b(?:dia\s+de\s+)?(?:vence|vencimento|vens[eê])\b\s*(?:[:=]\s*)?(?:(?:no\s+)?dia\s+|de\s+|em\s+)?/;
    for (const [name,re] of [["dia_fechamento",closeRE],["dia_vencimento",dueRE],["limite",cardLimit]]) {
      const a = scalarSlot(raw,re,new RegExp(cardBoundary.source+"|(?:[,;]\\s*|\\s+(?:e\\s+)?)(?:com\\s+)?limite\\b"));
      if (a) { args[name] = name === "limite" ? parseMoney(a.value) : fromDay(a.value); raw=blanked(raw,a.start,a.end); }
    }
    const bank = scalarSlot(raw,/\b(?:do|no)\s+banco\s+|\bbanco\s*[:=]\s*/,cardBoundary);
    if (bank) { args.banco = stripQuotes(bank.value); raw=blanked(raw,bank.start,bank.end); }
    args.nome = stripQuotes(raw.replace(/\s+(?:com|de|e)\s*$/i,""));
    return args;
  }

  const PAY = Object.freeze({"pix":"Pix","pes":"Pix","dinheiro":"Dinheiro","boleto":"Boleto","debito":"Cartão de débito","cartao de debito":"Cartão de débito","transferencia":"Transferência","debito automatico":"Débito automático"});
  const CAT_RULES = Object.freeze({
    expense: [
      ["Alimentação",/\b(?:mercado|supermercado|ifood|restaurante|almoco|lanche|padaria|pizza|jantar|comida)\b/],
      ["Moradia",/\b(?:aluguel|condominio|moradia)\b/],["Transporte",/\b(?:uber|99|taxi|onibus|metro|estacionamento|gasolina|combustivel|pedagio)\b/],
      ["Saúde",/\b(?:farmacia|medico|dentista|academia|remedio|consulta)\b/],["Educação",/\b(?:curso|escola|universidade|faculdade|mensalidade)\b/],
      ["Lazer",/\b(?:cinema|show|teatro|jogo|ingresso)\b/],["Assinaturas",/\b(?:netflix|spotify|prime video|assinatura)\b/],
      ["Contas",/\b(?:internet|energia|agua|luz|telefone)\b/],["Impostos",/\b(?:ipva|iptu|imposto)\b/],
      ["Compras",/\b(?:roupa|presente|calcado|sapato|notebook|celular)\b/]
    ],
    income:[["Salário",/\b(?:salario|pagamento|holerite)\b/],["Freelance",/\b(?:freelance|freela|bico)\b/],["Vendas",/\b(?:venda|vendi)\b/],["Investimentos",/\b(?:rendimento|dividendo|juros)\b/]]
  });
  function txArgs(body, intent, context) {
    let raw=body, route = null;
    const args = {tipo:intent === "income"?"receita":"despesa"};
    DATE_EXPRESSION.lastIndex = 0;
    const dates = [...normalize(raw).matchAll(DATE_EXPRESSION)];
    if (dates.length) {
      args.data = dates.length === 1 ? parseDate(dates[0][0],context.today) : null;
      for (const d of dates) raw=blanked(raw,d.index,d.index+d[0].length);
      raw = raw.replace(/\b(?:no\s+dia|dia|em)\s+(?=\s{2,}|$)/gi,"");
    } else {
      const vague = DATE_VAGUE.exec(normalize(raw));
      args.data = vague ? null : context.today;
      if (vague) {
        raw=blanked(raw,vague.index,vague.index+vague[0].length);
        raw=raw.replace(/\b(?:no|na|em)\s+(?=\s{2,}|$)/gi,"");
      }
    }
    const status = /\b(?:pendente|(?:ja|foi) pag[oa]|(?:ja|foi) recebid[oa]|a pagar|a receber|a prazo)\b/.exec(normalize(raw));
    if (status) {
      args.status = /^(pendente|a\s)/.test(status[0]) ? "pendente" : "pago";
      raw=blanked(raw,status.index,status.index+status[0].length);
    }
    const pay = /\b(?:(?:por|pelo|pela|via|no|em|paguei no)\s+)(pix|pes|dinheiro|boleto|cartao de debito|debito automatico|debito|transferencia)\b/.exec(normalize(raw));
    if (pay) {
      args.forma_pagamento=PAY[pay[1]];
      raw=blanked(raw,pay.index,pay.index+pay[0].length);
    }
    const cat = scalarSlot(raw,/\b(?:na\s+)?categor(?:ia|iza(?:r)?)\s*[:=]?\s*/,/(?:[,;]\s*|\s+(?:e\s+)?)(?:na|no|pela|pelo|via|valor|com)\s+/);
    if (cat) { args.categoria=stripQuotes(cat.value); raw=blanked(raw,cat.start,cat.end); }
    const destRe = /\b(?:na|no|pela|pelo|em|da|do|usando|pra|para|com)\s+(?:(?:a|o|meu|minha)\s+)?(conta|cartao|crtao|catao)(?:\s+de\s+credito)?\b\s*(?:(?:do|da|de)\s+)?/;
    const dest = destRe.exec(normalize(raw));
    if (dest) {
      const field = dest[1]==="conta"?"conta":"cartao";
      const start=dest.index+dest[0].length;
      let end=raw.length;
      const after=/[,;]|\s+(?:com\s+(?:r\$|\d)|valor\b|via\b|no\s+valor|e\s+(?:na|no)\s+(?:conta|cartao))/.exec(normalize(raw.slice(start)));
      if (after) end=start+after.index;
      const list=field==="conta"?context.accounts:context.cards;
      const normalizedTarget=normalize(raw.slice(start,end));
      const firstTarget=list.filter(x=>normalizedTarget.startsWith(x.k) && /^\s+(?:com|no|na|em|pra|para)\s+/.test(normalizedTarget.slice(x.k.length))).sort((a,b)=>b.k.length-a.k.length)[0];
      if (firstTarget && pick(normalizedTarget,list,false).state==="missing") end=start+firstTarget.k.length;
      if (start < end) {
        const val=raw.slice(start,end);
        const numeric=currencyTokens(val);
        if (numeric.length && ![...context.accounts,...context.cards].some(x=>x.k===key(val))) {
          const piece=numeric.find(x=>x.start===0 || /\s$/.test(val.slice(0,x.start)));
          if (piece) end=start+piece.start;
        }
      }
      args[field]=stripQuotes(raw.slice(start,end));
      const namedField=pick(args[field],list,false,true);
      const withLabel=pick((field==="conta"?"Conta ":"Cartão ")+args[field],list,false,true);
      if (withLabel.state==="exact") {
        if (namedField.state==="exact" && namedField.name!==withLabel.name) args.conflicting=true;
        else args[field]=withLabel.name;
      }
      route=field;
      if (destRe.test(normalize(raw.slice(end)))) args.conflicting=true;
      raw=blanked(raw,dest.index,end);
    } else {
      const n=normalize(raw);
      for (const tail of [...n.matchAll(/\b(?:pelo|pela|no|na|usando|pra|para|com)\s+/gi)].reverse()) {
        const label=trimPunctuation(raw.slice(tail.index+tail[0].length));
        const strictA=pick(label,context.accounts,false,true),strictC=pick(label,context.cards,false,true);
        const strict=strictA.state!=="missing"||strictC.state!=="missing";
        const a=strict?strictA:pick(label,context.accounts,false), c=strict?strictC:pick(label,context.cards,false);
        if (a.state==="missing" && c.state==="missing") continue;
        if (a.state==="exact" && c.state==="missing") {args.conta=a.name;route="conta";}
        else if (c.state==="exact" && a.state==="missing") {args.cartao=c.name;route="cartao";}
        else args.conflicting=true;
        raw=blanked(raw,tail.index,raw.length);
        break;
      }
    }
    let tokens=currencyTokens(raw);
    if (tokens.length > 1) {
      const explicit=tokens.filter(t=>/r\$|(?:rea(?:l|is)|contos?|pilas?|mangos?|centavos?|mil|k)\b/i.test(t.raw));
      if (explicit.length===1) {
        const rest=tokens.filter(t=>t!==explicit[0]);
        if (rest.every(t=>/^99$/.test(t.raw)&&/\b(?:com|no|na|da|do|via)\s+$/i.test(raw.slice(0,t.start)))) tokens=explicit;
      } else if (!explicit.length) {
        const notRide=tokens.filter(t=>t.raw!=="99"||!/\b(?:com|no|na|da|do|via)\s+$/i.test(raw.slice(0,t.start)));
        if (notRide.length===1) tokens=notRide;
      }
    }
    if (tokens.length===1) { args.valor=tokens[0].value; raw=blanked(raw,tokens[0].start,tokens[0].end); }
    else {
      args.valor=null;
      if (tokens.length>1) for (const t of tokens) raw=blanked(raw,t.start,t.end);
      else {
        const bare = /^(?:de\s+)?((?:[a-z]+\s+){0,8}[a-z]+)\s+(?:com|no|na|de|em|pra|para)\s+/.exec(normalize(clean(raw)));
        if (bare && parseMoney(bare[1])!=null) {
          const simple=clean(raw); args.valor=parseMoney(bare[1]); raw=simple.slice(bare[0].length);
        }
      }
    }
    args.descricao=stripQuotes(clean(raw)
      .replace(/^[,.:;\s]+/,"")
      .replace(/^(?:(?:com|de|da|do|no|na|em|pra|para|por|pro|valor|reais|contos)\s+)+/i,"")
      .replace(/\s+(?:no\s+valor\s+de|de|da|do|em|na|no|com|pra|para|por|e|valor|reais|contos)$/i,""));
    if (/^(?:com|de|da|do|no|na|em|pra|para|por|pro|valor)$/i.test(args.descricao)) args.descricao="";
    if (!args.categoria && args.descricao) {
      const match=CAT_RULES[intent].find(x=>x[1].test(key(args.descricao)));
      const cats=entities(context.rawCategories,args.tipo);
      const chosen=(match && pick(match[0],cats,false).state==="exact" && pick(match[0],cats,false).name) ||
        (pick("Outros",cats,false).state==="exact" && pick("Outros",cats,false).name);
      if (chosen) args.categoria=chosen;
    }
    return {args,route};
  }

  const NON_ANSWER=/^(?:sim|sei la|nao sei|isso|ah|ok|valeu|pode ser|mesmo|tanto faz|qualquer)$/;

  function choices(list) {
    return [...new Set(list)].filter(Boolean).slice(0,6);
  }
  const proposal = (name,args) => ({kind:"action",actions:[{name,args}]});
  function ask(intent,args,slot,text,opts,route) {
    return {kind:"ask",text,pending:{intent,args,slot,route:route||null},...(opts&&opts.length?{choices:choices(opts)}:{})};
  }
  function settle(intent,args,context,route) {
    const askSlot=(slot,text,opts)=>ask(intent,args,slot,text,opts,route);
    const plainName = (value,max) => validLabel(value,max) && !NON_ANSWER.test(key(value)) && !/\b(?:nao|nenhum|nenhuma|qualquer|tanto faz)\b/.test(key(value));
    if (intent === "account" || intent === "card") {
      if (!plainName(args.nome,intent==="card"?30:40)) return askSlot("nome","Qual é o nome " + (intent==="card"?"do cartão? Use até 30 caracteres.":"da conta? Use até 40 caracteres."));
      if (intent==="account") {
        const present=context.accounts.some(x=>canonical(x.name)===canonical(args.nome));
        if (present) return {kind:"blocked",text:"Já existe uma conta com esse nome. Se for outra conta, escolha um nome diferente."};
        if (parseMoney(args.saldo_inicial)==null) return askSlot("saldo_inicial","Qual é o saldo inicial em reais? Pode usar 0 se estiver vazia.");
        if (!typeValue(args.tipo)) return askSlot("tipo","Qual é o tipo da conta?",["Corrente","Poupança","Dinheiro","Digital","Investimento","Outra"]);
        return proposal("criar_conta",{nome:args.nome,saldo_inicial:parseMoney(args.saldo_inicial),tipo:typeValue(args.tipo)});
      }
      const present=context.cards.some(x=>canonical(x.name)===canonical(args.nome));
      if (present) return {kind:"blocked",text:"Já existe um cartão com esse nome. Use outro nome se for outro cartão."};
      if (!(parseMoney(args.limite)>0)) return askSlot("limite","Qual é o limite do cartão em reais?");
      for (const [field,label] of [["dia_fechamento","fecha"],["dia_vencimento","vence"]]) {
        if (owns(args,field) && !fromDay(args[field])) return askSlot(field,"Em que dia a fatura "+label+"? Use um número de 1 a 28.");
      }
      if (args.banco && !validLabel(args.banco,30)) return askSlot("banco","Qual é o nome do banco?");
      return proposal("criar_cartao",{nome:args.nome,limite:parseMoney(args.limite),
        ...(args.banco?{banco:args.banco}:{}),dia_fechamento:args.dia_fechamento||27,dia_vencimento:args.dia_vencimento||10});
    }
    if (intent !== "expense" && intent !== "income") return {kind:"unknown"};
    if (!(parseMoney(args.valor)>0)) return askSlot("valor","Qual é o valor "+(intent==="income"?"da receita":"da despesa")+" em reais?");
    if (!validLabel(args.descricao,60) || NON_ANSWER.test(key(args.descricao)) || /^(?:aquilo|esse|essa)$/.test(key(args.descricao))) {
      return askSlot("descricao","O que foi "+(intent==="income"?"essa receita":"esse gasto")+"? Diga uma descrição de até 60 caracteres.");
    }
    const date=parseDate(args.data,context.today);
    if (!date) return askSlot("data","Que dia foi? Informe a data no formato DD/MM/AAAA ou diga hoje, ontem ou amanhã.");
    if (date>context.today && args.status==="pago") return {kind:"blocked",text:"Não dá para marcar um lançamento futuro como pago. Informe uma data até hoje ou registre como pendente."};
    if (Array.isArray(context.rawCategories)) {
      const list=entities(context.rawCategories,args.tipo);
      if (!list.length) return {kind:"blocked",text:"Não há categoria para esse tipo de lançamento. Crie uma em Configurações antes de continuar."};
      const found=pick(args.categoria||"Outros",list,true);
      if (found.state!=="exact") return askSlot("categoria","Qual categoria você quer usar?",found.names||list.map(x=>x.name));
      args={...args,categoria:found.name};
    }
    const aList=context.accounts,cList=intent==="expense"?context.cards:[];
    const bothLabels=()=>destinationChoices(aList,cList);
    if (args.conflicting || (args.conta && args.cartao)) {
      return askSlot("destino","Foi em qual conta ou cartão? Escolha só um.",bothLabels());
    }
    if (intent==="income" && (route==="cartao" || args.cartao)) {
      return askSlot("conta","Receitas entram em uma conta. Qual delas?",aList.map(x=>x.name));
    }
    if (route==="cartao" || args.cartao) {
      const c=pick(args.cartao,cList,true);
      if (c.state!=="exact") return askSlot("cartao",!cList.length?"Não há cartão cadastrado. Você pode indicar uma conta.":"Qual cartão você quer usar?",c.names||cList.map(x=>x.name));
      if (args.forma_pagamento) return {kind:"blocked",text:"O pedido menciona cartão de crédito e outra forma de pagamento. Informe apenas a forma usada. Nada foi lançado."};
      if (args.status==="pago") return {kind:"blocked",text:"Compras no cartão ficam na fatura. Para registrar o pagamento, use o formulário de faturas. Nada foi lançado."};
      args={...args,cartao:c.name};
      delete args.conta;
    } else if (route==="conta" || args.conta) {
      const a=pick(args.conta,aList,true);
      if (a.state!=="exact") return askSlot("conta",!aList.length?"Não há conta cadastrada. Cadastre uma conta primeiro.":"Qual conta você quer usar?",a.names||aList.map(x=>x.name));
      args={...args,conta:a.name};
      delete args.cartao;
    } else {
      if (aList.length === 1 && (!cList.length || args.forma_pagamento)) args={...args,conta:aList[0].name};
      else return askSlot("destino",!aList.length&&!cList.length ?
        "Cadastre uma conta antes de lançar. Seu rascunho ainda não foi registrado." :
        ((intent==="income"||!cList.length)?"Em qual conta?":"Em qual conta ou cartão?"),
        bothLabels());
    }
    const cat=args.categoria?pick(args.categoria,entities(context.rawCategories,args.tipo),false):null;
    const out={tipo:intent==="income"?"receita":"despesa",valor:parseMoney(args.valor),descricao:args.descricao,
      data:parseDate(args.data,context.today),
      status:args.status=== "pendente" || args.status==="pago" ? args.status : (args.cartao || args.data > context.today ? "pendente" : "pago"),
      ...(args.cartao?{cartao:args.cartao,forma_pagamento:"Cartão de crédito"}:{conta:args.conta,...(args.forma_pagamento?{forma_pagamento:args.forma_pagamento}:{})})};
    if (cat && cat.state==="exact") out.categoria=cat.name;
    return proposal("lancar_transacao",out);
  }

  function destinationChoices(accounts,cards) {
    const names=new Set([...accounts,...cards].map(x=>x.k));
    const label=(before,item)=>{
      const full=before + " " + item.name;
      return names.has(key(full)) ? before + ' "' + item.name + '"' : full;
    };
    return [...accounts.map(x=>label("Conta",x)),...cards.map(x=>label("Cartão",x))];
  }

  function resume(raw,pending,context) {
    if (!pending || !owns(LABEL,pending.intent) || !pending.args || typeof pending.args !== "object") return {kind:"unknown"};
    const {intent,slot}=pending;
    const old=pending.args;
    const args={};
    for (const k of ["nome","saldo_inicial","tipo","limite","dia_fechamento","dia_vencimento","banco","valor",
                     "descricao","data","status","categoria","conta","cartao","forma_pagamento","conflicting"]) {
      if (owns(old,k) && (old[k]===null || ["string","number","boolean"].includes(typeof old[k]))) args[k]=old[k];
    }
    let route=pending.route==="cartao" || pending.route==="conta"?pending.route:null;
    if (slot==="nome" || slot==="descricao" || slot==="banco") {
      args[slot]=stripQuotes(raw.replace(/^(?:e\s+|o nome (?:e|é)\s+|nome\s*[:=]\s*|chama(?:-se)?\s+|descri[cç][aã]o\s*[:=]\s*|(?:foi|era)\s+|banco\s+)/i,""));
    } else if (["saldo_inicial","limite","valor"].includes(slot)) {
      args[slot]=parseMoney(trimPunctuation(raw.replace(/^(?:(?:o\s+)?(?:valor|saldo(?:\s+inicial)?|limite)\s*(?:(?:é|e|de)\s+|:\s*)|foi\s+|são\s+|sao\s+|é\s+)/i,"")));
    } else if (slot==="data") {
      args.data=parseDate(trimPunctuation(raw.replace(/^(?:foi\s+|em\s+|no\s+dia\s+|dia\s+)+/i,"")),context.today);
    } else if (slot==="dia_fechamento" || slot==="dia_vencimento") {
      args[slot]=fromDay(trimPunctuation(raw.replace(/^(?:a fatura\s+)?(?:fecha|vence|vencimento|fechamento)\s+/i,"")));
    } else if (slot==="tipo") {
      args.tipo=typeValue(trimPunctuation(raw.replace(/^(?:do tipo|tipo)\s*[:=]?\s*/i,"")));
    } else if (slot==="categoria") {
      args.categoria=stripQuotes(raw.replace(/^(?:na\s+)?categoria\s*[:=]?\s*/i,""));
    } else if (slot==="conta" || slot==="cartao" || slot==="destino") {
      const cards=intent==="expense"?context.cards:[];
      const literal=stripQuotes(raw.replace(/^(?:(?:foi|no|na|pelo|pela|em)\s+)*/i,""));
      const literalAccount=slot==="cartao"?{state:"missing"}:pick(literal,context.accounts,false,true);
      const literalCard=slot==="conta"?{state:"missing"}:pick(literal,cards,false,true);
      delete args.conflicting; delete args.conta; delete args.cartao;
      if (literalAccount.state==="exact" && literalCard.state==="missing") {
        route="conta"; args.conta=literalAccount.name;
      } else if (literalCard.state==="exact" && literalAccount.state==="missing") {
        route="cartao"; args.cartao=literalCard.name;
      } else if (literalAccount.state!=="missing" && literalCard.state!=="missing") {
        route=null; args.conflicting=true;
      } else {
        const v=normalize(raw);
        const prefix=/^(?:(?:foi|e|no|na|pela|pelo|em)\s+)*(conta|cartao)(?:\s+de\s+credito)?\b\s*(?:(?:do|da|de)\s+)?/.exec(v);
        const name=stripQuotes(prefix?raw.slice(prefix[0].length):literal);
        const account=pick(name,context.accounts,true), card=pick(name,cards,true);
        if (prefix) route=prefix[1]==="conta"?"conta":"cartao";
        else if (slot!=="destino") route=slot;
        else if (account.state==="exact" && card.state==="missing") route="conta";
        else if (card.state==="exact" && account.state==="missing") route="cartao";
        else if (account.state==="exact" && card.state==="exact") {route=null;args.conflicting=true;}
        else if (account.state!=="missing" && card.state==="missing") route="conta";
        else if (card.state!=="missing" && account.state==="missing") route="cartao";
        else {
          return ask(intent,args,"destino","Não reconheci o destino. Diga, por exemplo, “conta Inter” ou “cartão Inter”.",destinationChoices(context.accounts,cards));
        }
        if (route) args[route]=name;
      }
    } else return {kind:"unknown"};
    return settle(intent,args,context,route);
  }

  function accountList(info,context) {
    const parts=info.body.split(/\s*,(?!\d)\s*|\s+e\s+(?=[\p{L}][^,;]{0,45}\s+(?:com|saldo)\s)/iu);
    const defaultType=info.digital?"digital":"corrente";
    if (parts.length<2) return settle("account",accountArgs(info.body,defaultType),context);
    if (parts.length>8) return {kind:"blocked",text:"Peça até oito contas de cada vez. Nenhuma conta foi criada."};
    const names=new Set();
    const actions=[];
    for (const part of parts) {
      const args=accountArgs(part,defaultType);
      if (!args.nome || !accountBalance.test(normalize(part)) || parseMoney(args.saldo_inicial)==null || names.has(key(args.nome))) {
        return {kind:"blocked",text:"Não consegui separar todas as contas. Mande um nome e saldo por conta, ou peça uma de cada vez."};
      }
      const out=settle("account",args,context);
      if (out.kind!=="action") return {kind:"blocked",text:out.text+" Nenhuma conta desse lote foi criada."};
      names.add(key(args.nome));
      actions.push(out.actions[0]);
    }
    return {kind:"action",actions};
  }

  function parse(text,opts) {
    const options=opts && typeof opts==="object" ? opts : {};
    if (typeof text !== "string" || text.length > 500) return {kind:"blocked",text:"Mande uma mensagem de até 500 caracteres."};
    if (/[<>{}\[\]\\\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u.test(text)) {
      return {kind:"blocked",text:"Use texto simples para pedir um cadastro ou lançamento."};
    }
    const raw=clean(text), norm=key(raw);
    if (!raw) return {kind:"unknown"};
    if (BLOCK.test(norm) || OVERT_OTHER.test(norm) || /^(?:(?:eu|quero)\s+)?(?:paguei|pagar)\s+(?:(?:a|minha)\s+)?fatura\b/.test(norm)) return {kind:"blocked",text:"Esse chat não muda permissões, não executa código e não edita ou apaga dados por mensagem."};
    if (/^(?:cancela(?:r)?|esquece|deixa pra la|nao quero mais|pode cancelar|pare)[!. ]*$/.test(norm)) {
      return {kind:"cancel",text:"Tudo bem. Cancelei o rascunho; nada foi registrado por ele."};
    }
    if (/^(?:nao|se|quando|como|onde|qual|quant[oa]|o que|voce sabe|daria|e se)\b/.test(norm) ||
        /\b(?:nao (?:crie|cria|registre|cadastre|lance)|nao (?:e para|pra)|sem (?:criar|cadastrar|registrar|lancar)|de exemplo|so um teste|nao era pra)\b/.test(norm)) {
      return {kind:"unknown"};
    }
    const todayParsed=/^\d{4}-\d{2}-\d{2}$/.test(options.today??"") && parseDate(options.today);
    const context={today:todayParsed||localToday(),accounts:entities(options.accounts),cards:entities(options.cards),rawCategories:options.categories};
    const info=requestInfo(raw);
    const tx=info && (info.intent==="expense" || info.intent==="income");
    if ((info || options.pending) && CURRENCY_OTHER.test(raw)) {
      return {kind:"blocked",text:"O Fluxo registra valores em reais. Informe o valor em BRL antes de continuar."};
    }
    if (info && (/[;]|\s+e\s+(?=(?:cri[ae]|cadastr[ae]|lanc[ae]|registr[ae]|gastei|paguei|comprei|recebi|ganhei)\b)/.test(norm) ||
        (!tx && /\s+e\s+(?:(?:uma?|outro|outra)\s+)?(?:cartao|conta|carteira|despesa|receita)\b/.test(normalize(info.body))))) {
      return {kind:"blocked",text:"Entendi mais de uma operação diferente. Mande uma de cada vez para evitar um cadastro errado."};
    }
    if (info && tx && info.plural && info.pendingPayment) return {kind:"blocked",text:"Peça uma conta a pagar ou a receber por mensagem. Nada foi lançado."};
    if (info && tx && /\b(?:parcelad[oa]|parcel(?:as?|ar)|(?:\d+\s*x)\b|recorrent\w*|todo (?:dia|mes|ano))/.test(norm)) {
      return {kind:"blocked",text:"Para parcelar ou repetir um lançamento, use o formulário do Fluxo. Nada foi registrado."};
    }
    if (!info) return resume(raw,options.pending,context);
    if (info.intent==="account") return info.plural ? accountList(info,context) : settle("account",accountArgs(info.body,info.digital?"digital":"corrente"),context);
    if (info.intent==="card") return settle("card",cardArgs(info.body),context);
    const result=txArgs(info.body,info.intent,context);
    if (info.pendingPayment && !result.args.status) result.args.status="pendente";
    return settle(info.intent,result.args,context,result.route);
  }

  return Object.freeze({parse,parseMoney,parseDate});
});

