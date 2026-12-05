import { describe, expect, it } from 'vitest';
import { isOuEmail, isVerifiedOuUser } from './auth';

describe('OU account eligibility', () => {
  it.each(['person@ou.edu', ' PERSON@OU.EDU '])('accepts %s', (email) => {
    expect(isOuEmail(email)).toBe(true);
  });
  it.each([
    'person@gmail.com',
    'person@ou.edu.evil.com',
    'person@dept.ou.edu',
    'a@@ou.edu',
    'a b@ou.edu',
    '',
    null,
    undefined,
  ])('rejects %s', (email) => {
    expect(isOuEmail(email)).toBe(false);
  });
  it('requires confirmation and excludes anonymous accounts', () => {
    expect(isVerifiedOuUser(null)).toBe(false);
    expect(isVerifiedOuUser({ email: 'person@ou.edu' })).toBe(false);
    expect(isVerifiedOuUser({ email: 'person@ou.edu', email_confirmed_at: '2026-11-27' })).toBe(
      true,
    );
    expect(isVerifiedOuUser({ email: 'person@gmail.com', email_confirmed_at: '2026-11-27' })).toBe(
      false,
    );
    expect(
      isVerifiedOuUser({
        email: 'person@ou.edu',
        email_confirmed_at: '2026-11-27',
        is_anonymous: true,
      }),
    ).toBe(false);
  });
});
