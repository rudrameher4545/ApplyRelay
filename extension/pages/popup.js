const $ = id => document.getElementById(id);
let tab, origin, autoAll = false, reviewTarget, reviewToken, entries = [];
let busy = false;
const selection = new Map();
const scriptFiles = ['shared/schema.js', 'autofill/matcher.js', 'autofill/fill.js'];
const emptyProfile = { values: {}, custom: [] };
FMD_AUTOMATION.bindAllSites($('auto-all'), status, enabled => {
  autoAll = enabled;
  $('auto').disabled = enabled || !origin;
  if (origin) $('site').textContent = enabled ? 'All-websites mode is on' : new URL(origin).hostname;
});
function status(text, error = false) { $('status').textContent = text; $('status').classList.toggle('error', error); }
function openProfile(event) { event?.preventDefault(); chrome.runtime.openOptionsPage(); }
$('hunt').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('hunt.html') }));
$('edit').addEventListener('click', openProfile); $('brand').addEventListener('click', openProfile);
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function correctionKey() { return 'corrections:' + origin; }

async function reviewData() {
  const key = correctionKey();
  const data = await chrome.storage.local.get(['profile', 'documents', key]);
  return { profile: data.profile || emptyProfile, documents: data.documents || {}, corrections: data[key] || {} };
}

function updateFillButton() {
  const count = entries.filter(entry => entry.group === 'ready' && selection.get(entry.id)).length;
  $('fill-selected').disabled = busy || !count;
  $('fill-selected').textContent = count ? `Fill selected (${count})` : 'Fill selected';
}

function renderReview(profile) {
  const choices = [...FMD_SCHEMA.fields, ...(profile.custom || []), { key: 'fullName', label: 'Full name' }];
  const values = { ...profile.values, ...Object.fromEntries((profile.custom || []).map(field => [field.key, field.value])) };
  values.fullName = [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' ');
  const available = choices.filter(field => values[field.key]);
  const groups = ['ready', 'answered', 'review'];
  const names = ['Ready to fill', 'Already answered', 'Needs review'];
  const openGroup = $('review-groups').querySelector('details[open]')?.dataset.group || 'ready';
  $('review-groups').replaceChildren();
  for (const [index, group] of groups.entries()) {
    const items = entries.filter(entry => entry.group === group);
    const details = el('details', '', 'review-group');
    details.name = 'form-review';
    details.dataset.group = group;
    details.open = openGroup === group;
    details.append(el('summary', names[index] + ' (' + items.length + ')'));
    const rows = el('div', '', 'review-rows');
    if (!items.length) rows.append(el('p', 'No fields', 'review-row'));
    for (const entry of items) {
      const row = el('div', '', 'review-row');
      const title = el('strong', entry.label);
      const detail = el('span', entry.detail, 'review-detail');
      if (group === 'ready') {
        const checkbox = el('input');
        checkbox.type = 'checkbox';
        checkbox.checked = selection.get(entry.id);
        checkbox.addEventListener('change', () => { selection.set(entry.id, checkbox.checked); updateFillButton(); });
        const label = el('label', '', 'review-choice');
        label.append(checkbox, title);
        row.append(label, detail);
      } else {
        row.append(title, detail);
      }
      if (group === 'review' && entry.correction && available.length) {
        const controls = el('div', '', 'review-mapping');
        const select = el('select');
        select.setAttribute('aria-label', 'Saved answer for ' + entry.label);
        select.append(new Option('Choose saved answer', ''));
        for (const field of available) select.append(new Option(field.label, field.key));
        const save = el('button', 'Remember', 'text-button');
        save.type = 'button';
        save.disabled = true;
        select.addEventListener('change', () => { save.disabled = !select.value; });
        save.addEventListener('click', () => rememberCorrection(entry, select.value));
        controls.append(select, save);
        row.append(controls);
      }
      if (entry.remembered && group !== 'answered') {
        const forget = el('button', 'Forget mapping', 'text-button forget-mapping');
        forget.type = 'button';
        forget.addEventListener('click', () => rememberCorrection(entry, null));
        row.append(forget);
      }
      rows.append(row);
    }
    details.append(rows);
    $('review-groups').append(details);
  }
  $('review').hidden = false;
  document.body.classList.add('review-open');
  updateFillButton();
}

async function scan(useCurrentDocument = false) {
  const data = await reviewData();
  const previous = reviewTarget;
  if (!useCurrentDocument) {
    const [{ documentId }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: scriptFiles });
    reviewTarget = { tabId: tab.id, documentIds: [documentId] };
    if (previous?.documentIds[0] !== documentId) selection.clear();
  }
  const metadata = Object.fromEntries(Object.entries(data.documents).map(([key, { name, type, size, lastModified }]) => [key, { name, type, size, lastModified }]));
  const [{ result }] = await chrome.scripting.executeScript({
    target: reviewTarget,
    func: (expectedOrigin, p, files, rules) => location.origin === expectedOrigin ? globalThis.FMD_REVIEW.scan(p, files, rules) : null,
    args: [origin, data.profile, metadata, data.corrections]
  });
  if (!result) throw new Error('The tab changed');
  reviewToken = result.token;
  entries = result.entries;
  for (const entry of entries) {
    if (entry.group === 'ready' && !selection.has(entry.id)) selection.set(entry.id, true);
  }
  renderReview(data.profile);
}

function setBusy(value) {
  busy = value;
  $('fill').disabled = value || !origin;
  $('review-groups').inert = value;
  updateFillButton();
}

async function rememberCorrection(entry, field) {
  if (busy) return;
  setBusy(true);
  const key = correctionKey();
  try {
    // Confirm the original review is still on a live document before saving the rule.
    await chrome.scripting.executeScript({ target: reviewTarget, func: () => true });
    await navigator.locks.request(key, async () => {
      const data = await chrome.storage.local.get(key);
      const rules = data[key] || {};
      if (field) rules[entry.correction] = field;
      else delete rules[entry.correction];
      await chrome.storage.local.set({ [key]: rules });
    });
    await scan(true);
    status(field ? 'Correction saved for ' + new URL(origin).hostname + '.' : 'Correction removed.');
    const group = $('review-groups').querySelector(field ? '[data-group="ready"]' : '[data-group="review"]');
    group.open = true;
    group.querySelector('summary').focus();
  } catch {
    status('Could not refresh this correction. Reopen the review and try again.', true);
  } finally {
    setBusy(false);
  }
}

$('fill').addEventListener('click', async () => {
  setBusy(true);
  status('Scanning this page…');
  try {
    await scan();
    status(entries.length ? 'Review the selections, then fill the approved fields.' : 'No supported form fields found on this page.');
    $('review-groups').querySelector('summary')?.focus();
  } catch {
    $('review').hidden = true;
    document.body.classList.remove('review-open');
    status('This page could not be scanned. Reopen FillMyData on a regular website form.', true);
  } finally {
    setBusy(false);
  }
});

$('fill-selected').addEventListener('click', async () => {
  const chosen = entries.filter(entry => entry.group === 'ready' && selection.get(entry.id));
  const batches = new Map();
  for (const entry of chosen) {
    if (!batches.has(entry.attachment)) batches.set(entry.attachment, []);
    batches.get(entry.attachment).push(entry.id);
  }
  setBusy(true);
  const totals = { filled: 0, files: 0, skipped: 0, failed: 0 };
  try {
    const data = await reviewData();
    // Transfer only approved files, one saved document per injection.
    for (const [attachment, ids] of batches) {
      const files = attachment && data.documents[attachment] ? { [attachment]: data.documents[attachment] } : {};
      const [{ result }] = await chrome.scripting.executeScript({
        target: reviewTarget,
        func: (expectedOrigin, token, chosenIds, p, docs, rules) => location.origin === expectedOrigin ? globalThis.FMD_REVIEW.fillSelected(token, chosenIds, p, docs, rules) : null,
        args: [origin, reviewToken, ids, data.profile, files, data.corrections]
      });
      if (!result) throw new Error('The review expired');
      for (const key of Object.keys(totals)) totals[key] += result[key];
    }
    await scan(true);
    const needsReview = totals.skipped + totals.failed;
    status(fillSummary(totals) +
      (needsReview ? ` ${needsReview} ${needsReview === 1 ? 'selection needs' : 'selections need'} another look.` : ' Ready for your review.'));
  } catch {
    $('review').hidden = true;
    document.body.classList.remove('review-open');
    entries = [];
    status(fillSummary(totals) + ' The review expired. Scan again to continue.', true);
  } finally {
    setBusy(false);
  }
});

function fillSummary({ filled, files }) {
  return `Filled ${filled} ${filled === 1 ? 'field' : 'fields'} and attached ${files} ${files === 1 ? 'file' : 'files'}.`;
}

$('save-application').addEventListener('click', async () => {
  try {
    const workspace = new URL(chrome.runtime.getURL('applications.html'));
    workspace.searchParams.set('url', tab.url);
    await chrome.tabs.create({ url: workspace.href });
  } catch {
    status('Could not open the application tracker.', true);
  }
});
$('auto').addEventListener('change', async () => {
  const enabled = $('auto').checked;
  try {
    if (enabled && !(await chrome.permissions.request({ origins: [origin + '/*'] }))) { $('auto').checked = false; status('Site access was not granted. One-click filling is still available.'); return; }
    const { sites = [] } = await chrome.storage.local.get('sites');
    await chrome.storage.local.set({ sites: enabled ? [...new Set([...sites, origin])] : sites.filter(s => s !== origin) });
    if (!enabled && !autoAll) await chrome.permissions.remove({ origins: [origin + '/*'] });
    const result = await chrome.runtime.sendMessage({ type: 'syncSites' }); if (result?.error) throw new Error(result.error);
    if (enabled) await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['shared/schema.js', 'autofill/matcher.js', 'autofill/fill.js', 'autofill/auto.js'] });
    status(enabled ? 'Automatic filling enabled for this site, including newly added fields.' : 'Automatic filling disabled for this site.');
  } catch (e) { $('auto').checked = !enabled; status('Could not change site access: ' + e.message, true); }
});
(async () => {
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const data = await chrome.storage.local.get(['profile', 'sites', 'autoAll']);
    const profile = data.profile || emptyProfile;
    const name = [profile.values.firstName, profile.values.lastName].filter(Boolean).join(' ');
    $('name').textContent = name || 'Your profile'; $('summary').textContent = profile.values.email || 'Add your details to get started'; $('avatar').textContent = name ? name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase() : '↗';
    const url = new URL(tab.url); if (!['http:', 'https:'].includes(url.protocol)) throw new Error('restricted');
    $('fill').disabled = false; $('save-application').disabled = false;
    origin = url.origin; autoAll = data.autoAll || false; $('site').textContent = autoAll ? 'All-websites mode is on' : url.hostname; $('auto').disabled = autoAll; $('auto').checked = (data.sites || []).includes(origin);
  } catch { $('site').textContent = 'Open a regular website to enable'; $('fill').disabled = true; status('Open a form on a website, then click the extension.'); }
})();
