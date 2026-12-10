(function () {
  if (globalThis.FMD_FILL) return;
  const { fields, documents } = globalThis.FMD_SCHEMA;
  const { match, optionMatch } = globalThis.FMD_MATCHER;
  const fieldIds = new WeakMap();
  let nextId = 0;
  let reviewed = new Map();
  let reviewToken = 0;
  let reviewUrl;

  function hints(el) {
    const root = el.getRootNode();
    const labelled = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map(id => root.getElementById?.(id)?.textContent || '').join(' ');
    const labels = Array.from(el.labels || [], label => {
      const text = label.cloneNode(true);
      text.querySelectorAll('input,select,textarea,button').forEach(control => control.remove());
      return text.textContent;
    }).join(' ');
    return [labels, el.getAttribute('aria-label'), labelled, el.placeholder, el.name, el.id];
  }

  function controls(root) {
    const result = [...root.querySelectorAll('input,select,textarea')];
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) result.push(...controls(el.shadowRoot));
    return result;
  }

  function inspect(el, values, candidates, savedDocs, corrections) {
    if (el.matches(':disabled') || el.readOnly || ['hidden', 'password', 'submit', 'button', 'reset', 'checkbox', 'radio', 'image'].includes(el.type)) return;
    const file = el.type === 'file';
    if (!file && !el.getClientRects().length) return;

    const names = hints(el).map(hint => hint?.replace(/\s+/g, ' ').trim() || '');
    const label = names.find(Boolean)?.slice(0, 180) || (file ? 'File attachment' : 'Unlabeled field');
    const identity = JSON.stringify([el.tagName, el.type, el.autocomplete, ...names]);
    const stable = JSON.stringify([el.tagName, el.type, names.slice(0, 5).find(Boolean) || names[5], el.name]);
    const correction = names.some(Boolean) && stable.length <= 400 && candidates.some(f => f.key === corrections[stable]) ? corrections[stable] : null;
    const key = (!file && correction) || match(names, file ? documents : candidates, file ? '' : el.autocomplete || '');
    const entry = { el, label, identity, key, remembered: Boolean(!file && correction), correction: !file && names.some(Boolean) && stable.length <= 400 ? stable : null };
    const selected = el.selectedOptions?.[0];
    const answered = file ? el.files.length : selected ? el.value && !(selected.matches(':disabled') && /^(select\b|choose\b|please\b|--)/i.test(selected.text.trim())) : el.value.trim();
    if (answered) return { ...entry, group: 'answered', detail: 'Existing answer kept' };
    if (!key) return { ...entry, group: 'review', detail: 'No matching saved field' };
    if (file) {
      const doc = savedDocs[key];
      if (!doc) return { ...entry, group: 'review', detail: 'No saved attachment' };
      const accepted = el.accept.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      const matches = accepted.some(a => a.startsWith('.') ? doc.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? doc.type.toLowerCase().startsWith(a.slice(0, -1)) : doc.type.toLowerCase() === a);
      if (accepted.length && !matches) return { ...entry, group: 'review', detail: 'This field requires a different file type' };
      return { ...entry, group: 'ready', detail: doc.name, doc };
    }
    const saved = values[key];
    if (!saved) return { ...entry, group: 'review', detail: 'No saved answer for this field' };
    if (el.tagName === 'SELECT') {
      const options = Array.from(el.options, o => ({ text: o.text, value: o.value, disabled: o.matches(':disabled') }));
      const value = optionMatch(options, saved);
      if (value === null) return { ...entry, group: 'review', detail: 'No matching dropdown option' };
      return { ...entry, group: 'ready', detail: options.find(option => option.value === value && !option.disabled).text, value };
    }
    return { ...entry, group: 'ready', detail: saved, value: saved };
  }

  function context(profile, savedDocs, corrections) {
    const values = { ...profile.values, ...Object.fromEntries((profile.custom || []).map(f => [f.key, f.value])) };
    values.fullName = [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' ');
    const custom = (profile.custom || []).map(f => ({ key: f.key, label: f.label, aliases: (f.aliases || '').split(',').map(s => s.trim()).filter(Boolean) }));
    const candidates = [...fields, ...custom];
    return el => inspect(el, values, candidates, savedDocs, corrections);
  }

  function write(entry, result) {
    const { el, doc, value } = entry;
    try {
      if (doc) {
        const bytes = Uint8Array.from(atob(doc.data.split(',')[1]), c => c.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], doc.name, { type: doc.type, lastModified: doc.lastModified }));
        el.files = transfer.files;
      } else {
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      }
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      if (doc && el.files[0]?.name === doc.name) result.files++;
      else if (!doc && el.value === value) result.filled++;
      else result.failed++;
    } catch {
      result.failed++;
    }
  }

  function fill(profile, savedDocs = {}, root = document) {
    const analyze = context(profile, savedDocs, {});
    const result = { filled: 0, files: 0, skipped: 0, failed: 0 };
    for (const el of controls(root)) {
      const entry = analyze(el);
      if (entry?.group === 'ready') write(entry, result);
      if (entry?.group === 'answered') result.skipped++;
    }
    return result;
  }

  function scan(profile, metadata, corrections) {
    const analyze = context(profile, metadata, corrections);
    reviewed = new Map();
    for (const el of controls(document)) {
      const entry = analyze(el);
      if (!entry) continue;
      if (!fieldIds.has(el)) fieldIds.set(el, ++nextId);
      reviewed.set(fieldIds.get(el), entry);
    }
    reviewToken++;
    reviewUrl = location.href;
    const entries = Array.from(reviewed, ([id, entry]) => ({
      id, label: entry.label, group: entry.group, detail: entry.detail,
      correction: entry.correction, remembered: entry.remembered, attachment: entry.doc ? entry.key : null
    }));
    return { token: reviewToken, entries };
  }

  function fillSelected(token, ids, profile, savedDocs, corrections) {
    if (token !== reviewToken || location.href !== reviewUrl) return null;
    const analyze = context(profile, savedDocs, corrections);
    const result = { filled: 0, files: 0, skipped: 0, failed: 0 };
    for (const id of new Set(ids)) {
      const before = reviewed.get(id);
      if (!before || before.group !== 'ready' || !before.el.isConnected) {
        result.skipped++;
        continue;
      }
      const now = analyze(before.el);
      if (now?.group !== 'ready' || now.identity !== before.identity || now.key !== before.key || now.value !== before.value || now.detail !== before.detail ||
          (before.doc && (now.doc?.lastModified !== before.doc.lastModified || now.doc?.size !== before.doc.size || now.doc?.type !== before.doc.type))) {
        result.skipped++;
        continue;
      }
      write(now, result);
    }
    return result;
  }

  globalThis.FMD_FILL = fill;
  globalThis.FMD_REVIEW = { scan, fillSelected };
})();
