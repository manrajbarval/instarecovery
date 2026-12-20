import assert from 'node:assert/strict';
import test from 'node:test';
import { isRequestStatus, validateRequest } from './validation.js';

const validRequest = {
  platform: 'Instagram',
  username: ' @demo_user ',
  issue: 'Unable to Log In',
  fullName: 'Demo User',
  mobileNumber: '+919876543210',
  suspendedDate: '2025-03-10',
  followersRange: '1,001-10,000',
  verified: 'No',
  consent: true
};

test('validates and normalizes a supported request', () => {
  const result = validateRequest(validRequest);

  assert.deepEqual(result, {
    value: {
      platform: 'Instagram',
      username: 'demo_user',
      issue: 'Unable to Log In',
      fullName: 'Demo User',
      mobileNumber: '+919876543210',
      suspendedDate: '2025-03-10',
      followersRange: '1,001-10,000',
      verified: 'No'
    }
  });
});

test('does not pass through fields outside the request form', () => {
  const result = validateRequest({
    ...validRequest,
    password: 'should-not-be-saved',
    otp: '123456',
    utr: '123456789012'
  });

  assert.deepEqual(Object.keys(result.value).sort(), [
    'followersRange',
    'fullName',
    'issue',
    'mobileNumber',
    'platform',
    'suspendedDate',
    'username',
    'verified'
  ]);
});

test('rejects unsupported platforms and issues', () => {
  assert.match(validateRequest({
    ...validRequest,
    platform: 'Other'
  }).error, /platform/i);

  assert.match(validateRequest({
    ...validRequest,
    issue: 'Unknown issue'
  }).error, /issue/i);
});

test('requires valid account details and explicit consent', () => {
  assert.match(validateRequest({ ...validRequest, suspendedDate: '2025-02-31' }).error, /date/i);
  assert.match(validateRequest({ ...validRequest, followersRange: 'many' }).error, /follower/i);
  assert.match(validateRequest({ ...validRequest, consent: false }).error, /consent/i);
});

test('accepts only known request statuses', () => {
  assert.equal(isRequestStatus('In progress'), true);
  assert.equal(isRequestStatus('Paid'), false);
});
