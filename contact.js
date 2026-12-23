(() => {
  const dialog = document.getElementById('contact-dialog');
  const form = document.getElementById('message-form');
  const heading = dialog.querySelector('h2');
  const title = heading.innerHTML;
  const fields = [...form.querySelectorAll('[required]')];
  const submit = form.querySelector('button[type=submit]');
  const label = submit.querySelector('b');
  const status = form.querySelector('.message-status');
  const done = dialog.querySelector('.message-done');
  const direct = form.querySelector('.message-direct');
  const localFile = location.protocol === 'file:';
  const idleLabel = localFile ? 'Open email draft' : 'Send message';
  let opener, pending = false, attempt;
  label.textContent = idleLabel;
  if (localFile) status.textContent = 'Local preview · Your email app will open with this message ready to send.';

  function showForm() {
    resetPointer();
    document.querySelectorAll('flow-diagram').forEach(flow => flow.pause());
    smoothScroll?.stop();
    dialog.showModal();
    dialog.scrollTop = 0;
    if (!done.hidden) done.querySelector('button').focus();
    if (moving) dialog.animate([
      { opacity: 0, transform: 'translateY(22px) scale(.975)' },
      { opacity: 1, transform: 'none' }
    ], { duration: 340, easing: 'cubic-bezier(.18,.76,.21,1)' });
  }

  const triggers = document.querySelectorAll('a[href="#contact"], #menu a[href^="mailto:"], .contact a[href^="mailto:"]');
  for (const link of triggers) {
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-controls',dialog.id);
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = menu.open ? openMenu : link;
      if (menu.open) closeMenu(null, showForm);
      else showForm();
    });
  }
  dialog.querySelectorAll('.message-close, .message-return').forEach(button => {
    button.onclick = () => dialog.close();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (!done.hidden) {
      done.hidden = true;
      form.hidden = false;
      heading.innerHTML = title;
    }
    smoothScroll?.start();
    opener?.focus({ preventScroll: true });
  });

  function setPending(value) {
    pending = value;
    submit.disabled = value;
    fields.forEach(field => { field.readOnly = value; });
    label.textContent = value ? 'Sending…' : idleLabel;
    form.setAttribute('aria-busy',String(value));
  }
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    if (!localFile) status.textContent = '';
    attempt = null;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    const data = Object.fromEntries(new FormData(form));
    for (const field of fields) {
      data[field.name] = field.value.trim();
      if (!data[field.name] || (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))) {
        field.setCustomValidity(field.type === 'email' ? 'Please enter a valid email address.' : 'Please fill in this field.');
        field.reportValidity();
        return;
      }
    }
    if (localFile) {
      const subject = 'Portfolio message from ' + data.name;
      const body = data.message + '\n\n' + data.name + '\n' + data.email;
      location.href = direct.href + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      return;
    }
    // A retry after a network timeout should not create a second delivery.
    attempt ??= crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    status.textContent = '';
    setPending(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, attempt }),
        signal: controller.signal
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) {
        status.textContent = response.status === 429 ? 'Too many attempts. Please wait a minute and try again.'
          : response.status === 400 ? 'Check your name, email and message, then try again.'
          : 'Couldn’t send this message. Your draft is saved here. Try again or email me directly.';
        return;
      }
      attempt = null;
      form.reset();
      if (dialog.open) {
        heading.textContent = 'Message sent.';
        form.hidden = true;
        done.hidden = false;
        dialog.scrollTop = 0;
        done.querySelector('button').focus();
      }
    } catch {
      status.textContent = 'Delivery couldn’t be confirmed. Please try again or email me directly.';
    } finally {
      clearTimeout(timeout);
      setPending(false);
    }
  });
})();
