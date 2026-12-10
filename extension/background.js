const SCRIPT_FILES = ['shared/schema.js', 'autofill/matcher.js', 'autofill/fill.js', 'autofill/auto.js'];
async function protectStorage() { await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }); }
protectStorage().catch(console.error);
chrome.runtime.onInstalled.addListener(() => { protectStorage().catch(console.error); syncSites().catch(console.error); });
let siteSync = Promise.resolve();
function syncSites() {
  // Permission events and settings pages can request registration at the same time.
  const next = siteSync.then(updateSiteScripts);
  siteSync = next.catch(() => {});
  return next;
}
async function updateSiteScripts() {
  const { sites = [], autoAll = false } = await chrome.storage.local.get(['sites', 'autoAll']);
  const allOrigins = ['http://*/*', 'https://*/*'];
  const allGranted = await chrome.permissions.contains({ origins: allOrigins });
  if (autoAll && !allGranted) await chrome.storage.local.set({ autoAll: false });
  const permitted = autoAll && allGranted ? [...allOrigins] : [];
  if (!permitted.length) for (const origin of sites) if (await chrome.permissions.contains({ origins: [origin + '/*'] })) permitted.push(origin + '/*');
  await chrome.scripting.unregisterContentScripts();
  if (permitted.length) await chrome.scripting.registerContentScripts([{ id: 'fmd-auto', matches: permitted, js: SCRIPT_FILES, runAt: 'document_idle' }]);
}
chrome.runtime.onStartup.addListener(() => syncSites().catch(console.error));
chrome.permissions.onRemoved.addListener(() => syncSites().catch(console.error));
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type === 'syncSites' && sender.id === chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL(''))) {
    syncSites().then(() => reply({ ok: true })).catch(e => reply({ error: e.message }));
    return true;
  }
  if (message.type === 'autoProfile' && sender.tab && sender.frameId === 0) {
    (async () => {
      const { origin, protocol } = new URL(sender.url);
      if (!/^https?:$/.test(protocol)) return {};
      const { sites = [], autoAll = false, profile, documents = {} } = await chrome.storage.local.get(['sites', 'autoAll', 'profile', 'documents']);
      if ((!autoAll && !sites.includes(origin)) || !(await chrome.permissions.contains({ origins: [origin + '/*'] }))) return {};
      return { profile, documents };
    })().then(reply).catch(() => reply({}));
    return true;
  }
});
