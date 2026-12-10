(function () {
  if (globalThis.__fmdAuto) { globalThis.__fmdAuto(); return; }
  let timer, running = false, rerun = false;
  async function run() {
    if (running) { rerun = true; return; }
    running = true;
    try {
      const data = await chrome.runtime.sendMessage({ type: 'autoProfile' });
      if (data?.profile) await globalThis.FMD_FILL(data.profile, data.documents);
    } catch { /* The extension may have been reloaded. */ }
    finally { running = false; if (rerun) { rerun = false; schedule(); } }
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(run, 350); }
  globalThis.__fmdAuto = schedule;
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  run();
})();
