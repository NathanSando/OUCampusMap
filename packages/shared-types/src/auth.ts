/** OU-email prototype accounts; this is not university SSO. */
export function isOuEmail(email: string | undefined | null): boolean {
  return typeof email === 'string' && /^[^\s@]+@ou\.edu$/i.test(email.trim());
}

export function isVerifiedOuUser(
  user:
    | {
        email?: string | null;
        email_confirmed_at?: string | null;
        is_anonymous?: boolean;
      }
    | null
    | undefined,
): boolean {
  return !!user && !user.is_anonymous && isOuEmail(user.email) && !!user.email_confirmed_at;
}
