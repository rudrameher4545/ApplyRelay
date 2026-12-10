export function postingUrl(value) {
  let url;
  try { url = new URL(value); }
  catch { throw new Error('Enter an HTTP or HTTPS posting link.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Enter an HTTP or HTTPS posting link.');
  }
  return url.href;
}

function text(value, limit, required = false) {
  if (typeof value !== 'string' || value.length > limit || required && !value.trim()) {
    throw new Error('A required value is missing or exceeds its character limit.');
  }
  return value.trim();
}

function json(input) {
  if (input.length > 200000) throw new Error('Keep the pasted response under 200,000 characters.');
  const block = input.match(/```(?:json)?\s*\n([\s\S]*?)\n\s*```/i);
  try { return JSON.parse(block ? block[1] : input); }
  catch { throw new Error('Paste valid JSON from Claude Code.'); }
}

export function readShortlist(input) {
  const { jobs } = json(input) || {};
  if (!Array.isArray(jobs) || !jobs.length || jobs.length > 30) {
    throw new Error('The JSON must contain a jobs array with 1–30 postings.');
  }
  return jobs.map((job, index) => {
    try {
      return {
        role: text(job.role, 150, true), company: text(job.company, 150, true),
        url: postingUrl(text(job.url, 4096, true)), location: text(job.location ?? '', 150),
        description: text(job.description ?? '', 12000)
      };
    } catch (error) {
      throw new Error(`Posting ${index + 1}. ${error.message}`);
    }
  });
}

function comparable(value) {
  return value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}+#.]+/gu, ' ').trim();
}

function urlKey(value) {
  const url = new URL(value);
  for (const key of Array.from(url.searchParams.keys())) {
    if (/^(utm_|fbclid$|gclid$|trackingId$|trk$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  const path = url.pathname.replace(/\/+$/, '');
  const fragment = /^#(?:apply|description|details)$/i.test(url.hash) ? '' : url.hash;
  return url.hostname.replace(/^www\./, '') + (url.port ? ':' + url.port : '') + path + url.search + fragment;
}

export function findDuplicate(job, existing) {
  const candidates = Object.values(existing).filter(item => !job.id || item.id !== job.id);
  const key = urlKey(job.url);
  const exact = candidates.find(item => urlKey(item.url) === key);
  if (exact) return { item: exact, exact: true };
  const role = comparable(job.role);
  const company = comparable(job.company);
  const location = comparable(job.location || '');
  const possible = candidates.find(item => comparable(item.role) === role && comparable(item.company) === company &&
    (!location || !item.location || comparable(item.location) === location));
  return possible ? { item: possible, exact: false } : null;
}

function containsSkill(line, skill) {
  const normalizedLine = ' ' + comparable(line).replace(/\.(?= |$)/g, '') + ' ';
  return normalizedLine.includes(' ' + comparable(skill).replace(/\.(?= |$)/g, '') + ' ');
}

export function comparePosting(description, savedSkills) {
  const skills = [...new Set(savedSkills.split(/[,;\n•]+/).map(skill => skill.trim().replace(/^[-*]\s+/, '')).filter(Boolean))];
  const matches = new Map();
  const required = [];
  const eligibility = [];
  let section = '';
  for (const raw of description.split(/\r?\n|(?<=[.!?])\s+(?=[A-Z])/)) {
    const line = raw.replace(/^\s*(?:[-*•]\s+)?/, '').trim();
    if (!line) continue;
    if (/^(?:(?:minimum|required|basic)\s+)?(?:qualifications|requirements|required skills|required qualifications|what you need)\s*:?$/i.test(line)) {
      section = 'required';
      continue;
    }
    if (/^(?:preferred(?: skills| qualifications)?|nice to have|bonus|responsibilities|benefits|about us)\s*:?$/i.test(line)) {
      section = 'other';
      continue;
    }
    const known = skills.filter(skill => containsSkill(line, skill));
    for (const skill of known) if (!matches.has(skill)) matches.set(skill, line);
    if (/\b(?:work authori[sz]ation|visa|sponsor(?:ship)?|citizen(?:ship)?|clearance|graduat(?:e|ion)|enroll(?:ed|ment)|years? of experience|degree|bachelor|master|on[- ]site|relocat(?:e|ion)|based in|must (?:live|reside))\b/i.test(line)) {
      eligibility.push(line);
    } else if (section === 'required' || /\b(?:required|must have|minimum|proficiency in|experience with)\b/i.test(line)) {
      // Keep the posting's wording so a partial skill match cannot imply eligibility.
      if (!known.length || /\b(?:and|or)\b|[,+/]/i.test(line)) required.push(line);
    }
  }
  return { matches: [...matches], required, eligibility };
}

export function readRevisions(input, resume) {
  const { edits } = json(input) || {};
  if (!Array.isArray(edits) || !edits.length || edits.length > 30) {
    throw new Error('The JSON must contain an edits array with 1–30 changes.');
  }
  const lines = resume.split(/\r?\n/);
  const used = new Set();
  return edits.map((edit, index) => {
    const { line, before, after } = edit || {};
    if (!Number.isInteger(line) || line < 1 || used.has(line) || lines[line - 1] !== before ||
        typeof before !== 'string' || !before.trim() || typeof after !== 'string' || !after.trim() ||
        after.length > 2000 || /[\r\n]/.test(after) || before === after) {
      throw new Error(`Edit ${index + 1} must reference a unique résumé line, quote it exactly, and provide one revised line.`);
    }
    used.add(line);
    return { line, before, after };
  });
}

export function applyRevisions(resume, approved) {
  const newline = resume.includes('\r\n') ? '\r\n' : '\n';
  const lines = resume.split(/\r?\n/);
  for (const edit of approved) lines[edit.line - 1] = edit.after;
  return lines.join(newline);
}
