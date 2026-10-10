import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { transpileModule } from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const inputSource = await readFile(
  new URL('../lib/input.ts', import.meta.url),
  'utf8',
);
const input = await import(
  `data:text/javascript;base64,${Buffer.from(transpileModule(inputSource, { compilerOptions: { target: 99, module: 99 } }).outputText).toString('base64')}`
);

test('safe structured data cannot terminate its script element', () => {
  const value = {
    name: '</script><script>alert(1)</script>',
    description: '<>&',
  };
  const encoded = input.safeJsonLd(value);
  assert.equal(encoded.includes('<'), false);
  assert.deepEqual(JSON.parse(encoded), value);
});
test('URLs, emails, IDs, and years are validated rather than truncated', () => {
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,test',
    'ftp://test.example',
    'https://user:password@example.com',
    'not-a-url',
  ])
    assert.throws(() => input.webUrl(url));
  assert.equal(input.webUrl('https://example.com'), 'https://example.com/');
  assert.equal(input.webUrl(''), null);
  assert.throws(() => input.webUrl('', true));
  assert.throws(() => input.text('x'.repeat(161), 160));
  assert.throws(() => input.email('bad@'));
  assert.equal(input.email(' PERSON@EXAMPLE.COM '), 'person@example.com');
  assert.throws(() => input.uuid('not-an-id'));
  assert.throws(() => input.releaseYear('tomorrow'));
  assert.equal(input.releaseYear('2001'), 2001);
});
test('JSON requests have bounded size and object shape', async () => {
  const request = (body) =>
    new Request('https://example.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
  assert.deepEqual(await input.readJson(request('{"name":"test"}')), {
    name: 'test',
  });
  await assert.rejects(input.readJson(request('[]')));
  await assert.rejects(input.readJson(request('not json')));
  await assert.rejects(
    input.readJson(request(JSON.stringify({ text: 'x'.repeat(25000) }))),
  );
});

test('database intake and review enforce moderation, privacy, limits, and atomicity', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema public,auth to anon,authenticated;
      grant execute on function auth.uid() to anon,authenticated;`);
    // Supabase grants functions to API roles by default, not only PUBLIC.
    await db.exec('alter default privileges in schema public grant execute on functions to anon,authenticated;');
    for (const file of ['schema.sql', 'admin.sql', 'submissions.sql'])
      await db.exec(
        await readFile(new URL(`../supabase/${file}`, import.meta.url), 'utf8'),
      );
    // Model Supabase's standard table privileges; RLS decides who can use them.
    await db.exec(
      'grant select,insert,update,delete on all tables in schema public to anon,authenticated;',
    );
    const migration = await readFile(
      new URL('../supabase/archive-hardening.sql', import.meta.url),
      'utf8',
    );
    await db.exec(migration);
    await db.exec(migration); // Migration must be safe to re-run.
    const { rows: [permissions] } = await db.query(`select
      has_function_privilege('anon','public.submit_archive_intake(text,jsonb)','execute') as intake,
      has_function_privilege('anon','public.review_archive_submission(uuid,text,text,text,text)','execute') as plugin_review,
      has_function_privilege('anon','public.review_archive_correction(uuid,text,text)','execute') as correction_review`);
    assert.deepEqual(permissions, { intake: true, plugin_review: false, correction_review: false });
    const admin = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const user = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    await db.query('insert into auth.users(id,email) values ($1,$2),($3,$4)', [
      admin,
      'editor@example.com',
      user,
      'user@example.com',
    ]);
    await db.query("update public.profiles set role='admin' where id=$1", [
      admin,
    ]);
    const {
      rows: [developer],
    } = await db.query(
      "insert into public.developers(slug,name,website_url) values ('test-developer','Test Developer','https://original.example/') returning id",
    );
    const {
      rows: [product],
    } = await db.query(
      "insert into public.products(developer_id,slug,name,short_description,status) values ($1,'existing','Existing','Curated facts','discontinued') returning id",
      [developer.id],
    );
    const payload = {
      developer_name: 'Test Developer',
      developer_website: 'https://changed.example/',
      contact_email: 'submitter@example.com',
      product_name: 'Existing',
      official_url: 'https://product.example/',
      description: 'Unreviewed replacement',
      source_url: 'https://source.example/',
    };
    const submit = (kind, data) =>
      db.query('select public.submit_archive_intake($1,$2::jsonb)', [
        kind,
        JSON.stringify(data),
      ]);
    const login = async (role, id = '') => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ]);
      await db.exec(`set role ${role}`);
    };
    const failure = async (promise, code) =>
      assert.rejects(promise, (error) => error.code === code);
    await login('anon');
    await submit('plugin', {
      ...payload,
      status: 'approved',
      reviewed_by: admin,
    });
    await failure(
      db.query(
        'insert into public.developer_submissions(developer_name,contact_email,product_name,official_url,status) values ($1,$2,$3,$4,$5)',
        [
          'Bypass',
          'bypass@example.com',
          'Bypass',
          'https://example.com/',
          'approved',
        ],
      ),
      '42501',
    );
    assert.equal(
      (await db.query('select * from public.developer_submissions')).rows
        .length,
      0,
    );
    await failure(
      submit('plugin', {
        ...payload,
        official_url: 'javascript:alert(1)',
        contact_email: 'evil@example.com',
      }),
      '22023',
    );
    await failure(
      submit('plugin', { ...payload, developer_name: 'x'.repeat(161) }),
      '22023',
    );
    await submit('correction', {
      product_id: product.id,
      contact_email: payload.contact_email,
      proposed_change: 'Please correct this release date',
      source_url: 'https://source.example/',
    });
    await failure(
      db.query('select * from public.correction_submissions'),
      '42501',
    );
    await failure(
      submit('correction', {
        product_id: product.id,
        developer_id: developer.id,
        contact_email: 'invalid@example.com',
        proposed_change: 'Invalid double target',
        source_url: 'https://source.example/',
      }),
      '22023',
    );
    await submit('plugin', { ...payload, product_name: 'New Product' });
    await failure(
      submit('plugin', { ...payload, product_name: 'Over the limit' }),
      'P0429',
    );
    await db.exec('reset role');
    const { rows: submissions } = await db.query(
      'select * from public.developer_submissions order by created_at',
    );
    assert.ok(
      submissions.every((row) => row.status === 'pending' && !row.reviewed_by),
    );
    const existing = submissions.find((row) => row.product_name === 'Existing');
    const fresh = submissions.find((row) => row.product_name === 'New Product');
    const review = (id, decision, slug) =>
      db.query('select public.review_archive_submission($1,$2,$3,$4,$5)', [
        id,
        decision,
        'Checked supporting sources',
        'test-developer',
        slug,
      ]);
    await login('authenticated', user);
    await failure(review(fresh.id, 'approved', 'new-product'), '42501');
    await login('authenticated', admin);
    await failure(review(existing.id, 'approved', 'existing'), 'P0409');
    assert.equal(
      (
        await db.query(
          'select short_description,status from public.products where id=$1',
          [product.id],
        )
      ).rows[0].short_description,
      'Curated facts',
    );
    assert.equal(
      (
        await db.query(
          'select status from public.developer_submissions where id=$1',
          [existing.id],
        )
      ).rows[0].status,
      'pending',
    );
    await review(fresh.id, 'approved', 'new-product');
    await failure(review(fresh.id, 'approved', 'new-product'), 'P0409');
    assert.equal(
      (
        await db.query(
          'select website_url from public.developers where id=$1',
          [developer.id],
        )
      ).rows[0].website_url,
      'https://original.example/',
    );
    assert.equal(
      (await db.query('select * from public.product_sources')).rows.length,
      2,
    );
    const {
      rows: [correction],
    } = await db.query('select id from public.correction_submissions');
    await failure(
      db.query('select public.review_archive_correction($1,$2,$3)', [
        correction.id,
        'approved',
        '',
      ]),
      '22023',
    );
    await db.query('select public.review_archive_correction($1,$2,$3)', [
      correction.id,
      'approved',
      'Verified and saved in editor',
    ]);
    await failure(
      db.query('select public.review_archive_correction($1,$2,$3)', [
        correction.id,
        'rejected',
        'Second review',
      ]),
      'P0409',
    );
    await login('authenticated', user);
    await failure(
      db.query(
        "insert into public.comments(product_id,user_id,body,moderation_status) values ($1,$2,'Bypass','approved')",
        [product.id, user],
      ),
      '42501',
    );
    await failure(
      db.query(
        "insert into public.edit_suggestions(product_id,user_id,proposed_change,status) values ($1,$2,'Bypass','approved')",
        [product.id, user],
      ),
      '42501',
    );
    await db.exec('reset role');
    // Force a late failure: even a developer created inside review must roll back.
    const {
      rows: [broken],
    } = await db.query(
      "insert into public.developer_submissions(developer_name,contact_email,product_name,official_url) values ('Rollback Developer','rollback@example.com','Rollback Plugin','https://rollback.example/') returning id",
    );
    await db.exec(
      "create function public.fail_source() returns trigger language plpgsql as $$ begin raise exception 'Injected test failure'; end $$; create trigger fail_source before insert on public.sources for each row execute function public.fail_source();",
    );
    await login('authenticated', admin);
    await assert.rejects(
      db.query('select public.review_archive_submission($1,$2,$3,$4,$5)', [
        broken.id,
        'approved',
        'Checked',
        'rollback-developer',
        'rollback-plugin',
      ]),
    );
    assert.equal(
      (
        await db.query(
          "select * from public.developers where slug='rollback-developer'",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          'select status from public.developer_submissions where id=$1',
          [broken.id],
        )
      ).rows[0].status,
      'pending',
    );
    // Already tested the per-email gate; now verify the durable global gate.
    await db.exec('reset role');
    await db.exec(
      "insert into public.archive_intake_events(email_hash) select 'global-limit-' || n from generate_series(1,200) as n;",
    );
    await db.exec('set role anon');
    await assert.rejects(
      db.query('select public.submit_archive_intake($1,$2::jsonb)', [
        'plugin',
        JSON.stringify({
          developer_name: 'Global Limit',
          product_name: 'Global Limit',
          contact_email: 'global@example.com',
          official_url: 'https://example.com/',
        }),
      ]),
      (error) => error.code === 'P0429',
    );
  } finally {
    await db.close();
  }
});
