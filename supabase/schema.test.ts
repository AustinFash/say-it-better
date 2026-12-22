import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const ANN = '00000000-0000-0000-0000-00000000000a';
const BOB = '00000000-0000-0000-0000-00000000000b';
const EVE = '00000000-0000-0000-0000-00000000000e';
const db = new PGlite();

/** Runs one statement the way Supabase would for a signed-in person. */
async function as<T = Record<string, unknown>>(id: string | null, sql: string, args: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [id ?? '']);
    await tx.exec(`set local role ${id ? 'authenticated' : 'anon'}`);
    return (await tx.query<T>(sql, args)).rows;
  });
}
const turn = async (id: string) => (await as<{ take_turn: string }>(id, 'select public.take_turn()'))[0].take_turn;
const save = (as_: string, owner: string, id: string) => as(as_, `insert into public.docs (user_id, list, id, data) values ($1, 'main', $2, '{}')`, [owner, id]);

beforeAll(async () => {
  // The parts of Supabase the schema leans on, including its open default grants.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${ANN}', 'Ann@x.test', now()), ('${BOB}', 'bob@x.test', now()), ('${EVE}', 'eve@x.test', null);
  `);
  await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  await db.exec(`insert into private.invites values ('ann@x.test'), ('eve@x.test')`);
});

describe('the database rules', () => {
  it('keeps people out of each other’s data', async () => {
    await save(ANN, ANN, 'settings');
    expect(await as(ANN, 'select id from public.docs')).toHaveLength(1);
    expect(await as(BOB, 'select id from public.docs')).toHaveLength(0);
    await as(BOB, `update public.docs set data = '{"x":1}'`);
    await as(BOB, 'delete from public.docs');
    expect(await as(ANN, 'select data from public.docs')).toEqual([{ data: {} }]);
    await db.exec(`insert into private.invites values ('bob@x.test')`);
    await expect(save(BOB, ANN, 'planted')).rejects.toThrow(/row-level security/);
    await save(BOB, BOB, 'mine');
    await expect(as(BOB, `update public.docs set user_id = '${ANN}'`)).rejects.toThrow(/row-level security/);
    await db.exec(`delete from private.invites where email = 'bob@x.test'`);
  });
  it('gives strangers nothing', async () => {
    for (const sql of ['select * from public.docs', 'select public.take_turn()', 'select public.is_invited()', 'select public.delete_my_account()']) {
      await expect(as(null, sql)).rejects.toThrow(/permission denied/);
    }
  });
  it('hides invites, limits and counts from everyone', async () => {
    for (const t of ['invites', 'limits', 'usage']) await expect(as(ANN, `select * from private.${t}`)).rejects.toThrow(/permission denied/);
  });
  it('needs an invite and a confirmed email', async () => {
    expect(await turn(BOB)).toBe('not_invited');
    expect(await turn(EVE)).toBe('not_invited');
    await expect(save(BOB, BOB, 'new')).rejects.toThrow(/row-level security/);
  });
  it('stops at the daily limits, and deleting the account does not reset them', async () => {
    await db.exec(`update private.limits set per_person = 2, everyone = 3; insert into private.invites values ('bob@x.test')`);
    expect([await turn(ANN), await turn(ANN), await turn(ANN)]).toEqual(['ok', 'ok', 'daily_limit']);
    expect([await turn(BOB), await turn(BOB)]).toEqual(['ok', 'everyone_limit']);
    await as(ANN, 'select public.delete_my_account()');
    expect((await db.query(`select 1 from public.docs where user_id = '${ANN}'`)).rows).toHaveLength(0);
    expect((await db.query(`select 1 from auth.users`)).rows).toHaveLength(2);
    await db.exec(`insert into auth.users values ('${ANN}', 'ann@x.test', now()); update private.limits set everyone = 99`);
    expect(await turn(ANN)).toBe('daily_limit');
  });
});
