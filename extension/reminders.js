const alarmName = 'application-reminders';
const notificationPrefix = 'application:';
let pending = Promise.resolve();

function schedule() {
  pending = pending.then(checkReminders).catch(console.error);
}

async function checkReminders() {
  const { reminderEnabled, applications = {}, deliveredReminders = {} } =
    await chrome.storage.local.get(['reminderEnabled', 'applications', 'deliveredReminders']);
  if (!reminderEnabled) {
    await chrome.alarms.clear(alarmName);
    return;
  }

  const now = Date.now();
  const jobs = Object.values(applications).filter(job => job.due);
  const delivered = {};
  let next = Infinity;
  let count = 0;
  for (const job of jobs) {
    const when = new Date(job.due + 'T09:00:00').getTime();
    if (!Number.isFinite(when)) continue;
    const task = JSON.stringify([job.due, job.action]);
    if (deliveredReminders[job.id] === task) {
      delivered[job.id] = task;
    } else if (when > now) {
      next = Math.min(next, when);
    } else if (count === 5) {
      next = Math.min(next, now + 60000);
    } else {
      count++;
      try {
        await chrome.notifications.create(notificationPrefix + job.id, {
          type: 'basic', iconUrl: 'icons/128.png', title: 'Application follow-up',
          message: 'A saved application has a task due. Open the tracker to review it.'
        });
        delivered[job.id] = task;
      } catch {
        next = Math.min(next, now + 15 * 60000);
      }
    }
  }
  if (JSON.stringify(delivered) !== JSON.stringify(deliveredReminders)) {
    await chrome.storage.local.set({ deliveredReminders: delivered });
  }
  if (Number.isFinite(next)) await chrome.alarms.create(alarmName, { when: next });
  else await chrome.alarms.clear(alarmName);
}

chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) schedule(); });
chrome.runtime.onStartup.addListener(schedule);
chrome.runtime.onInstalled.addListener(schedule);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.applications || changes.reminderEnabled)) schedule();
});
chrome.notifications.onClicked.addListener(id => {
  if (!id.startsWith(notificationPrefix)) return;
  const url = new URL(chrome.runtime.getURL('applications.html'));
  url.searchParams.set('job', id.slice(notificationPrefix.length));
  chrome.tabs.create({ url: url.href }).catch(console.error);
  chrome.notifications.clear(id).catch(console.error);
});
schedule();
