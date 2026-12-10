(function () {
  const field = (key, label, aliases = [], type = 'text') => ({ key, label, aliases, type });
  const groups = [
    { id: 'personal', title: 'Personal details', description: 'The essentials that introduce you.', fields: [
      field('firstName', 'First name', ['given name', 'fname'], 'text'), field('middleName', 'Middle name'),
      field('lastName', 'Last name', ['surname', 'family name', 'lname']), field('preferredName', 'Preferred name'),
      field('email', 'Email address', ['email', 'e mail'], 'email'), field('alternateEmail', 'Alternate email', ['secondary email'], 'email'),
      field('phone', 'Phone number', ['mobile', 'telephone', 'contact number', 'tel'], 'tel'),
      field('alternatePhone', 'Alternate phone', ['secondary phone'], 'tel'), field('dateOfBirth', 'Date of birth', ['dob', 'birth date', 'birthday'], 'date'),
      field('gender', 'Gender', ['sex']), field('pronouns', 'Pronouns'), field('nationality', 'Nationality', ['citizenship']), field('bio', 'Short bio', ['about me', 'about yourself', 'tell us about yourself', 'biography'], 'textarea')
    ]},
    { id: 'address', title: 'Address', description: 'From your street to your country.', fields: [
      field('address', 'Street address', ['address line 1', 'address1', 'street address', 'mailing address']), field('address2', 'Address line 2', ['apartment', 'suite', 'address2']),
      field('city', 'City', ['town']), field('district', 'District'), field('state', 'State', ['province', 'region']),
      field('postalCode', 'Postal code', ['zip', 'zip code', 'pincode', 'pin code']), field('country', 'Country', ['country of residence'])
    ]},
    { id: 'education', title: 'Education', description: 'Your degree, grades and academic history.', fields: [
      field('college', 'College name', ['college', 'collage', 'institution', 'institute name', 'school university']), field('university', 'University'),
      field('degree', 'Degree', ['qualification', 'education level']), field('major', 'Branch / major', ['major', 'branch', 'field of study', 'specialization', 'discipline']),
      field('startYear', 'Start year', ['admission year', 'enrollment year']), field('graduationYear', 'Graduation year', ['passing year', 'year of graduation', 'expected graduation']),
      field('currentYear', 'Current year of study', ['current year', 'year of study', 'academic year', 'which year']), field('semester', 'Current semester', ['semester']),
      field('cgpa', 'CGPA', ['gpa', 'cumulative gpa', 'grade point average']), field('gradingScale', 'Grading scale', ['gpa scale', 'maximum gpa']),
      field('percentage', 'Percentage', ['overall percentage']), field('tenthSchool', '10th school', ['secondary school']), field('tenthBoard', '10th board'),
      field('tenthYear', '10th passing year'), field('tenthPercentage', '10th percentage', ['class 10 percentage']),
      field('twelfthSchool', '12th school', ['higher secondary school']), field('twelfthBoard', '12th board'), field('twelfthYear', '12th passing year'), field('twelfthPercentage', '12th percentage', ['class 12 percentage'])
    ]},
    { id: 'career', title: 'Career & links', description: 'Your experience, work and next opportunity.', fields: [
      field('linkedin', 'LinkedIn URL', ['linkedin', 'linkedin profile'], 'url'), field('github', 'GitHub URL', ['github', 'github profile'], 'url'),
      field('portfolio', 'Portfolio URL', ['portfolio', 'personal website', 'website'], 'url'), field('skills', 'Skills', ['technical skills', 'skill set'], 'textarea'),
      field('languages', 'Languages', ['languages spoken']), field('company', 'Current company', ['employer', 'company name', 'organization']),
      field('jobTitle', 'Job title', ['current role', 'designation', 'position title']), field('experienceYears', 'Years of experience', ['total experience', 'work experience years']),
      field('experience', 'Experience summary', ['work experience', 'employment history'], 'textarea'), field('projects', 'Projects', ['project details'], 'textarea'),
      field('certifications', 'Certifications', [], 'textarea'), field('awards', 'Awards & achievements', ['achievements'], 'textarea'),
      field('preferredRole', 'Preferred role', ['desired role', 'position applied for']), field('preferredLocation', 'Preferred location', ['desired location']),
      field('availability', 'Available from', ['start date', 'earliest start date'], 'date'), field('noticePeriod', 'Notice period'),
      field('expectedSalary', 'Expected salary', ['salary expectation', 'expected ctc']), field('workAuthorization', 'Work authorization', ['authorized to work']),
      field('relocate', 'Willing to relocate', ['relocation']), field('careerObjective', 'Career objective', ['objective'], 'textarea'),
      field('coverLetterText', 'Cover letter text', ['cover letter', 'motivation letter'], 'textarea')
    ]}
  ];
  const documents = [
    field('resume', 'Resume', ['cv', 'curriculum vitae']), field('photo', 'Profile photo', ['photo', 'photograph', 'headshot', 'picture', 'image', 'avatar']),
    field('coverLetter', 'Cover letter', ['motivation letter']), field('transcript', 'Transcript', ['marksheet', 'grade sheet']),
    field('certificate', 'Certificate', ['certification document']), field('signature', 'Signature', ['sign'])
  ];
  globalThis.FMD_SCHEMA = { groups, fields: groups.flatMap(g => g.fields), documents };
})();
