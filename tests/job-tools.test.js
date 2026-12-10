import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRevisions, comparePosting, findDuplicate, readRevisions, readShortlist } from '../extension/shared/job-tools.js';

test('shortlist accepts Claude JSON and rejects unsupported posting links', () => {
  const input = 'Here is the shortlist.\n```json\n{"jobs":[{"role":"Intern","company":"Example","url":"https://example.test/jobs/12"}]}\n```';
  assert.deepEqual(readShortlist(input), [{
    role: 'Intern', company: 'Example', url: 'https://example.test/jobs/12', location: '', description: ''
  }]);
  assert.throws(() => readShortlist('{"jobs":[{"role":"Intern","company":"Example","url":"javascript:alert(1)"}]}'), /Posting 1.*HTTPS/);
});

test('duplicates ignore tracking parameters but preserve opening identifiers and locations', () => {
  const current = { role: 'Software Engineer', company: 'Example', location: 'Pune', url: 'https://example.test/jobs?id=123', stage: 'Applied', id: '1' };
  assert.deepEqual(findDuplicate({ ...current, id: undefined, url: 'https://example.test/jobs/?utm_source=a&id=123#apply' }, { a: current }), { item: current, exact: true });
  assert.deepEqual(findDuplicate({ ...current, id: undefined, url: 'https://jobs.test/swe' }, { a: current }), { item: current, exact: false });
  assert.equal(findDuplicate({ ...current, id: undefined, location: 'Mumbai', url: 'https://example.test/jobs?id=456' }, { a: current }), null);
  assert.equal(findDuplicate(current, { a: current }), null);
});

test('fit quotes posting evidence and distinguishes gaps and eligibility', () => {
  const fit = comparePosting('Required skills:\n- React\n- Kubernetes\n- Python and AWS\n- Must hold work authorization in India\nPreferred:\n- Rust', 'React, Python, Java');
  assert.deepEqual(fit.matches, [['React', 'React'], ['Python', 'Python and AWS']]);
  assert.deepEqual(fit.required, ['Kubernetes', 'Python and AWS']);
  assert.deepEqual(fit.eligibility, ['Must hold work authorization in India']);
});

test('résumé edits must reference exact source lines and apply only approved edits', () => {
  const resume = 'Skills\nBuilt a dashboard\nWrote tests';
  const edits = [{ line: 2, before: 'Built a dashboard', after: 'Built a project dashboard' }, { line: 3, before: 'Wrote tests', after: 'Created tests' }];
  assert.deepEqual(readRevisions(JSON.stringify({ edits }), resume), edits);
  assert.equal(applyRevisions(resume, [edits[1]]), 'Skills\nBuilt a dashboard\nCreated tests');
  assert.throws(() => readRevisions(JSON.stringify({ edits }), resume.replace('dashboard', 'site')), /quote it exactly/);
  assert.throws(() => readRevisions(JSON.stringify({ edits: [edits[0], edits[0]] }), resume), /unique/);
});
