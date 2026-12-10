const $ = id => document.getElementById(id);
const { countries, companyTypes, workModes, sources } = FMD_HUNT;
let kind, profile = {}, saved = {};
function status(text, error = false) {
  const message = $('hunt-result').hidden ? $('hunt-status') : $('handoff-status');
  message.textContent = text;
  message.classList.toggle('error', error);
}
function fillSelect(id, items) { items.forEach(item => $(id).append(new Option(item, item))); }
function renderCountries() {
  const selected = $('hunt-country').value;
  const query = $('country-search').value.trim().toLowerCase();
  const matches = countries.filter(c => c.name.toLowerCase().includes(query) || c.code.toLowerCase().includes(query));
  $('hunt-country').replaceChildren(new Option('Choose a country', ''));
  // Keep an existing choice while the user searches for a replacement.
  const visible = [...matches];
  if (selected && !matches.some(c => c.code === selected)) visible.unshift(countries.find(c => c.code === selected));
  visible.forEach(c => $('hunt-country').append(new Option(c.name, c.code)));
  $('hunt-country').value = selected;
  $('country-results').textContent = matches.length ? `${matches.length} countries available` : 'No matching countries. Try a different name or country code.';
}
function preferences() {
  return {
    kind, interests: $('hunt-interests').value.trim(), skills: $('hunt-skills').value.trim(), roles: $('hunt-roles').value.trim(),
    country: $('hunt-country').value, companyType: $('hunt-company').value, workMode: $('hunt-work-mode').value,
    sources: [...document.querySelectorAll('[name=source]:checked')].map(input => input.value), includeCareer: $('include-career').checked
  };
}
function showSetup(nextKind) {
  kind = nextKind;
  document.querySelectorAll('[data-kind]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.kind === kind)));
  $('setup-title').textContent = kind === 'internship' ? 'Your internship, your way.' : 'Your next role, your way.';
  $('hunt-form').hidden = false; $('hunt-result').hidden = true;
  $('handoff-status').textContent = '';
  status('Tell us what you’re looking for, then build your agent flow.');
  $('setup-title').focus();
}
document.querySelectorAll('[data-kind]').forEach(button => button.addEventListener('click', () => showSetup(button.dataset.kind)));
$('edit-hunt').addEventListener('click', () => showSetup(kind));
$('country-search').addEventListener('input', renderCountries);
$('include-career').addEventListener('change', () => { $('career-context').hidden = !$('include-career').checked; });
$('hunt-form').addEventListener('submit', async event => {
  event.preventDefault();
  $('build-flow').disabled = true;
  try {
    const p = FMD_HUNT.validate(preferences());
    const flow = FMD_HUNT.buildFlow(p);
    const prompt = FMD_HUNT.buildPrompt(p, profile);
    await chrome.storage.local.set({ huntPreferences: p });
    $('flow-steps').replaceChildren();
    flow.forEach(step => {
      const li = document.createElement('li'), body = document.createElement('div'), title = document.createElement('strong'), detail = document.createElement('p');
      title.textContent = step.title; detail.textContent = step.detail; body.append(title, detail); li.append(body); $('flow-steps').append(li);
    });
    $('hunt-prompt').value = prompt;
    $('flow-summary').textContent = `${p.kind === 'internship' ? 'Internship' : 'Job'} hunt · ${countries.find(c => c.code === p.country).name} · ${p.workMode} · ${p.companyType}`;
    $('hunt-form').hidden = true; $('hunt-result').hidden = false;
    $('hunt-status').textContent = '';
    status('Your prompt is ready to copy or download for Claude Code.');
    $('flow-title').focus();
  } catch (e) { status('Could not build your flow: ' + e.message, true); }
  finally { $('build-flow').disabled = false; }
});
$('copy-prompt').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('hunt-prompt').value);
    status('Prompt copied. Run claude in your terminal and paste it into the Claude Code session.');
  } catch {
    $('hunt-prompt').focus();
    $('hunt-prompt').select();
    status('Clipboard access was unavailable. Copy the selected prompt manually or download it.', true);
  }
});
$('download-prompt').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([$('hunt-prompt').value], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'fillmydata-claude-code-hunt.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status('Prompt downloaded. Paste its contents into Claude Code.');
});
(async () => {
  try {
    const data = await chrome.storage.local.get(['profile', 'huntPreferences']); profile = data.profile?.values || {}; saved = data.huntPreferences || {};
    fillSelect('hunt-company', companyTypes); fillSelect('hunt-work-mode', workModes); renderCountries();
    $('hunt-interests').value = saved.interests ?? profile.careerObjective ?? '';
    $('hunt-skills').value = saved.skills ?? profile.skills ?? '';
    $('hunt-roles').value = saved.roles ?? profile.preferredRole ?? '';
    $('hunt-country').value = saved.country ?? FMD_HUNT.countryCode(profile.country || '');
    $('hunt-company').value = saved.companyType || ''; $('hunt-work-mode').value = saved.workMode || '';
    for (const [id, name] of Object.entries(sources)) {
      const label = document.createElement('label'), input = document.createElement('input'); label.className = 'check-option'; input.type = 'checkbox'; input.name = 'source'; input.value = id;
      input.checked = Array.isArray(saved.sources) ? saved.sources.includes(id) : true;
      label.append(input, document.createTextNode(name)); $('hunt-sources').append(label);
    }
    $('include-career').checked = saved.includeCareer === true; $('career-context').hidden = !$('include-career').checked;
    const context = FMD_HUNT.careerContext(profile);
    $('career-preview').textContent = Object.keys(context).length ? JSON.stringify(context, null, 2) : 'No saved career context yet. Add it under Career & links in your profile.';
  } catch (e) { status('Could not load hunt preferences: ' + e.message, true); document.querySelectorAll('[data-kind]').forEach(button => { button.disabled = true; }); }
})();
