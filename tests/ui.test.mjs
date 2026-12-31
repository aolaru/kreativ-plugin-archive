import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { transpileModule } from 'typescript';

const moduleUrl = (source) =>
  `data:text/javascript;base64,${Buffer.from(transpileModule(source, { compilerOptions: { target: 99, module: 99 } }).outputText).toString('base64')}`;
const catalog = await import(
  moduleUrl(
    await readFile(new URL('../lib/catalog-ui.ts', import.meta.url), 'utf8'),
  )
);
const inputUrl = moduleUrl(
  await readFile(new URL('../lib/input.ts', import.meta.url), 'utf8'),
);
const validation = await import(
  moduleUrl(
    (
      await readFile(
        new URL('../lib/form-validation.ts', import.meta.url),
        'utf8',
      )
    ).replace("'./input'", JSON.stringify(inputUrl)),
  )
);
const entries = [
  {
    name: 'Serum 2',
    slug: 'serum-2',
    developers: { name: 'Xfer Records', slug: 'xfer-records' },
    initial_release_year: 2025,
    status: 'active',
    product_type: 'Wavetable Synthesizer',
    product_formats: [{ formats: { code: 'VST3' } }],
    product_categories: [
      { categories: { slug: 'wavetable', name: 'Wavetable' } },
    ],
    updated_at: '2026-10-02',
  },
  {
    name: 'Serum',
    slug: 'serum',
    developers: { name: 'Xfer Records', slug: 'xfer-records' },
    initial_release_year: 2014,
    status: 'discontinued',
    product_type: 'Wavetable Synthesizer',
    product_formats: [{ formats: { code: 'VST' } }],
    product_categories: [
      { categories: { slug: 'wavetable', name: 'Wavetable' } },
    ],
    updated_at: '2026-10-01',
  },
  {
    name: 'Unknown year',
    slug: 'unknown',
    developers: { name: 'Other', slug: 'other' },
    initial_release_year: null,
    status: 'active',
    product_type: null,
  },
];
test('catalog filters combine category, search, status, developer, format, type, and decade', () => {
  const state = {
    ...catalog.blankCatalogState,
    q: 'xfer serum',
    developer: 'xfer-records',
    category: 'wavetable',
    type: 'Wavetable Synthesizer',
    format: 'VST3',
    status: 'active',
    decade: '2020',
  };
  assert.deepEqual(
    catalog.filterCatalog(entries, state).map((entry) => entry.slug),
    ['serum-2'],
  );
  assert.deepEqual(
    catalog.filterCatalog(entries, { ...state, status: 'discontinued' }),
    [],
  );
  assert.deepEqual(
    catalog.filterCatalog(entries, { ...state, category: 'reverb' }),
    [],
  );
  assert.equal(entries[0].slug, 'serum-2');
});
test('sorting is deterministic and undated entries remain last in both year orders', () => {
  assert.deepEqual(
    catalog
      .filterCatalog(entries, {
        ...catalog.blankCatalogState,
        sort: 'year-asc',
      })
      .map((entry) => entry.slug),
    ['serum', 'serum-2', 'unknown'],
  );
  assert.deepEqual(
    catalog
      .filterCatalog(entries, {
        ...catalog.blankCatalogState,
        sort: 'year-desc',
      })
      .map((entry) => entry.slug),
    ['serum-2', 'serum', 'unknown'],
  );
  assert.deepEqual(
    catalog
      .filterCatalog(entries, { ...catalog.blankCatalogState, sort: 'name' })
      .map((entry) => entry.slug),
    ['serum', 'serum-2', 'unknown'],
  );
});
test('shareable filters preserve the collection path and safely encode searches', () => {
  const state = {
    ...catalog.blankCatalogState,
    status: 'active',
    sort: 'year-asc',
    q: 'FM & synth / 2',
    category: 'wavetable',
  };
  const href = catalog.catalogHref('/category/synthesizer', state);
  assert.ok(href.startsWith('/category/synthesizer?'));
  assert.deepEqual(
    catalog.readCatalogState(
      Object.fromEntries(new URL(href, 'https://example.com').searchParams),
    ),
    state,
  );
  assert.equal(
    catalog.catalogHref('/browse', catalog.blankCatalogState),
    '/browse',
  );
  assert.equal(
    catalog.readCatalogState({ status: 'bad', sort: 'bad', decade: '2025' })
      .status,
    '',
  );
  assert.equal(
    catalog.readCatalogState({ status: ['active', 'bad'] }).status,
    'active',
  );
});
test('contributor errors are field-specific, optional details stay optional', () => {
  const valid = {
    developerName: 'KREATIV',
    productName: 'Example',
    officialUrl: 'https://example.com',
    contactEmail: 'editor@example.com',
  };
  assert.deepEqual(validation.validateContributorForm(valid, 'plugin'), {});
  const invalid = validation.validateContributorForm(
    {
      ...valid,
      officialUrl: 'javascript:alert(1)',
      contactEmail: 'bad',
      initialReleaseYear: '2025.5',
    },
    'plugin',
  );
  assert.deepEqual(Object.keys(invalid).sort(), [
    'contactEmail',
    'initialReleaseYear',
    'officialUrl',
  ]);
  assert.ok(
    validation.validateContributorForm(
      { ...valid, sourceUrl: 'https://user:pass@example.com' },
      'plugin',
    ).sourceUrl,
  );
  assert.deepEqual(
    validation.validateContributorForm(
      {
        contactEmail: 'editor@example.com',
        proposedChange: 'A sourced correction.',
        sourceUrl: 'https://example.com/manual',
      },
      'correction',
    ),
    {},
  );
  assert.ok(
    validation.validateContributorForm(
      {
        contactEmail: 'editor@example.com',
        proposedChange: 'short',
        sourceUrl: 'https://example.com',
      },
      'correction',
    ).proposedChange,
  );
});
test('public pages use the shared header and category controls have no fake destinations', async () => {
  for (const file of [
    'home.tsx',
    'category/[slug]/page.tsx',
    'developer/[slug]/page.tsx',
    'plugin/[developer-slug]/[product-slug]/page.tsx',
    'submit/page.tsx',
  ]) {
    const source = await readFile(
      new URL(`../app/${file}`, import.meta.url),
      'utf8',
    );
    assert.equal(source.includes('className="record-header"'), false, file);
    assert.equal(source.includes('href="#year"'), false, file);
  }
  const shell = await readFile(
    new URL('../app/components/public-shell.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(shell.includes("['Developers', '/developers']"));
  assert.ok(shell.includes("['Submit a plugin', '/submit']"));
  const search = await readFile(
    new URL('../app/components/archive-search.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(search.includes('role="combobox"'));
  assert.ok(search.includes("event.key === 'ArrowDown'"));
  assert.ok(search.includes('View all search results'));
});
