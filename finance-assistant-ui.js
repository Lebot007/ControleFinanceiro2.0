(function () {
  'use strict';

  const PREFIX = 'fluxo-assistant-';
  const MAX_PROMPT = 320;
  const MAX_PREVIEW_FIELDS = 100;
  let instance = null;
  const paths = {
    chat: 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-3.2A7.5 7.5 0 1 1 20 11.5Z M10 11.5h.01 M13 11.5h.01 M16 11.5h.01',
    close: 'm6 6 12 12M18 6 6 18',
    send: 'M12 19V5m-6 6 6-6 6 6',
    lock: 'M7 11h10v9H7z M9 11V8a3 3 0 1 1 6 0v3'
  };

  function el(tag, cls, text) {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text !== undefined) item.textContent = String(text);
    return item;
  }
  function svg(name) {
    const namespace = 'http://www.w3.org/2000/svg';
    const item = document.createElementNS(namespace, 'svg');
    for (const [key, value] of Object.entries({
      viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', fill: 'none',
      stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    })) item.setAttribute(key, value);
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', paths[name]);
    item.append(path);
    return item;
  }
  function bt(cls, text, id) {
    const item = el('button', cls, text);
    item.type = 'button';
    if (id) item.id = PREFIX + id;
    return item;
  }

  function mount(options) {
    if (instance) return instance;
    if (!options || typeof options.onMessage !== 'function' || typeof options.onConfirm !== 'function') return null;
    const host = document.querySelector('#topbar .top-actions');
    const dialog = el('dialog', 'fa-dialog');
    if (!host || !document.body || typeof dialog.showModal !== 'function') return null;

    const trigger = bt('fa-trigger', undefined, 'trigger');
    trigger.setAttribute('aria-label', 'Assistente financeiro');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', PREFIX + 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.append(svg('chat'), el('span', 'fa-trigger-label', 'Assistente'));

    dialog.id = PREFIX + 'dialog';
    dialog.setAttribute('aria-labelledby', PREFIX + 'title');
    const header = el('header', 'fa-head');
    const badge = el('span', 'fa-head-icon');
    badge.append(svg('chat'));
    const heading = el('div', 'fa-heading');
    const title = el('h2', 'fa-title', 'Assistente financeiro');
    title.id = PREFIX + 'title';
    heading.append(title, el('p', 'fa-subtitle', 'Cadastros e ajuda do Fluxo'));
    const closeButton = bt('fa-close', undefined, 'close');
    closeButton.setAttribute('aria-label', 'Fechar assistente');
    closeButton.append(svg('close'));
    header.append(badge, heading, closeButton);

    const modelBar = el('div', 'fa-model-bar');
    const modelNote = el('span', 'fa-model-note', 'Opcional: roda no dispositivo · download de cerca de 320 MB');
    modelNote.id = PREFIX + 'model-note';
    modelNote.setAttribute('role', 'status');
    const modelSwitch = bt('fa-chip', 'Ativar IA de conversa', 'model-toggle');
    modelSwitch.setAttribute('aria-describedby', modelNote.id);
    modelSwitch.setAttribute('aria-pressed', 'false');
    modelBar.hidden = !options.localModel;
    modelBar.append(modelSwitch, modelNote);
    const scroller = el('div', 'fa-scroll');
    const welcome = el('div', 'fa-welcome');
    const starters = el('div', 'fa-starters');
    starters.setAttribute('role', 'group');
    starters.setAttribute('aria-label', 'Exemplos de pedidos');
    welcome.append(
      el('p', 'fa-welcome-title', 'Como posso ajudar?'),
      el('p', 'fa-welcome-copy', 'Peça um cadastro ou pergunte como usar o Fluxo. Só gravo cadastros com sua confirmação.'),
      starters
    );

    const log = el('div', 'fa-log');
    log.id = PREFIX + 'log';
    log.setAttribute('role', 'log');
    log.setAttribute('aria-label', 'Conversa com o assistente');
    log.setAttribute('aria-live', 'polite');
    log.setAttribute('aria-relevant', 'additions');
    const choices = el('div', 'fa-choices');
    choices.hidden = true;
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Opções de resposta');

    const preview = el('section', 'fa-preview');
    preview.id = PREFIX + 'preview';
    preview.hidden = true;
    const previewTitle = el('h3', 'fa-preview-title');
    previewTitle.id = PREFIX + 'preview-title';
    previewTitle.tabIndex = -1;
    preview.setAttribute('aria-labelledby', previewTitle.id);
    const rows = el('dl', 'fa-fields');
    const actions = el('div', 'fa-preview-actions');
    const confirm = bt('fa-primary', 'Confirmar', 'confirm');
    const cancel = bt('fa-secondary', 'Cancelar', 'cancel');
    actions.append(cancel, confirm);
    preview.append(el('div', 'fa-eyebrow', 'Prévia · ainda não salva'), previewTitle, rows, actions);
    scroller.append(welcome, log, choices, preview);

    const form = el('form', 'fa-form');
    const composer = el('div', 'fa-composer');
    const input = el('textarea', 'fa-input');
    const label = el('label', 'fa-sr-only', 'Mensagem');
    label.htmlFor = input.id = PREFIX + 'input';
    input.placeholder = 'Ex.: gastei R$ 38,50 no mercado ontem';
    input.rows = 2;
    input.maxLength = MAX_PROMPT;
    input.autocomplete = 'off';
    const send = bt('fa-send', undefined, 'send');
    send.type = 'submit';
    send.setAttribute('aria-label', 'Enviar');
    send.append(svg('send'));
    composer.append(label, input, send);
    const hint = el('div', 'fa-hint');
    const hintText = el('p', '', 'O chat roda neste navegador e não envia sua conversa.');
    hintText.id = PREFIX + 'hint';
    input.setAttribute('aria-describedby', hintText.id);
    hint.append(svg('lock'), hintText);
    const status = el('p', 'fa-sr-only');
    status.setAttribute('role', 'status');
    form.append(composer, hint, status);
    dialog.append(header, modelBar, scroller, form);

    let generation = 0;
    let destroyed = false;
    let busy = false;
    let pending = null;
    let opener = null;
    let composing = false;
    let modelLoading = false;
    let isSession = false;
    const listeners = new AbortController();
    const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: listeners.signal });
    const focus = (item) => { if (item && item.isConnected) item.focus({ preventScroll: true }); };
    const scroll = () => { scroller.scrollTop = scroller.scrollHeight; };

    function mayUse() {
      if (destroyed) return false;
      try { return !options.canUse || Boolean(options.canUse()); } catch (_) { return false; }
    }
    function notifyCancel() {
      try { if (typeof options.onCancel === 'function') options.onCancel(); } catch (_) {}
    }
    function focusComposer() {
      const touch = typeof matchMedia === 'function' && matchMedia('(max-width: 640px), (pointer: coarse)').matches;
      if (!input.disabled) focus(touch ? closeButton : input);
    }
    function controls() {
      input.disabled = busy || modelLoading || pending !== null;
      send.disabled = input.disabled || !input.value.trim();
      cancel.disabled = confirm.disabled = busy || pending === null;
      modelSwitch.disabled = busy || pending !== null || modelLoading;
      status.textContent = busy ? 'Processando o pedido.' : '';
    }
    function clearPreview() {
      pending = null;
      preview.hidden = true;
      previewTitle.textContent = '';
      rows.replaceChildren();
      controls();
    }
    function clearChoices() {
      choices.hidden = true;
      choices.replaceChildren();
    }
    function clearConversation() {
      generation++;
      busy = composing = modelLoading = false;
      modelSwitch.textContent = 'Ativar IA de conversa';
      modelSwitch.setAttribute('aria-pressed', 'false');
      modelNote.textContent = 'Opcional: roda no dispositivo · download de cerca de 320 MB';
      input.value = '';
      log.replaceChildren();
      welcome.hidden = false;
      clearChoices();
      clearPreview();
      scroller.scrollTop = 0;
    }
    function finishClose() {
      if (!isSession) return;
      isSession = false;
      trigger.setAttribute('aria-expanded', 'false');
      clearConversation();
      try{options.onClose?.();}catch(_){}
      notifyCancel();
      if (mayUse()) focus(opener && opener !== document.body && opener.isConnected ? opener : trigger);
      opener = null;
    }
    function close() {
      if (dialog.open) dialog.close();
      finishClose();
    }
    function reset() {
      if (dialog.open || isSession) close();
      else { clearConversation(); notifyCancel(); }
    }
    function open() {
      if (!mayUse() || dialog.open) return false;
      opener = document.activeElement;
      fitViewport();
      dialog.showModal();
      isSession = true;
      trigger.setAttribute('aria-expanded', 'true');
      focusComposer();
      return true;
    }
    function guard() {
      if (dialog.open && mayUse()) return true;
      if (dialog.open || isSession) close();
      return false;
    }

    function message(owner, text) {
      if (typeof text !== 'string' || !text.trim()) return;
      const bubble = el('div', 'fa-message fa-message--' + owner);
      bubble.append(el('span', 'fa-speaker', owner === 'user' ? 'Você' : 'Assistente'), el('p', 'fa-message-text', text.slice(0, 2000)));
      log.append(bubble);
      while (log.children.length > 24) log.firstElementChild.remove();
      scroll();
    }
    function showChoices(items) {
      if (!Array.isArray(items)) return;
      for (const item of items.slice(0, 8)) {
        if (!item || typeof item.label !== 'string' || typeof item.value !== 'string' || !item.value.trim() || item.value.length > MAX_PROMPT) continue;
        const choice = bt('fa-chip', item.label.slice(0, 100));
        choice.addEventListener('click', () => { submit(item.value); });
        choices.append(choice);
      }
      choices.hidden = !choices.children.length;
    }
    function showPreview(draft) {
      if (!draft || typeof draft.title !== 'string' || typeof draft.token !== 'string' || !draft.token || !Array.isArray(draft.fields) || !draft.fields.length || draft.fields.length > MAX_PREVIEW_FIELDS) return false;
      if (!draft.fields.every(item => item && typeof item.label === 'string' && (typeof item.value === 'string' || Number.isFinite(item.value)))) return false;
      previewTitle.textContent = draft.title;
      for (const item of draft.fields) rows.append(el('dt', '', item.label), el('dd', '', item.value));
      pending = draft.token;
      preview.hidden = false;
      return true;
    }

    async function submit(value) {
      if (!guard() || busy || modelLoading || pending !== null) return;
      const text = typeof value === 'string' ? value.trim() : '';
      if (!text || text.length > MAX_PROMPT) return;
      const attempt = ++generation;
      busy = true;
      welcome.hidden = true;
      input.value = '';
      clearChoices();
      message('user', text);
      controls();
      try {
        const result = await options.onMessage(text);
        if (attempt !== generation || !guard()) return;
        message('assistant', result && result.message);
        if (result && result.preview) {
          if (!showPreview(result.preview)) {
            notifyCancel();
            message('assistant', 'Não consegui exibir a prévia. Nenhum item foi salvo.');
          }
        } else showChoices(result && result.choices);
      } catch (_) {
        if (attempt === generation && guard()) {
          notifyCancel();
          message('assistant', 'Não consegui interpretar o pedido. Tente escrever de outro jeito.');
        }
      } finally {
        if (attempt === generation && guard()) {
          busy = false;
          controls();
          if (pending !== null) {
            focus(previewTitle);
            scroller.scrollTop += preview.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 10;
          } else {
            if (choices.firstElementChild) focus(choices.firstElementChild);
            else focusComposer();
            scroll();
          }
        }
      }
    }

    listen(trigger, 'click', open);
    listen(closeButton, 'click', close);
    listen(modelSwitch, 'click', async () => {
      if(!options.localModel || !guard() || busy || modelLoading || pending !== null) return;
      if(options.localModel.isReady()){
        options.localModel.stop();
        modelSwitch.textContent = 'Ativar IA de conversa';
        modelSwitch.setAttribute('aria-pressed','false');
        modelNote.textContent = 'Modo leve ativo. Seus cadastros e a ajuda continuam disponíveis.';
        return;
      }
      const attempt=generation;
      modelLoading=true;
      controls();
      modelNote.textContent='Preparando a IA local…';
      const ready=await options.localModel.enable(text=>{
        if(isSession&&attempt===generation&&typeof text==='string')modelNote.textContent=text;
      });
      if(!isSession||attempt!==generation||!guard()) return;
      modelLoading=false;
      modelSwitch.textContent=ready?'Desativar IA de conversa':'Tentar ativar de novo';
      modelSwitch.setAttribute('aria-pressed',String(ready));
      modelNote.textContent=ready?'Conversa local ativa. Cadastros ainda pedem confirmação.':
        'A IA de conversa não iniciou neste dispositivo. Você ainda pode cadastrar e usar a ajuda.';
      controls();
    });

    listen(dialog, 'cancel', (event) => { event.preventDefault(); close(); });
    listen(dialog, 'close', () => { if (!dialog.open) finishClose(); });
    listen(dialog, 'keydown', (event) => event.stopPropagation());
    listen(form, 'submit', (event) => { event.preventDefault(); submit(input.value); });
    listen(input, 'input', controls);
    listen(input, 'compositionstart', () => { composing = true; });
    listen(input, 'compositionend', () => { composing = false; });
    listen(input, 'keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !composing && event.keyCode !== 229) {
        event.preventDefault();
        submit(input.value);
      }
    });
    listen(cancel, 'click', () => {
      if (!guard() || busy || pending === null) return;
      clearPreview();
      notifyCancel();
      message('assistant', 'Cadastro cancelado. Nada foi salvo.');
      focusComposer();
    });
    listen(confirm, 'click', async () => {
      if (!guard() || busy || pending === null) return;
      const token = pending;
      const attempt = ++generation;
      busy = true;
      clearPreview();
      try {
        const result = await options.onConfirm(token);
        if (attempt !== generation || !guard()) return;
        if (result && typeof result.message === 'string') message('assistant', result.message);
        else message('assistant', 'Confira o cadastro na seção correspondente.');
      } catch (_) {
        if (attempt === generation && guard()) {
          notifyCancel();
          message('assistant', 'Não consegui confirmar o resultado. Confira a seção antes de refazer o cadastro.');
        }
      } finally {
        if (attempt === generation && guard()) {
          busy = false;
          controls();
          focusComposer();
        }
      }
    });

    for (const [labelText, example] of [
      ['Nova conta', 'Cria uma conta Nubank com saldo de R$ 350'],
      ['Ajuda do Fluxo', 'Como funciona o Fluxo?'],
      ['Novo cartão', 'Cadastra um cartão Inter com limite de R$ 2.000, fecha dia 12 e vence dia 20'],
      ['Nova despesa', 'Gastei R$ 38,50 no mercado ontem']
    ]) {
      const chip = bt('fa-chip', labelText);
      chip.title = example;
      listen(chip, 'click', () => {
        if (!guard() || busy || modelLoading || pending !== null) return;
        input.value = example;
        controls();
        focus(input);
        input.setSelectionRange(input.value.length, input.value.length);
      });
      starters.append(chip);
    }

    function fitViewport() {
      const viewport = window.visualViewport;
      if (!viewport || viewport.scale !== 1) {
        dialog.style.removeProperty('--fa-view-height');
        dialog.style.removeProperty('--fa-keyboard-gap');
        return;
      }
      const keyboard = Math.max(0, document.documentElement.clientHeight - viewport.height - viewport.offsetTop);
      dialog.style.setProperty('--fa-view-height', Math.max(210, Math.floor(viewport.height)) + 'px');
      dialog.style.setProperty('--fa-keyboard-gap', Math.round(keyboard) + 'px');
    }
    if (window.visualViewport) {
      listen(window.visualViewport, 'resize', fitViewport);
      listen(window.visualViewport, 'scroll', fitViewport);
    }
    const checkAvailability = () => { if (dialog.open && !mayUse()) close(); };
    for (const type of ['storage', 'focus', 'pageshow']) listen(window, type, checkAvailability);
    listen(document, 'visibilitychange', checkAvailability);
    host.prepend(trigger);
    document.body.append(dialog);
    controls();
    instance = Object.freeze({
      open, close, reset, isOpen: () => dialog.open,
      destroy() {
        if (destroyed) return;
        close();
        destroyed = true;
        listeners.abort();
        trigger.remove();
        dialog.remove();
        instance = null;
      }
    });
    return instance;
  }
  window.FluxoAssistantUI = Object.freeze({ mount });
})();
