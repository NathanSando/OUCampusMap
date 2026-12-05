import type { ReportStatus } from '@ou-campus-map/shared-types';
import { ApiError } from '../errors';
import type { AuthUser } from '../services/types';

// Central authorization policy (CWE-862, Missing Authorization). Every route that needs a
// decision calls one of these instead of writing its own inline check, so a new route can't
// silently skip it. Default deny: each function throws unless the caller is clearly allowed.

/** The fields of a report that authorization decisions depend on. */
export interface ReportOwner {
  userId: string;
  status: ReportStatus;
}

interface DenialContext {
  action: string;
  userId?: string;
  resourceId?: string;
}

/** Every denial goes through here so it is always logged. Never log tokens, headers or secrets. */
function deny(
  code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND',
  message: string,
  ctx: DenialContext,
): never {
  console.warn(`[authz] denied ${ctx.action}`, { code, ...ctx });
  throw new ApiError(code, message);
}

/** Authorization starts from a verified identity (set by requireAuth), never from request data. */
export function assertSignedIn(
  user: AuthUser | undefined,
  action: string,
): asserts user is AuthUser {
  if (!user) deny('UNAUTHORIZED', 'Sign in to do that.', { action });
}

/**
 * Only a report's author may delete it. Reports are publicly visible, so FORBIDDEN (rather
 * than NOT_FOUND) leaks nothing. Missing and already-removed reports are indistinguishable.
 */
export function assertCanDeleteReport(
  user: AuthUser,
  report: ReportOwner | null,
  reportId: string,
): asserts report is ReportOwner {
  const ctx = { action: 'delete_report', userId: user.id, resourceId: reportId };
  if (!report || report.status === 'removed') deny('NOT_FOUND', 'Report not found.', ctx);
  if (report.userId !== user.id) deny('FORBIDDEN', 'You can only delete your own reports.', ctx);
}
