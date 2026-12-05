import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { assertCanDeleteReport, assertSignedIn } from '../src/authz/policy';
import { ApiError } from '../src/errors';
import { fakeDeps, USER_A, USER_B } from './fakes';

// CWE-862 (Missing Authorization): who may do what to which report.
// Anonymous: read only. Signed in: create, vote (as themselves), delete their own reports.

const body = {
  category: 'elevator_outage',
  title: 'Elevator out in Devon',
  lat: 35.21076,
  lng: -97.4418,
};
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000999';

async function setup() {
  const deps = fakeDeps();
  const app = createApp(deps);
  const created = await request(app)
    .post('/api/reports')
    .set('Authorization', 'Bearer token-a')
    .send(body)
    .expect(201);
  return { deps, app, id: created.body.report.id as string };
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  // Denials are logged on purpose; keep test output clean.
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('voting authorization', () => {
  it('rejects a vote with no token or a forged token', async () => {
    const { app, id } = await setup();
    const none = await request(app).post(`/api/reports/${id}/vote`).send({ vote: 1 });
    expect(none.status).toBe(401);
    expect(none.body.error.code).toBe('UNAUTHORIZED');

    const forged = await request(app)
      .post(`/api/reports/${id}/vote`)
      .set('Authorization', 'Bearer forged-token')
      .send({ vote: 1 });
    expect(forged.status).toBe(401);
    expect(forged.body.error.code).toBe('UNAUTHORIZED');
  });

  it('records the vote under the token owner, ignoring user ids in the body', async () => {
    const { deps, app, id } = await setup();
    await request(app)
      .post(`/api/reports/${id}/vote`)
      .set('Authorization', 'Bearer token-b')
      .send({ vote: 1, user_id: USER_A, userId: USER_A })
      .expect(200);
    expect([...deps.reports.votes.keys()]).toEqual([`${id}:${USER_B}`]);
  });

  it('404s when voting on a removed report', async () => {
    const { app, id } = await setup();
    await request(app)
      .delete(`/api/reports/${id}`)
      .set('Authorization', 'Bearer token-a')
      .expect(204);
    const res = await request(app)
      .post(`/api/reports/${id}/vote`)
      .set('Authorization', 'Bearer token-b')
      .send({ vote: 1 });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('delete authorization', () => {
  it('rejects a delete with no token', async () => {
    const { deps, app, id } = await setup();
    const res = await request(app).delete(`/api/reports/${id}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(deps.reports.reports.get(id)?.status).toBe('active');
  });

  it("forbids deleting someone else's report and leaves it untouched", async () => {
    const { deps, app, id } = await setup();
    const res = await request(app)
      .delete(`/api/reports/${id}`)
      .set('Authorization', 'Bearer token-b');
    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      code: 'FORBIDDEN',
      message: 'You can only delete your own reports.',
    });
    expect(deps.reports.reports.get(id)?.status).toBe('active');
  });

  it('404s for an unknown report and for a second delete of the same report', async () => {
    const { app, id } = await setup();
    const unknown = await request(app)
      .delete(`/api/reports/${UNKNOWN_ID}`)
      .set('Authorization', 'Bearer token-a');
    expect(unknown.status).toBe(404);

    await request(app)
      .delete(`/api/reports/${id}`)
      .set('Authorization', 'Bearer token-a')
      .expect(204);
    const again = await request(app)
      .delete(`/api/reports/${id}`)
      .set('Authorization', 'Bearer token-a');
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('NOT_FOUND');
  });

  it('400s for a non-UUID id', async () => {
    const { app } = await setup();
    const res = await request(app)
      .delete('/api/reports/not-a-uuid')
      .set('Authorization', 'Bearer token-a');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces ownership in the store write itself', async () => {
    const { deps, id } = await setup();
    expect(await deps.reports.softDelete(id, USER_B)).toBe(false);
    expect(deps.reports.reports.get(id)?.status).toBe('active');
    expect(await deps.reports.softDelete(id, USER_A)).toBe(true);
    expect(deps.reports.reports.get(id)?.status).toBe('removed');
  });

  it('logs denials with code, user and resource, and no token', async () => {
    const { app, id } = await setup();
    await request(app)
      .delete(`/api/reports/${id}`)
      .set('Authorization', 'Bearer token-b')
      .expect(403);
    expect(warn).toHaveBeenCalledWith('[authz] denied delete_report', {
      code: 'FORBIDDEN',
      action: 'delete_report',
      userId: USER_B,
      resourceId: id,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('token-b');
  });
});

describe('authz policy', () => {
  const caught = (fn: () => void) => {
    try {
      fn();
    } catch (err) {
      return err;
    }
    throw new Error('expected a denial');
  };

  it('assertSignedIn denies a missing user and allows a verified one', () => {
    const err = caught(() => assertSignedIn(undefined, 'vote'));
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UNAUTHORIZED');
    expect(() => assertSignedIn({ id: USER_A }, 'vote')).not.toThrow();
  });

  it('assertCanDeleteReport covers missing, removed, non-owner and owner', () => {
    const user = { id: USER_A };
    const code = (fn: () => void) => (caught(fn) as ApiError).code;
    expect(code(() => assertCanDeleteReport(user, null, UNKNOWN_ID))).toBe('NOT_FOUND');
    expect(
      code(() => assertCanDeleteReport(user, { userId: USER_A, status: 'removed' }, UNKNOWN_ID)),
    ).toBe('NOT_FOUND');
    expect(
      code(() => assertCanDeleteReport(user, { userId: USER_B, status: 'active' }, UNKNOWN_ID)),
    ).toBe('FORBIDDEN');
    expect(() =>
      assertCanDeleteReport(user, { userId: USER_A, status: 'active' }, UNKNOWN_ID),
    ).not.toThrow();
  });
});
