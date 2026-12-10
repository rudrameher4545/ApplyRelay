import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/shared/schema.js';
import '../extension/autofill/matcher.js';
const { match, optionMatch } = globalThis.FMD_MATCHER;
const fields = globalThis.FMD_SCHEMA.fields;
test('labels, spelling variants, identifiers and autocomplete', () => {
  for (const [hint, key] of [['First Name *', 'firstName'], ['last_name', 'lastName'], ['collage', 'college'], ['Which year', 'currentYear'], ['Expected graduation year', 'graduationYear'], ['Your LinkedIn profile URL', 'linkedin'], ['Country of residence', 'country'], ['CGPA (out of 10)', 'cgpa'], ['Full name', 'fullName']]) assert.equal(match([hint], fields), key, hint);
  assert.equal(match(['opaque ID'], fields, 'section-a shipping given-name'), 'firstName');
  assert.equal(match(['Email address', 'firstName'], fields), 'email');
});
test('unrelated and specific questions must not use generic personal values', () => {
  for (const hint of ['Password', 'Confirm email', 'Emergency contact phone', 'Father first name', 'Previous company name', '11th percentage', 'Country of birth', 'Reference phone number']) assert.equal(match([hint], fields), null, hint);
  assert.equal(match(['Alternate email'], fields), 'alternateEmail');
  assert.equal(match(['Father first name', 'firstName'], fields), null);
  assert.equal(match(['Confirm email', 'email'], fields), null);
});
test('documents and custom aliases', () => {
  assert.equal(match(['Upload your CV'], FMD_SCHEMA.documents), 'resume');
  assert.equal(match(['Passport size photograph'], FMD_SCHEMA.documents), 'photo');
  assert.equal(match(['Roll number'], [{ key: 'custom_1', label: 'Student ID', aliases: ['roll number'] }]), 'custom_1');
});
test('dropdown matching avoids arbitrary and disabled options', () => {
  const options = [{ value: '', text: 'Select country' }, { value: 'IN', text: 'India' }, { value: 'ID', text: 'Indonesia' }, { value: 'US', text: 'United States', disabled: true }];
  assert.equal(optionMatch(options, 'India'), 'IN'); assert.equal(optionMatch(options, 'IN'), 'IN');
  assert.equal(optionMatch(options, 'Ind'), null); assert.equal(optionMatch(options, 'United States'), null);
});
