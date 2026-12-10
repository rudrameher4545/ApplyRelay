(function () {
  const origins = ['http://*/*', 'https://*/*'];
  function bindAllSites(input, report, changed = () => {}) {
    let busy = false;
    async function refresh() {
      const { autoAll = false } = await chrome.storage.local.get('autoAll');
      input.checked = autoAll; input.disabled = busy; changed(autoAll);
    }
    input.addEventListener('change', async () => {
      const enabled = input.checked;
      busy = true;
      input.disabled = true;
      try {
        if (enabled && !(await chrome.permissions.request({ origins }))) {
          report('Website access was not granted. All-websites autofill remains off.', true);
          await refresh(); return;
        }
        await chrome.storage.local.set({ autoAll: enabled });
        const result = await chrome.runtime.sendMessage({ type: 'syncSites' });
        if (!result?.ok) throw new Error(result?.error || 'Could not update automatic filling.');
        if (enabled) {
          const tabs = await chrome.tabs.query({});
          await Promise.allSettled(tabs.filter(tab => /^https?:\/\//.test(tab.url || '')).map(tab => chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['shared/schema.js', 'autofill/matcher.js', 'autofill/fill.js', 'autofill/auto.js'] })));
        }
        report(enabled ? 'Autofill enabled on all websites. Review filled details before submitting.' : 'All-websites autofill is off. Your individual site choices still apply.');
      } catch (e) {
        await chrome.storage.local.set({ autoAll: !enabled });
        await chrome.runtime.sendMessage({ type: 'syncSites' }).catch(() => {});
        report('Could not change all-websites autofill: ' + e.message, true);
      } finally { busy = false; await refresh(); }
    });
    function onStorage(changes, area) {
      if (!input.isConnected) { chrome.storage.onChanged.removeListener(onStorage); return; }
      if (area === 'local' && changes.autoAll) refresh().catch(e => report(e.message, true));
    }
    chrome.storage.onChanged.addListener(onStorage);
    refresh().catch(e => report(e.message, true));
  }
  globalThis.FMD_AUTOMATION = { bindAllSites };
})();
