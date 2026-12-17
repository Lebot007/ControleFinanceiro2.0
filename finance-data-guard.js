/* Validação da fronteira de backups e exportação de planilhas do Fluxo. */
(function (root) {
  "use strict";

  const APP = "fluxo", VERSION = 1, MAX_BACKUP_BYTES = 16 * 1024 * 1024;
  const MAX_ROWS = 100000, MAX_CENTS = Number.MAX_SAFE_INTEGER;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const obj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const accountTypes = new Set(["corrente", "poupanca", "dinheiro", "digital", "investimento", "outra"]);
  const txTypes = new Set(["despesa", "receita"]);
  const icons = new Set([
    "home", "receipt", "inbox", "trendUp", "trendDown", "creditCard", "bank",
    "target", "chart", "gear", "search", "plus", "x", "pencil", "trash", "copy",
    "check", "alert", "calendar", "chevR", "chevL", "chevD", "download", "upload",
    "printer", "sun", "moon", "tag", "arrowUR", "swapArrows", "transfer",
    "arrowDR", "menu", "filter", "repeat", "coins", "briefcase", "book", "heart",
    "car", "utensils", "ticket", "bag", "landmark", "dots", "sparkles", "shield",
    "info", "wallet", "eye", "eyeOff", "pig", "gift"
  ]);
  const paymentStates = new Set(["pago", "pendente", "vencido"]);
  const frequencies = new Set(["mensal", "semanal", "anual", "dias"]);
  const endModes = new Set(["never", "date", "count"]);

  function bad(field) { throw new TypeError("Campo inválido no backup: " + field + "."); }
  function fieldWithValue(row, key, fallback) {
    return own(row, key) && row[key] != null ? row[key] : fallback;
  }
  function string(v, field, {nonempty = false, max = 4096} = {}) {
    if (typeof v !== "string" || v.length > max || (nonempty && !v.trim())) bad(field);
    return v;
  }
  function legacyCount(v,field,round) {
    if(typeof v!=="number"||!Number.isFinite(v)||v<1)bad(field);
    return positive(round(v),field);
  }
  function optional(v, read, field) {
    return v == null ? v : read(v, field);
  }
  function id(v, field) {
    if (typeof v !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(v) || own(Object.prototype, v)) bad(field);
    return v;
  }
  function date(v, field) {
    if (!dateValid(v)) bad(field);
    return v;
  }
  function dateValid(v) {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith("0000")) return false;
    const d = new Date(v + "T00:00:00.000Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }
  function stamp(v, field) {
    if (typeof v === "string" && dateValid(v.slice(0, 10)) && (
      v.length === 10 ||
      (/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(v) && Number.isFinite(Date.parse(v)))
    )) return v;
    bad(field);
  }
  function int(v, field, min, max) {
    if (!Number.isSafeInteger(v) || v < min || (max !== undefined && v > max)) bad(field);
    return v;
  }
  const cents = (v, field) => int(v, field, 0, MAX_CENTS);
  const positive = (v, field) => int(v, field, 1);
  function one(v, field, choices) {
    if (!choices.has(v)) bad(field);
    return v;
  }
  function bool(v, field) {
    if (typeof v !== "boolean") bad(field);
    return v;
  }
  function color(v, fallback) {
    if (typeof v !== "string") return fallback;
    if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    if (/^#[0-9a-f]{8}$/i.test(v)) return v.slice(0, 7);
    if (/^#[0-9a-f]{3,4}$/i.test(v)) return "#" + v.slice(1, 4).split("").map(c => c + c).join("");
    return fallback;
  }
  function text(row, key, label) {
    return string(fieldWithValue(row, key, ""), label + "." + key);
  }

  function ledgerEntry(r, at) {
    return {
      id: id(r.id, at + ".id"),
      type: one(r.type, at + ".type", txTypes),
      desc: string(r.desc, at + ".desc", {nonempty:true}),
      value: cents(r.value, at + ".value"),
      categoryId: optional(r.categoryId, id, at + ".categoryId"),
      accountId: optional(r.accountId, id, at + ".accountId"),
      cardId: optional(r.cardId, id, at + ".cardId"),
      payMethod: text(r, "payMethod", at),
      note: text(r, "note", at)
    };
  }
  const readers = {
    categories(r, at) {
      return {
        id: id(r.id, at + ".id"),
        name: string(r.name, at + ".name", {nonempty:true}),
        type: one(r.type, at + ".type", txTypes),
        icon: icons.has(r.icon) ? r.icon : "dots",
        color: color(r.color, "#8d99ae")
      };
    },
    accounts(r, at) {
      return {
        id: id(r.id, at + ".id"),
        name: string(r.name, at + ".name", {nonempty:true}),
        type: one(fieldWithValue(r, "type", "corrente"), at + ".type", accountTypes),
        institution: text(r, "institution", at),
        initial: int(fieldWithValue(r,"initial",0), at + ".initial", -MAX_CENTS, MAX_CENTS),
        note: text(r, "note", at),
        createdAt: optional(r.createdAt, (v, f) => stamp(v, f).slice(0,10), at + ".createdAt")
      };
    },
    cards(r, at) {
      return {
        id: id(r.id, at + ".id"),
        name: string(r.name, at + ".name", {nonempty:true}),
        bank: text(r, "bank", at),
        limit: cents(fieldWithValue(r, "limit", 0), at + ".limit"),
        closeDay: int(fieldWithValue(r, "closeDay", 27), at + ".closeDay", 1, 31),
        dueDay: int(fieldWithValue(r, "dueDay", 6), at + ".dueDay", 1, 31),
        color: color(r.color, "#0e6b4f"),
        active: bool(fieldWithValue(r, "active", true), at + ".active")
      };
    },
    transactions(r, at) {
      return {
        ...ledgerEntry(r, at),
        date: date(r.date, at + ".date"),
        status: one(fieldWithValue(r, "status", "pendente"), at + ".status", paymentStates),
        paidDate: optional(r.paidDate, date, at + ".paidDate"),
        groupId: optional(r.groupId, id, at + ".groupId"),
        installment: optional(r.installment, positive, at + ".installment"),
        installments: optional(r.installments, positive, at + ".installments"),
        recurrenceId: optional(r.recurrenceId, id, at + ".recurrenceId"),
        recIndex: optional(r.recIndex, positive, at + ".recIndex")
      };
    },
    recurrences(r, at) {
      const mode = one(fieldWithValue(r, "endMode", "never"), at + ".endMode", endModes);
      return {
        ...ledgerEntry(r, at),
        freq: one(fieldWithValue(r, "freq", "mensal"), at + ".freq", frequencies),
        every: legacyCount(fieldWithValue(r, "every", 1), at + ".every", Math.floor),
        start: date(r.start, at + ".start"),
        nextDate: optional(r.nextDate, date, at + ".nextDate"),
        endMode: mode,
        endDate: mode === "date" ? date(r.endDate, at + ".endDate") : optional(r.endDate, date, at + ".endDate"),
        count: mode === "count" ? legacyCount(r.count, at + ".count", Math.ceil) : optional(r.count, (v,f)=>legacyCount(v,f,Math.ceil), at + ".count"),
        active: bool(fieldWithValue(r, "active", true), at + ".active"),
        generated: int(fieldWithValue(r, "generated", 0), at + ".generated", 0)
      };
    },
    transfers(r, at) {
      return {
        id: optional(r.id, id, at + ".id"),
        from: id(r.from, at + ".from"),
        to: id(r.to, at + ".to"),
        value: cents(r.value, at + ".value"),
        date: date(r.date, at + ".date"),
        desc: text(r, "desc", at),
        payMethod: text(r, "payMethod", at),
        note: text(r, "note", at),
        createdAt: optional(r.createdAt, stamp, at + ".createdAt")
      };
    }
  };

  function normalize(data) {
    if (!obj(data)) bad("dados");
    const out = {};
    let total = 0;
    for (const [key, read] of Object.entries(readers)) {
      if (!own(data, key)) continue;
      const rows = data[key];
      if (!Array.isArray(rows) || (total += rows.length) > MAX_ROWS) bad(key);
      const ids = new Set();
      out[key] = rows.map((row, i) => {
        const at = key + "[" + (i + 1) + "]";
        if (!obj(row)) bad(at);
        const clean = read(row, at);
        if (clean.id && ids.has(clean.id)) throw new TypeError("Identificador duplicado em " + at + ".");
        if (clean.id) ids.add(clean.id);
        return clean;
      });
    }
    if (own(data, "settings")) {
      const s = data.settings;
      if (!obj(s)) bad("settings");
      out.settings = {
        currency: ["BRL", "USD", "EUR"].includes(s.currency) ? s.currency : "BRL",
        dateFormat: ["dd/mm/aaaa", "aaaa-mm-dd", "mm/dd/aaaa"].includes(s.dateFormat) ? s.dateFormat : "dd/mm/aaaa",
        theme: s.theme === "dark" ? "dark" : "light",
        monthStart: Number.isInteger(s.monthStart) && s.monthStart >= 1 && s.monthStart <= 28 ? s.monthStart : 1
      };
    }
    if (own(data, "budgets")) {
      const b = data.budgets;
      if (!obj(b)) bad("budgets");
      const limits = fieldWithValue(b, "categories", {});
      if (!obj(limits)) bad("budgets.categories");
      const keys = Object.keys(limits);
      if (keys.length > MAX_ROWS) bad("budgets.categories");
      out.budgets = {
        monthly: cents(fieldWithValue(b, "monthly", 0), "budgets.monthly"),
        categories: Object.fromEntries(keys.map(k => [
          id(k, "budgets.categories"), cents(limits[k], "budgets.categories")
        ]))
      };
    }
    if (own(data, "goals")) {
      const g = data.goals;
      if (!obj(g)) bad("goals");
      out.goals = {
        saveMonthly: cents(fieldWithValue(g, "saveMonthly", 0), "goals.saveMonthly"),
        netWorth: cents(fieldWithValue(g, "netWorth", 0), "goals.netWorth")
      };
    }
    for (const key of ["demo", "initialized"]) {
      if (own(data, key)) out[key] = bool(data[key], key);
    }
    return out;
  }

  function backup(envelope) {
    if (!obj(envelope) || !obj(envelope.meta) || envelope.meta.app !== APP ||
        (envelope.meta.version != null && envelope.meta.version !== VERSION) ||
        !obj(envelope.data) || !Array.isArray(envelope.data.transactions)) {
      throw new TypeError("Este backup não é compatível.");
    }
    const {exportedAt, auto} = envelope.meta;
    return {
      meta: {
        app: APP, version: VERSION,
        exportedAt: optional(exportedAt, stamp, "meta.exportedAt"),
        auto: auto === true ? true : undefined
      },
      data: normalize(envelope.data)
    };
  }

  const csvField = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  function csvText(v) {
    const s = String(v ?? "");
    // Mantém estes campos como texto quando uma planilha interpreta prefixos.
    const formula = /^[\s\u0000-\u001f\u007f\u200b\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(s);
    return csvField(formula || /^[\t\r\n]/.test(s) ? "'" + s : s);
  }

  root.FinanceDataGuard = Object.freeze({normalize, backup, dateValid, csvField, csvText, MAX_BACKUP_BYTES});
})(typeof window === "undefined" ? globalThis : window);
