import { Router } from 'express';
import { assertCanDeleteReport, assertSignedIn } from '../authz/policy';
import { ApiError } from '../errors';
import { requireAuth } from '../middleware/auth';
import type { createRateLimiters } from '../middleware/rateLimit';
import { CreateReportSchema, ReportIdParamSchema, VoteSchema } from '../schemas/reports';
import { parse } from '../schemas/validate';
import { createReport } from '../services/reports';
import type { Deps } from '../services/types';

export function reportsRouter(deps: Deps, limits: ReturnType<typeof createRateLimiters>): Router {
  const router = Router();
  const auth = requireAuth(deps.auth);

  // POST /reports — validate, classify, compute expiry, insert via service role.
  router.post('/', auth, limits.createReport, async (req, res) => {
    const user = req.user;
    assertSignedIn(user, 'create_report');
    const input = parse(CreateReportSchema, req.body);
    const result = await createReport(deps, user.id, input);
    res.status(201).json(result);
  });

  // POST /reports/:id/vote — upsert the vote and recompute tallies atomically.
  // The voter is always the token owner; any user id in the body is ignored.
  router.post('/:id/vote', auth, limits.vote, async (req, res) => {
    const user = req.user;
    assertSignedIn(user, 'vote');
    const { id } = parse(ReportIdParamSchema, req.params);
    const { vote } = parse(VoteSchema, req.body);
    const result = await deps.reports.castVote(id, user.id, vote);
    if (!result) throw new ApiError('NOT_FOUND', 'That report has expired or been removed.');
    res.json(result);
  });

  // DELETE /reports/:id — author-only soft delete.
  router.delete('/:id', auth, async (req, res) => {
    const user = req.user;
    assertSignedIn(user, 'delete_report');
    const { id } = parse(ReportIdParamSchema, req.params);
    const owner = await deps.reports.getOwner(id);
    assertCanDeleteReport(user, owner, id);
    // The store re-checks ownership in the UPDATE itself, so the check and the write agree
    // even if the report changes between the two queries.
    const deleted = await deps.reports.softDelete(id, user.id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Report not found.');
    res.status(204).end();
  });

  return router;
}
