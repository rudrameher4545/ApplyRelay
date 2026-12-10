import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const helper = await readFile(new URL('../extension/shared/automation.js', import.meta.url), 'utf8');
const background = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
test('declining all-sites permission leaves global autofill off', async () => {
  const events = {}, reports = [], state = { autoAll: false };
  let writes = 0;
  const input = { checked: false, disabled: true, isConnected: true, addEventListener: (name, callback) => { events[name] = callback; } };
  const context = vm.createContext({ chrome: {
    storage: { local: { get: async () => state, set: async () => { writes++; } }, onChanged: { addListener() {} } },
    permissions: { request: async () => false }
  } });
  vm.runInContext(helper, context);
  context.FMD_AUTOMATION.bindAllSites(input, text => reports.push(text));
  await new Promise(resolve => setImmediate(resolve));
  input.checked = true;
  await events.change();
  assert.equal(input.checked, false); assert.equal(input.disabled, false); assert.equal(writes, 0);
  assert.match(reports[0], /not granted/);
});
test('revoked global access disables global mode and retains permitted individual sites', async () => {
  const state = { autoAll: true, sites: ['https://example.test'] };
  let registered;
  const context = vm.createContext({ console, chrome: {
    storage: { local: { setAccessLevel: async () => {}, get: async () => state, set: async data => Object.assign(state, data) } },
    runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener() {} } },
    permissions: { contains: async ({ origins }) => origins.length === 1, onRemoved: { addListener() {} } },
    scripting: {
      unregisterContentScripts: async () => { registered = undefined; },
      registerContentScripts: async scripts => {
        assert.equal(registered, undefined, 'registration must follow its own unregistration');
        registered = scripts;
      }
    }
  } });
  vm.runInContext(background, context);
  await vm.runInContext('Promise.all([syncSites(), syncSites()])', context);
  assert.equal(state.autoAll, false);
  assert.deepEqual(Array.from(registered[0].matches), ['https://example.test/*']);
});
