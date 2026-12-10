import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

test('reminders schedule future tasks, notify overdue tasks once, and open the correct application', async () => {
  const source = await readFile(new URL('../extension/reminders.js', import.meta.url), 'utf8');
  const state = {
    reminderEnabled: true,
    applications: {
      late: { id: 'late', due: '2000-01-01', action: 'Follow up' },
      future: { id: 'future', due: '2090-01-01', action: 'Prepare' }
    }
  };
  const events = {};
  const notifications = [];
  let alarm, opened;
  const listen = key => ({ addListener(fn) { events[key] = fn; } });
  const chrome = {
    storage: { onChanged: listen('storage'), local: { get: async () => ({ ...state }), set: async changes => Object.assign(state, changes) } },
    alarms: { onAlarm: listen('alarm'), create: async (name, options) => { alarm = { name, ...options }; }, clear: async () => { alarm = null; } },
    runtime: { onStartup: listen('startup'), onInstalled: listen('installed'), getURL: path => 'chrome-extension://test/' + path },
    notifications: { onClicked: listen('click'), create: async id => notifications.push(id), clear: async () => {} },
    tabs: { create: async ({ url }) => { opened = url; } }
  };
  const context = vm.createContext({ chrome, URL, console });
  vm.runInContext(source, context);
  const settled = () => vm.runInContext('pending', context);
  await settled();
  assert.deepEqual(notifications, ['application:late']);
  assert.equal(alarm.when, new Date('2090-01-01T09:00:00').getTime());

  events.startup();
  await settled();
  assert.deepEqual(notifications, ['application:late']);
  events.click('application:late');
  assert.equal(opened, 'chrome-extension://test/applications.html?job=late');

  delete state.applications.future;
  events.storage({ applications: {} }, 'local');
  await settled();
  assert.equal(alarm, null);
});
