import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/pages/hunt-flow.js';

const hunt = globalThis.FMD_HUNT;
const preferences = {
  kind: 'internship', interests: 'Climate tech', skills: 'React, Python', roles: 'Frontend developer',
  country: 'IN', companyType: 'Startup', workMode: 'Remote', sources: ['careers', 'linkedin'], includeCareer: false
};

test('country selection covers ISO regions and resolves profile country names and codes', () => {
  assert.equal(hunt.countries.length, 250);
  assert.equal(new Set(hunt.countries.map(c => c.code)).size, 250);
  assert.equal(hunt.countryCode(' india '), 'IN');
  assert.equal(hunt.countryCode('us'), 'US');
  assert.equal(hunt.countryCode('United Kingdom'), 'GB');
  assert.equal(hunt.countryCode('Atlantis'), '');
});

test('hunt validates missing preferences and rejects unrecognized source values', () => {
  for (const key of ['interests', 'skills', 'roles', 'country', 'companyType', 'workMode', 'kind']) {
    assert.throws(() => hunt.buildPrompt({ ...preferences, [key]: '' }), Error, key);
  }
  assert.throws(() => hunt.buildPrompt({ ...preferences, sources: [] }), /source/);
  assert.throws(() => hunt.buildPrompt({ ...preferences, sources: ['__proto__'] }), /source/);
  assert.throws(() => hunt.buildPrompt({ ...preferences, interests: 'a'.repeat(5001) }), /5,000/);
  assert.throws(() => hunt.buildPrompt({ ...preferences, includeCareer: 'false' }), /career context/);
});

test('prompt uses the actual hunt constraints and distinguishes current skills from gaps', () => {
  const prompt = hunt.buildPrompt(preferences);
  const context = JSON.parse(prompt.split('workflow:\n')[1].split('\n\nAGENT FLOW')[0]);
  assert.deepEqual(context, {
    hunt: 'internship', interests: 'Climate tech', currentSkills: 'React, Python', targetRoles: 'Frontend developer',
    country: 'India', companyType: 'Startup', workArrangement: 'Remote', searchSources: ['Company career pages', 'LinkedIn Jobs']
  });
  assert.match(prompt, /job-search prompt for Claude Code/);
  assert.match(prompt, /If web access is unavailable, return tailored search queries/);
  assert.match(prompt, /A search snippet alone is insufficient/);
  assert.match(prompt, /skills I have not confirmed/);
  assert.match(prompt, /Remote does not mean worldwide/);
  assert.match(prompt, /Do not submit applications/);
  assert.match(prompt, /prioritize student \/ entry-level internships/);
  assert.equal(hunt.buildFlow(preferences)[1].title, 'Find internships');
  assert.equal(hunt.buildFlow({ ...preferences, kind: 'job', country: 'ANY', workMode: 'On-site' })[1].title, 'Find jobs');
  assert.match(hunt.buildPrompt({ ...preferences, kind: 'job', country: 'ANY', workMode: 'On-site' }), /"workArrangement": "On-site"/);
});

test('career context is opt-in and excludes personal details, custom answers and documents', () => {
  const profile = { email: 'private@example.test', phone: '1234567', dateOfBirth: '2000-01-01', degree: 'BSc', projects: 'Solar dashboard', resume: 'PRIVATE_FILE' };
  assert.doesNotMatch(hunt.buildPrompt(preferences, profile), /BSc|Solar dashboard|private@example|PRIVATE_FILE/);
  const prompt = hunt.buildPrompt({ ...preferences, includeCareer: true }, profile);
  assert.match(prompt, /BSc/); assert.match(prompt, /Solar dashboard/);
  assert.doesNotMatch(prompt, /private@example|1234567|2000-01-01|PRIVATE_FILE/);
  assert.deepEqual(hunt.careerContext(profile), { degree: 'BSc', projects: 'Solar dashboard' });

});

test('legacy preferences keep their filters with the Claude Code handoff', () => {
  const legacy = { ...preferences, connector: 'muse' };
  assert.deepEqual(hunt.validate(legacy), preferences);
  assert.equal(hunt.buildPrompt(legacy), hunt.buildPrompt(preferences));
});
