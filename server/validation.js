export const requestStatuses = ['Needs review', 'In progress', 'Resolved'];

const issuesByPlatform = {
  Instagram: [
    'Disabled Account',
    'Suspended Account',
    'Blocked / Restricted Account',
    'Deleted Account',
    'Hacked Account',
    'Locked Account',
    'Temporarily Deactivated Account',
    'Unable to Log In',
    'Other Account Issue'
  ],
  Facebook: [
    'Disabled Account',
    'Suspended Account',
    'Blocked / Restricted Account',
    'Deleted Account',
    'Hacked Account',
    'Locked Account',
    'Deactivated Account',
    'Unable to Log In',
    'Other Account Issue'
  ]
};

const followerRanges = [
  '0-1,000',
  '1,001-10,000',
  '10,001-50,000',
  '50,001-100,000',
  '100,000+'
];

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Request data is required.' };
  }

  const { platform } = input;
  const username = typeof input.username === 'string'
    ? input.username.trim().replace(/^@/, '')
    : '';
  const issue = typeof input.issue === 'string' ? input.issue.trim() : '';
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  const suspendedDate = input.suspendedDate;
  const followersRange = input.followersRange;
  const verified = input.verified;
  const mobileNumber = typeof input.mobileNumber === 'string'
    ? input.mobileNumber.trim().replace(/[^\d+]/g, '')
    : '';

  if (!Object.hasOwn(issuesByPlatform, platform)) {
    return { error: 'Choose a supported platform.' };
  }
  if (username.length < 3 || username.length > 50 || /[\u0000-\u001f]/.test(username)) {
    return { error: 'Enter a valid username.' };
  }
  if (!issuesByPlatform[platform].includes(issue)) {
    return { error: 'Choose a valid issue for the selected platform.' };
  }
  if (fullName.length < 2 || fullName.length > 100 || /[\u0000-\u001f]/.test(fullName)) {
    return { error: 'Enter a valid full name.' };
  }
  if (!isValidDate(suspendedDate) || suspendedDate > new Date().toISOString().slice(0, 10)) {
    return { error: 'Enter a valid account suspension date.' };
  }
  if (!followerRanges.includes(followersRange)) {
    return { error: 'Choose a valid follower range.' };
  }
  if (verified !== 'Yes' && verified !== 'No') {
    return { error: 'Select whether the account had a verified badge.' };
  }
  if (!/^\+?\d{8,15}$/.test(mobileNumber)) {
    return { error: 'Enter a valid mobile number with country code.' };
  }
  if (input.consent !== true) {
    return { error: 'Consent is required to submit these details.' };
  }

  return {
    value: {
      platform,
      username,
      issue,
      fullName,
      suspendedDate,
      followersRange,
      verified,
      mobileNumber
    }
  };
}

export function isRequestStatus(value) {
  return requestStatuses.includes(value);
}
