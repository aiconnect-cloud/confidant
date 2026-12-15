import { artwork, icon } from './request-art.js';
import { styles } from './request-style.js';

export interface RequestFormOptions {
  hash: string;
  label?: string;
  expiresAt: Date;
  type: 'form' | 'not-found' | 'expired' | 'completed';
}

const results = {
  sent: ['sent', 'Secret sent', 'You can close this tab.'],
  completed: ['lock', 'Link already used', 'This request is complete. You can close this tab.'],
  expired: ['expired', 'Link expired', 'Ask your agent for a new link.'],
  'not-found': ['warning', 'Link unavailable', 'Check the link or ask your agent for a new one.'],
} as const;

function result([symbol, title, copy]: typeof results[keyof typeof results]): string {
  return `<section class="result">
    ${icon(symbol)}
    <h1 tabindex="-1" aria-describedby="outcome">${title}</h1>
    <p id="outcome">${copy}</p>
  </section>`;
}

export function getRequestFormHtml(options: RequestFormOptions): string {
  const { type } = options;
  const title = type === 'form' ? 'Send secret' : results[type][1];
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
  <meta name="referrer" content="no-referrer">
  <title>${title} · Confidant</title>
  <link rel="icon" href="data:,">
  <style>${styles}</style>
</head>
<body>
  ${artwork}
  <main>
    <header>
      <div class="brand">${icon('lock')}Confidant</div>
      ${type === 'form' ? `<div class="expiry" role="timer">${icon('clock')}Expires in <time></time></div>` : ''}
    </header>
    ${type === 'form' ? formHtml(options) : result(results[type])}
  </main>
</body>
</html>`;
}

function formHtml({ hash, label, expiresAt }: RequestFormOptions): string {
  const prompt = label?.trim() || 'Send a secret';
  return `<form id="secretForm" method="post" autocomplete="off">
    <input type="hidden" name="hash" value="${escapeHtml(hash)}">
    <h1${prompt.length > 60 ? ' class="long"' : ''}><label for="secret">${escapeHtml(prompt)}</label></h1>
    <p id="hint">You can send this secret only once.</p>
    <noscript>Enable JavaScript to send your secret.</noscript>
    <div class="entry">
      <textarea class="masked" id="secret" name="secret" placeholder="Paste or type your secret" autocomplete="off"
        autocorrect="off" autocapitalize="off" spellcheck="false" rows="3" required aria-describedby="hint error"></textarea>
      <span class="mask" aria-hidden="true">••••••••</span>
      <button class="reveal" type="button" aria-controls="secret" aria-label="Show secret">
        ${icon('show')}${icon('hide')}<span>Show</span>
      </button>
    </div>
    <div class="error" role="alert"><span id="error"></span>${icon('warning')}</div>
    <button type="submit" id="submitBtn" disabled>
      <span>Send secret</span>${icon('send')}${icon('retry')}
    </button>
  </form>
  ${Object.entries(results).map(([state, data]) =>
    `<template id="${state}">${result(data)}</template>`
  ).join('')}
  <script>
    const form = document.getElementById('secretForm');
    const field = document.getElementById('secret');
    const reveal = form.querySelector('.reveal');
    const send = document.getElementById('submitBtn');
    const caption = send.querySelector('span');
    const error = document.getElementById('error');
    const expiry = document.querySelector('.expiry');
    const clock = expiry.querySelector('time');
    const deadline = performance.now() + ${expiresAt.getTime() - Date.now()};

    function finish(state) {
      clearInterval(timer);
      field.value = '';
      expiry.remove();
      form.replaceWith(document.getElementById(state).content);
      const heading = document.querySelector('h1');
      document.title = heading.textContent + ' · Confidant';
      heading.focus();
    }

    function updateTimer() {
      const remaining = Math.ceil((deadline - performance.now()) / 1000);
      if (remaining <= 0) {
        // An in-flight submission may already have been accepted by the server.
        if (!field.readOnly) finish('expired');
        return;
      }
      const parts = [Math.floor(remaining / 60) % 60, remaining % 60];
      if (remaining >= 3600) parts.unshift(Math.floor(remaining / 3600));
      clock.textContent = parts.map(n => String(n).padStart(2, '0')).join(':');
      expiry.classList.toggle('urgent', remaining <= 60);
    }

    function setVisible(visible) {
      field.classList.toggle('masked', !visible);
      const text = visible ? 'Hide' : 'Show';
      reveal.querySelector('span').textContent = text;
      reveal.setAttribute('aria-label', text + ' secret');
    }

    reveal.onclick = () => setVisible(field.classList.contains('masked'));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setVisible(false);
      else if (form.isConnected) updateTimer();
    });
    window.addEventListener('pagehide', () => { field.value = ''; });
    window.addEventListener('pageshow', event => {
      if (event.persisted && form.isConnected) location.reload();
    });

    field.oninput = () => {
      const tooLong = field.value.length > 65536;
      field.setAttribute('aria-invalid', String(tooLong));
      error.textContent = tooLong ? 'Use 65,536 characters or fewer.' : '';
      send.disabled = tooLong || !field.value.trim();
      if (!field.value) setVisible(false);
    };

    form.onsubmit = async event => {
      event.preventDefault();
      if (field.readOnly || send.disabled) return;
      if (performance.now() >= deadline) return finish('expired');

      error.textContent = '';
      setVisible(false);
      field.readOnly = reveal.disabled = send.disabled = true;
      form.setAttribute('aria-busy', 'true');
      caption.textContent = 'Sending…';
      try {
        const response = await fetch(location.pathname, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          redirect: 'error',
          body: JSON.stringify({ secret: field.value.trim() })
        });
        if (response.status === 200) {
          await response.json();
          return finish('sent');
        }
        if (response.status === 404) return finish('not-found');
        if (response.status === 409) return finish('completed');
        if (response.status === 410) return finish('expired');
        error.textContent = 'Couldn’t send the secret. Try again.';
      } catch {
        error.textContent = 'Couldn’t confirm delivery. Check your connection and try again.';
      }
      field.readOnly = reveal.disabled = send.disabled = false;
      if (performance.now() >= deadline) return finish('expired');
      form.removeAttribute('aria-busy');
      form.classList.add('failed');
      caption.textContent = 'Try again';
      send.focus();
    };

    const timer = setInterval(updateTimer, 1000);
    updateTimer();
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) field.focus();
  </script>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
