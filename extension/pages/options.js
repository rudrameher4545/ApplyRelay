const $ = id => document.getElementById(id);
const { groups, documents: documentFields } = FMD_SCHEMA;
let profile = { values: {}, custom: [] }, documents = {}, sites = [], autoAll = false, currentSection = 'personal', dirty = false;
const tabs = [...groups, { id: 'documents', title: 'Documents', description: 'Keep your resume, photo and supporting files ready.' }, { id: 'custom', title: 'Custom fields', description: 'Save the answers that are unique to you.' }, { id: 'settings', title: 'Preferences', description: 'Manage automatic filling, backups and your data.' }];
function element(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; }
function message(text, error = false) { $('save-status').textContent = text; $('save-status').classList.toggle('error', error); }
function markDirty() { dirty = true; message('Unsaved changes'); }
function switchSection(id) {
  currentSection = id;
  for (const tab of tabs) { $(tab.id + '-section').hidden = tab.id !== id; $(tab.id + '-nav').classList.toggle('active', tab.id === id); $(tab.id + '-nav').setAttribute('aria-current', tab.id === id ? 'page' : 'false'); }
  const tab = tabs.find(t => t.id === id);
  $('section-title').textContent = tab.title; $('section-description').textContent = tab.description;
  $('section-number').textContent = String(tabs.indexOf(tab) + 1).padStart(2, '0') + ' / YOUR PROFILE';
}
function renderFields() {
  tabs.forEach((tab, index) => {
    const button = element('button', 'nav-item'); button.type = 'button'; button.id = tab.id + '-nav';
    button.append(element('span', 'nav-index', String(index + 1).padStart(2, '0')), element('span', '', tab.title));
    button.addEventListener('click', () => switchSection(tab.id)); $('navigation').append(button);
    const section = element('section', tab.fields ? 'fields-grid' : ''); section.id = tab.id + '-section'; section.setAttribute('aria-label', tab.title); $('sections').append(section);
    for (const f of tab.fields || []) {
      const label = element('label', 'field' + (f.type === 'textarea' ? ' wide' : ''), f.label);
      const input = element(f.type === 'textarea' ? 'textarea' : 'input'); input.name = f.key; input.id = f.key;
      if (f.type !== 'textarea') input.type = f.type;
      input.value = profile.values[f.key] || ''; input.placeholder = f.key === 'cgpa' ? 'e.g. 8.4' : f.key === 'gradingScale' ? 'e.g. 10' : f.type === 'textarea' ? 'Write a little about yourself…' : f.type === 'date' ? '' : 'Add ' + f.label.toLowerCase();
      input.addEventListener('input', markDirty); label.append(input); section.append(label);
    }
  });
  const hunt = element('a', 'nav-item workspace-hunt-link', 'Opportunity hunt ↗'); hunt.href = 'hunt.html';
  const applications = element('a', 'nav-item workspace-hunt-link', 'Application tracker'); applications.href = 'applications.html';
  $('navigation').append(hunt, applications);
}
function renderDocuments() {
  const section = $('documents-section'); section.replaceChildren();
  section.append(element('div', 'note', 'Documents stay in this browser. Matching file fields can be filled automatically. Maximum 10 MB per file.'));
  const grid = element('div', 'document-grid'); section.append(grid);
  for (const f of documentFields) {
    const card = element('div', 'document-card'), doc = documents[f.key];
    const icon = element('div', 'file-icon', f.key === 'photo' ? '◉' : '↥');
    if (doc && f.key === 'photo' && ['image/png', 'image/jpeg', 'image/webp'].includes(doc.type)) { const img = element('img'); img.src = doc.data; img.alt = 'Saved profile photo'; icon.replaceChildren(img); }
    card.append(icon, element('h3', '', f.label), element('p', 'file-name', doc ? doc.name : 'No file added yet'));
    const label = element('label', 'button secondary upload-button', doc ? 'Replace file' : 'Choose file');
    const input = element('input', 'visually-hidden'); input.type = 'file'; input.setAttribute('aria-label', 'Upload ' + f.label); input.accept = ['photo', 'signature'].includes(f.key) ? 'image/png,image/jpeg,image/webp' : '.pdf,.doc,.docx,.png,.jpg,.jpeg,.txt'; label.append(input);
    input.addEventListener('change', async () => {
      const file = input.files[0]; if (!file) return;
      if (file.size > 10 * 1024 * 1024) { message('Choose a file smaller than 10 MB.', true); input.value = ''; return; }
      try {
        const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Could not read this file.')); reader.readAsDataURL(file); });
        const next = { ...documents, [f.key]: { name: file.name, type: file.type || 'application/octet-stream', size: file.size, lastModified: file.lastModified, data } };
        await chrome.storage.local.set({ documents: next }); documents = next; renderDocuments(); updateStats(); message(dirty ? 'File saved. Profile has unsaved changes.' : 'File saved on this device.');
      } catch (e) { message(e.message, true); }
    });
    card.append(label);
    if (doc) { const remove = element('button', 'text-button danger', 'Remove'); remove.type = 'button'; remove.addEventListener('click', async () => { const next = { ...documents }; delete next[f.key]; try { await chrome.storage.local.set({ documents: next }); documents = next; renderDocuments(); updateStats(); } catch (e) { message(e.message, true); } }); card.append(remove); }
    grid.append(card);
  }
}
function addCustomRow(data = {}) {
  const row = element('div', 'custom-row'); row.dataset.key = data.key || 'custom_' + crypto.randomUUID();
  [['label', 'Field label', 'e.g. Student ID'], ['value', 'Your answer', 'e.g. STU2026'], ['aliases', 'Other labels (comma separated)', 'e.g. enrollment number, roll number']].forEach(([name, title, placeholder]) => {
    const label = element('label', 'field', title), input = element('input'); input.dataset.prop = name; input.value = data[name] || ''; input.placeholder = placeholder; input.addEventListener('input', markDirty); label.append(input); row.append(label);
  });
  const remove = element('button', 'text-button danger', 'Remove'); remove.type = 'button'; remove.addEventListener('click', () => { row.remove(); markDirty(); }); row.append(remove); $('custom-rows').append(row);
}
function renderCustom() {
  $('custom-section').append(element('div', 'note', 'Use the label that appears on the form. Add alternate labels to help recognize the same question elsewhere.'));
  const rows = element('div'); rows.id = 'custom-rows'; $('custom-section').append(rows);
  profile.custom.forEach(addCustomRow);
  const add = element('button', 'button secondary', '+ Add custom field'); add.type = 'button'; add.addEventListener('click', () => { addCustomRow(); markDirty(); }); $('custom-section').append(add);
}
function renderSettings() {
  const section = $('settings-section'); section.replaceChildren();
  section.append(element('h3', '', 'Automatic filling'));
  const allLabel = element('label', 'auto-setting');
  const allText = element('div'); allText.append(element('strong', '', 'Autofill on all websites'), element('small', '', 'Automatically share matching details and files with forms on any website.'));
  const allInput = element('input'); allInput.id = 'auto-all'; allInput.type = 'checkbox'; allInput.setAttribute('role', 'switch'); allInput.disabled = true;
  allLabel.append(allText, allInput, element('span', 'toggle')); section.append(allLabel);
  FMD_AUTOMATION.bindAllSites(allInput, message, enabled => { autoAll = enabled; section.querySelectorAll('.site-row button').forEach(button => { button.disabled = enabled; }); });
  section.append(element('p', 'muted', 'Enable automatic filling from the extension popup on a website. Only empty fields are filled. Forms are never submitted.'));
  section.append(element('p', 'muted', 'Individual site choices are used when all-websites autofill is off. Turning off a switch stops filling; website permissions can also be revoked in browser extension settings.'));
  if (!sites.length) section.append(element('div', 'note', 'No sites enabled yet. Open a form and choose “Autofill on this site” in the extension.'));
  sites.forEach(origin => { const row = element('div', 'site-row'); row.append(element('span', '', origin)); const remove = element('button', 'text-button danger', 'Disable'); remove.type = 'button'; remove.disabled = autoAll; remove.addEventListener('click', async () => { try { const next = sites.filter(s => s !== origin); await chrome.storage.local.set({ sites: next }); await chrome.permissions.remove({ origins: [origin + '/*'] }); const response = await chrome.runtime.sendMessage({ type: 'syncSites' }); if (response?.error) throw new Error(response.error); sites = next; renderSettings(); } catch (e) { message(e.message, true); } }); row.append(remove); section.append(row); });
  section.append(element('h3', 'settings-title', 'Backup & restore'), element('p', 'muted', 'Backups include your personal details and documents as a readable JSON file. Keep them somewhere private.'));
  const exportButton = element('button', 'button secondary', 'Export backup'); exportButton.type = 'button'; exportButton.addEventListener('click', async () => {
    try {
      const { huntPreferences } = await chrome.storage.local.get('huntPreferences');
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, profile, documents, huntPreferences }, null, 2)], { type: 'application/json' })); const a = element('a'); a.href = url; a.download = 'fillmydata-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); message(dirty ? 'Exported saved data. Save your changes to include them.' : 'Backup exported.');
    } catch (e) { message('Export failed: ' + e.message, true); }
  });
  const importLabel = element('label', 'button secondary', 'Import backup'); const importInput = element('input', 'visually-hidden'); importInput.type = 'file'; importInput.accept = '.json'; importInput.setAttribute('aria-label', 'Import backup'); importLabel.append(importInput);
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0]; if (!file) return;
    try {
      if (file.size > 90 * 1024 * 1024) throw new Error('Backup is too large.');
      const data = JSON.parse(await file.text()); const huntPreferences = validateBackup(data);
      if (!confirm('Replace your saved profile, documents and hunt preferences with this backup?')) return;
      await chrome.storage.local.set({ profile: data.profile, documents: data.documents, huntPreferences }); location.reload();
    } catch (e) { message('Import failed: ' + e.message, true); } finally { importInput.value = ''; }
  });
  const actions = element('div', 'settings-actions'); actions.append(exportButton, importLabel); section.append(actions);
  section.append(element('h3', 'settings-title', 'Clear this browser'), element('p', 'muted', 'Permanently remove your saved details, documents and enabled sites.'));
  const clear = element('button', 'button destructive', 'Delete all saved data'); clear.type = 'button'; clear.addEventListener('click', async () => {
    if (!confirm('Delete all FillMyData details and files from this browser? This cannot be undone.')) return;
    try { await chrome.storage.local.clear(); await chrome.scripting.unregisterContentScripts(); const permissions = await chrome.permissions.getAll(); if (permissions.origins?.length) await chrome.permissions.remove({ origins: permissions.origins }); location.reload(); } catch (e) { message(e.message, true); }
  }); section.append(clear);
}
function validateBackup(data) {
  if (data.version !== 1 || !data.profile || !data.profile.values || typeof data.profile.values !== 'object' || Array.isArray(data.profile.values) || !Array.isArray(data.profile.custom) || !data.documents || typeof data.documents !== 'object' || Array.isArray(data.documents)) throw new Error('Not a FillMyData backup.');
  const known = new Set(FMD_SCHEMA.fields.map(f => f.key));
  const huntPreferences = data.huntPreferences == null ? null : FMD_HUNT.validate(data.huntPreferences);
  for (const [key, value] of Object.entries(data.profile.values)) if (!known.has(key) || typeof value !== 'string' || value.length > 50000) throw new Error('Invalid profile field.');
  const keys = new Set();
  for (const f of data.profile.custom) { if (!f || typeof f.key !== 'string' || !/^custom_[a-z0-9-]+$/i.test(f.key) || keys.has(f.key) || typeof f.label !== 'string' || !f.label.trim() || typeof f.value !== 'string' || typeof f.aliases !== 'string') throw new Error('Invalid custom field.'); keys.add(f.key); }
  for (const [key, doc] of Object.entries(data.documents)) if (!documentFields.some(f => f.key === key) || !doc || typeof doc.name !== 'string' || typeof doc.type !== 'string' || typeof doc.data !== 'string' || !/^data:[^,]*;base64,[a-z0-9+/]*={0,2}$/i.test(doc.data) || doc.data.length > 14 * 1024 * 1024 || typeof doc.size !== 'number' || doc.size > 10 * 1024 * 1024) throw new Error('Invalid document.');
  return huntPreferences;
}
function updateStats() {
  const count = Object.values(profile.values).filter(v => v?.trim()).length + profile.custom.filter(f => f.value.trim()).length;
  const essentials = ['firstName', 'lastName', 'email', 'phone', 'city', 'state', 'country', 'college', 'degree', 'graduationYear'];
  const percent = Math.round(essentials.filter(k => profile.values[k]?.trim()).length / essentials.length * 100);
  $('completion').textContent = percent + '%'; $('progress').style.width = percent + '%';
  $('detail-count').replaceChildren(document.createTextNode(count + ' '), element('small', '', 'fields'));
  $('document-count').replaceChildren(document.createTextNode(Object.keys(documents).length + ' '), element('small', '', 'files'));
  $('profile-name').textContent = [profile.values.firstName, profile.values.lastName].filter(Boolean).join(' ') || 'Your profile';
  $('profile-summary').textContent = profile.values.email || 'Let’s make it yours';
  $('avatar').textContent = ((profile.values.firstName || '').charAt(0) + (profile.values.lastName || '').charAt(0)).toUpperCase() || '↗';
}
$('profile-form').addEventListener('submit', async event => {
  event.preventDefault();
  const values = Object.fromEntries(FMD_SCHEMA.fields.map(f => [f.key, $(f.key).value.trim()]));
  const custom = [...document.querySelectorAll('.custom-row')].map(row => ({ key: row.dataset.key, ...Object.fromEntries([...row.querySelectorAll('input')].map(input => [input.dataset.prop, input.value.trim()])) }));
  if (custom.some(f => !f.label)) { switchSection('custom'); message('Give each custom field a label before saving.', true); return; }
  const next = { values, custom };
  try { await chrome.storage.local.set({ profile: next }); profile = next; dirty = false; updateStats(); message('Saved. You’re ready for your next form.'); } catch (e) { message('Could not save: ' + e.message, true); }
});
window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
(async () => {
  try { const data = await chrome.storage.local.get(['profile', 'documents', 'sites', 'autoAll']); profile = data.profile || profile; documents = data.documents || {}; sites = data.sites || []; autoAll = data.autoAll || false; renderFields(); renderDocuments(); renderCustom(); renderSettings(); updateStats(); switchSection('personal'); }
  catch (e) { message('Could not load profile: ' + e.message, true); }
})();
