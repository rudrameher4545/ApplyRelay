(function () {
  const normalize = value => String(value || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\blinked in\b/g, 'linkedin').replace(/\bgit hub\b/g, 'github');
  const autocomplete = { 'given-name': 'firstName', 'additional-name': 'middleName', 'family-name': 'lastName', name: 'fullName', email: 'email', tel: 'phone', 'tel-national': 'phone', 'street-address': 'address', 'address-line1': 'address', 'address-line2': 'address2', 'address-level2': 'city', 'address-level1': 'state', 'postal-code': 'postalCode', country: 'country', 'country-name': 'country', bday: 'dateOfBirth', organization: 'company', 'organization-title': 'jobTitle', url: 'portfolio', sex: 'gender' };
  function match(hints, fields, auto = '') {
    const autoKey = autocomplete[auto.split(/\s+/).at(-1)];
    if (autoKey) return autoKey;
    const candidates = fields.map(f => ({ key: f.key, names: [f.key, f.label, ...(f.aliases || [])].map(normalize) }));
    // Labels take precedence over opaque IDs and framework-generated field names.
    for (const hint of hints.map(normalize).filter(Boolean)) {
      if (['name', 'full name', 'your name', 'applicant name', 'candidate name'].includes(hint)) return 'fullName';
      const exact = candidates.filter(f => f.names.includes(hint));
      if (exact.length === 1) return exact[0].key;
      const qualifier = hint.match(/\b(alternate|secondary|emergency|guardian|parent|father|mother|reference|confirm|previous|birth|billing)\b/)?.[0];
      const scored = candidates.map(f => ({ key: f.key, score: Math.max(0, ...f.names.filter(n => n.length >= 2 && (` ${hint} `).includes(` ${n} `)).map(n => n.length)) })).filter(f => f.score).sort((a, b) => b.score - a.score);
      if (scored.length && (!scored[1] || scored[0].score > scored[1].score)) {
        const winner = scored[0];
        // Never collapse an unsaved specific answer into a generic field.
        if (qualifier && !candidates.find(f => f.key === winner.key).names.some(n => n.split(' ').includes(qualifier))) return null;
        if (/\b(10th|11th|12th|tenth|twelfth|class (10|11|12)|grade (10|11|12))\b/.test(hint) && !/tenth|twelfth/.test(winner.key)) continue;
        return winner.key;
      }
      if (qualifier) return null;
    }
    return null;
  }
  function optionMatch(options, value) {
    const wanted = normalize(value);
    const enabled = options.filter(o => !o.disabled && o.value !== '');
    const exact = enabled.find(o => normalize(o.value) === wanted || normalize(o.text) === wanted);
    if (exact) return exact.value;
    // Only unambiguous full prefixes support labels such as “India (+91)”.
    const expanded = enabled.filter(o => normalize(o.text).startsWith(wanted + ' '));
    return wanted && expanded.length === 1 ? expanded[0].value : null;
  }
  globalThis.FMD_MATCHER = { normalize, match, optionMatch };
})();
