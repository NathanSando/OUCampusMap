/**
 * Integration tests against a real Supabase database (design doc §12): report creation,
 * voting, deletion and expiry go through the real schema, RLS views and SQL functions.
 *
 * Skipped unless these are set — point them at a LOCAL or throwaway project, never production:
 *   SUPABASE_TEST_URL               e.g. http://127.0.0.1:54321 (from `npm run db:start`)
 *   SUPABASE_TEST_SERVICE_ROLE_KEY  the service_role key printed by `supabase start`
 *
 * Each run creates two throwaway users and deletes them (and their reports) afterwards.
 */
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import {
  createServiceClient,
  supabaseAuthVerifier,
  supabaseReportStore,
} from '../src/services/supabase';
import { FakeAi } from './fakes';

const url = process.env.SUPABASE_TEST_URL;
const serviceKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

// Devon Energy Hall, from the seed data.
const DEVON = { lat: 35.21076, lng: -97.441796 };

describe.skipIf(!url || !serviceKey)('API against Supabase', () => {
  let admin: SupabaseClient;
  let app: ReturnType<typeof createApp>;
  const users: { id: string; token: string }[] = [];

  async function makeUser() {
    const email = `it-${randomUUID()}@example.test`;
    const password = randomUUID();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    // A separate client so the service-role client never carries a user session.
    const anon = createClient(url!, serviceKey!, { auth: { persistSession: false } });
    const signIn = await anon.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    const user = { id: data.user.id, token: signIn.data.session.access_token };
    users.push(user);
    return user;
  }

  const create = (token: string, body: object) =>
    request(app).post('/api/reports').set('Authorization', `Bearer ${token}`).send(body);

  beforeAll(async () => {
    admin = createServiceClient(url!, serviceKey!);
    app = createApp({
      auth: supabaseAuthVerifier(admin),
      reports: supabaseReportStore(admin),
      ai: new FakeAi(), // classification is covered by unit tests; keep this offline
    });
  });

  afterAll(async () => {
    // Deleting the user cascades to their reports and votes.
    for (const u of users) await admin.auth.admin.deleteUser(u.id);
  });

  it('creates a report, associates the nearest building, and shows it in the active view', async () => {
    const a = await makeUser();
    const res = await create(a.token, {
      category: 'elevator_outage',
      title: 'Integration test: elevator out',
      ...DEVON,
    });
    expect(res.status).toBe(201);
    const report = res.body.report;
    expect(report).toMatchObject({ user_id: a.id, status: 'active', category: 'elevator_outage' });

    const { data: building } = await admin
      .from('v_buildings')
      .select('id, name')
      .eq('id', report.building_id)
      .single();
    expect(building?.name).toBe('Devon Energy Hall');

    const { data: active } = await admin
      .from('v_active_reports')
      .select('id, lat, lng')
      .eq('id', report.id);
    expect(active).toHaveLength(1);
    expect(active![0]!.lat).toBeCloseTo(DEVON.lat, 5);
  });

  it('records one vote per user and lets a user change it', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const { body } = await create(a.token, {
      category: 'construction',
      title: 'Integration test: sidewalk closed',
      ...DEVON,
    });
    const vote = (token: string, v: 1 | -1) =>
      request(app)
        .post(`/api/reports/${body.report.id}/vote`)
        .set('Authorization', `Bearer ${token}`)
        .send({ vote: v });

    expect((await vote(b.token, 1)).body).toMatchObject({ upvotes: 1, downvotes: 0 });
    expect((await vote(b.token, 1)).body).toMatchObject({ upvotes: 1, downvotes: 0 });
    expect((await vote(b.token, -1)).body).toMatchObject({ upvotes: 0, downvotes: 1 });
    expect((await vote(a.token, 1)).body).toMatchObject({ upvotes: 1, downvotes: 1 });
  });

  it('only lets the author delete a report', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const { body } = await create(a.token, {
      category: 'hazard',
      title: 'Integration test: icy steps',
      ...DEVON,
    });
    const del = (token: string) =>
      request(app).delete(`/api/reports/${body.report.id}`).set('Authorization', `Bearer ${token}`);

    expect((await del(b.token)).status).toBe(403);
    expect((await del(a.token)).status).toBe(204);
    const { data } = await admin.from('v_active_reports').select('id').eq('id', body.report.id);
    expect(data).toHaveLength(0);
  });

  it('hides expired reports and refuses votes on them', async () => {
    const a = await makeUser();
    const { data: expired, error } = await admin
      .from('reports')
      .insert({
        user_id: a.id,
        category: 'event',
        title: 'Integration test: already over',
        location: `SRID=4326;POINT(${DEVON.lng} ${DEVON.lat})`,
        created_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
        expires_at: new Date(Date.now() - 60_000).toISOString(),
      })
      .select('id')
      .single();
    if (error) throw error;

    const { data } = await admin.from('v_active_reports').select('id').eq('id', expired.id);
    expect(data).toHaveLength(0);

    const res = await request(app)
      .post(`/api/reports/${expired.id}/vote`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ vote: 1 });
    expect(res.status).toBe(404);
  });

  it('rejects tokens Supabase did not issue', async () => {
    const res = await create('not-a-real-token', {
      category: 'hazard',
      title: 'Should not post',
      ...DEVON,
    });
    expect(res.status).toBe(401);
  });
});
