import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defineContract,
  s,
  resolveSlotTransformer,
  resolveSlotEditor,
  getCmsAdapter,
  tx,
} from '../dist/index.js';

test('resolveSlotTransformer: executes slot-level transformer function', () => {
  const config = defineContract({
    cms: {
      provider: 'custom',
      apiUrl: 'https://cms.test',
    },
    slots: {
      projects: s.collection('projects', {
        title: s.string(),
        description: s.string(),
      }, {
        transform: (item) => ({
          ...item,
          title: item.raw_title.toUpperCase(),
          description: item.raw_desc.trim(),
        }),
      }),
    },
  });

  const transformer = resolveSlotTransformer(config, 'projects');
  const result = transformer({ raw_title: 'awesome project', raw_desc: '  cleaned copy  ' }, {
    slotKey: 'projects',
    collection: 'projects',
  });

  assert.equal(result.title, 'AWESOME PROJECT');
  assert.equal(result.description, 'cleaned copy');
});

test('resolveSlotTransformer: applies provider-level transformer across CMS collections', () => {
  const config = defineContract({
    cms: {
      provider: 'wordpress',
      apiUrl: 'https://cms.test',
    },
    transformers: {
      // Universal WordPress cleaner: flattens rendered objects and strips wpautop noise
      wordpress: (raw) => {
        if (!raw || typeof raw !== 'object') return raw;
        const title = typeof raw.title === 'object' ? raw.title.rendered : raw.title;
        let content = typeof raw.content === 'object' ? raw.content.rendered : raw.content;
        if (typeof content === 'string') {
          content = content.replace(/<br\s*\/?>/gi, ' ').replace(/<p>\s*<\/p>/gi, '').trim();
        }
        return { ...raw, title, content };
      },
    },
    slots: {
      pages: s.collection('pages', {
        title: s.string(),
        content: s.string(),
      }),
    },
  });

  const transformer = resolveSlotTransformer(config, 'pages');
  const dirtyWpRecord = {
    id: 42,
    title: { rendered: 'About Us' },
    content: { rendered: '<p>Welcome</p><br><br/><p></p>' },
  };

  const result = transformer(dirtyWpRecord, { slotKey: 'pages', collection: 'pages' });
  assert.equal(result.title, 'About Us');
  assert.equal(result.content, '<p>Welcome</p>');
});

test('resolveSlotTransformer: normalizes Strapi v4 attributes wrapper', () => {
  const config = defineContract({
    cms: {
      provider: 'strapi',
      apiUrl: 'https://cms.test',
    },
    transformers: {
      strapi: (raw) => {
        if (!raw || !raw.attributes) return raw;
        return { id: raw.id, ...raw.attributes };
      },
    },
    slots: {
      articles: s.collection('articles', {
        title: s.string(),
      }),
    },
  });

  const transformer = resolveSlotTransformer(config, 'articles');
  const rawStrapiItem = {
    id: 101,
    attributes: {
      title: 'Headless CMS Architecture',
      slug: 'headless-cms-architecture',
      publishedAt: '2026-09-08',
    },
  };

  const result = transformer(rawStrapiItem, { slotKey: 'articles', collection: 'articles' });
  assert.equal(result.id, 101);
  assert.equal(result.title, 'Headless CMS Architecture');
  assert.equal(result.slug, 'headless-cms-architecture');
});

test('resolveSlotTransformer: slot-level transformer takes precedence over provider transformer', () => {
  const config = defineContract({
    cms: {
      provider: 'wordpress',
      apiUrl: 'https://cms.test',
    },
    transformers: {
      wordpress: (raw) => ({ ...raw, title: 'From Provider' }),
    },
    slots: {
      hero: s.section({
        key: 'hero',
        transform: (raw) => ({ ...raw, title: 'From Slot Definition' }),
      }),
    },
  });

  const transformer = resolveSlotTransformer(config, 'hero');
  const result = transformer({ title: 'Original' }, { slotKey: 'hero', collection: 'page_sections' });
  assert.equal(result.title, 'From Slot Definition');
});

test('resolveSlotTransformer: falls back to identity function when no transformer configured', () => {
  const config = defineContract({
    cms: {
      provider: 'directus',
      apiUrl: 'https://cms.test',
    },
    slots: {
      team: s.collection('team', { name: s.string() }),
    },
  });

  const transformer = resolveSlotTransformer(config, 'team');
  const item = { id: 1, name: 'Alice' };
  assert.equal(transformer(item, { slotKey: 'team', collection: 'team' }), item);
});

test('resolveSlotEditor: resolves html for wordpress and markdown for others', () => {
  const wpConfig = defineContract({
    cms: { provider: 'wordpress', apiUrl: 'https://cms.test' },
    slots: {},
  });
  assert.equal(resolveSlotEditor(wpConfig, 'hero'), 'html');

  const directusConfig = defineContract({
    cms: { provider: 'directus', apiUrl: 'https://cms.test' },
    slots: {},
  });
  assert.equal(resolveSlotEditor(directusConfig, 'hero'), 'markdown');

  const explicitHtmlConfig = defineContract({
    cms: { provider: 'directus', apiUrl: 'https://cms.test' },
    ui: { editor: 'html' },
    slots: {},
  });
  assert.equal(resolveSlotEditor(explicitHtmlConfig, 'hero'), 'html');

  const slotOverrideConfig = defineContract({
    cms: { provider: 'directus', apiUrl: 'https://cms.test' },
    slots: {
      custom: s.section({ key: 'custom', editor: 'html' }),
    },
  });
  assert.equal(resolveSlotEditor(slotOverrideConfig, 'custom'), 'html');
});

test('WordPressAdapter: defensively normalizes base URLs and formats API routes', () => {
  const adapter = getCmsAdapter('wordpress');

  // Test root URL
  const ep1 = adapter.getCollectionEndpoint('https://cadynorth.com', 'pages');
  assert.equal(ep1, 'https://cadynorth.com/wp-json/wp/v2/pages?per_page=100');

  // Test root URL with trailing slash
  const ep2 = adapter.getCollectionEndpoint('https://cadynorth.com/', 'posts');
  assert.equal(ep2, 'https://cadynorth.com/wp-json/wp/v2/posts?per_page=100');

  // Test when developer accidentally appends /wp-json
  const ep3 = adapter.getCollectionEndpoint('https://cadynorth.com/wp-json', 'page');
  assert.equal(ep3, 'https://cadynorth.com/wp-json/wp/v2/pages?per_page=100');

  // Test when developer accidentally appends /wp-json/wp/v2
  const ep4 = adapter.getCollectionEndpoint('https://cadynorth.com/wp-json/wp/v2', 'post');
  assert.equal(ep4, 'https://cadynorth.com/wp-json/wp/v2/posts?per_page=100');

  // Test single item endpoint
  const itemEp = adapter.getItemEndpoint('https://cadynorth.com/wp-json/', 'pages', '42');
  assert.equal(itemEp, 'https://cadynorth.com/wp-json/wp/v2/pages/42');

  // Test high-performance SlotWire content endpoint
  const swEp = adapter.getSlotwireContentEndpoint('https://cadynorth.com/wp-json', 'posts', '99');
  assert.equal(swEp, 'https://cadynorth.com/wp-json/slotwire/v1/content/posts/99');
});

test('tx.extractSlotBoundaries: extracts both shortcodes and Gutenberg block boundaries', () => {
  const mixedMarkup = `
    <h1>Page Header</h1>
    [slotwire_slot key="hero" archetype="hero" title="Main Hero"]
      <h2>Welcome to SlotWire</h2>
      <p>Clean Decoupled Architecture</p>
    [/slotwire_slot]

    <!-- wp:slotwire/slot {"key":"book_spotlight","archetype":"feature","title":"Featured Book"} -->
      <h3>The Art of the Sabbatical</h3>
      <p>Plan your break.</p>
    <!-- /wp:slotwire/slot -->
  `;

  const boundaries = tx.extractSlotBoundaries(mixedMarkup);

  assert.ok(boundaries.hero, 'Extracts hero shortcode boundary');
  assert.equal(boundaries.hero.key, 'hero');
  assert.equal(boundaries.hero.archetype, 'hero');
  assert.equal(boundaries.hero.title, 'Main Hero');
  assert.equal(boundaries.hero.source, 'tag');
  assert.ok(boundaries.hero.content.includes('Welcome to SlotWire'));

  assert.ok(boundaries.book_spotlight, 'Extracts book_spotlight Gutenberg block boundary');
  assert.equal(boundaries.book_spotlight.key, 'book_spotlight');
  assert.equal(boundaries.book_spotlight.archetype, 'feature');
  assert.equal(boundaries.book_spotlight.title, 'Featured Book');
  assert.equal(boundaries.book_spotlight.source, 'gutenberg');
  assert.ok(boundaries.book_spotlight.content.includes('The Art of the Sabbatical'));
});

test('tx.getSlotBoundary: retrieves boundary from pre-parsed slots object or raw text', () => {
  // Test 1: Companion pre-parsed slots object
  const preParsedItem = {
    id: 7,
    slots: {
      hero: {
        key: 'hero',
        title: 'Pre-parsed Hero',
        archetype: 'hero',
        content: '<h2>Preparsed</h2>',
        source: 'tag',
      },
    },
  };
  const b1 = tx.getSlotBoundary(preParsedItem, 'hero');
  assert.ok(b1);
  assert.equal(b1.title, 'Pre-parsed Hero');
  assert.equal(b1.content, '<h2>Preparsed</h2>');

  // Test 2: Raw string fallback
  const rawItem = {
    id: 8,
    raw_content: '[slotwire_slot key="pricing"]<h3>$99/mo</h3>[/slotwire_slot]',
  };
  const b2 = tx.getSlotBoundary(rawItem, 'pricing');
  assert.ok(b2);
  assert.equal(b2.content, '<h3>$99/mo</h3>');
});

test('tx.createSlotPipeline: bypasses detectBoundary when explicit boundary tags exist', () => {
  let detectorRan = false;

  const pipeline = tx.createSlotPipeline({
    slotKey: 'hero',
    detectBoundary: () => {
      detectorRan = true;
      return '<h2>From Detector</h2>';
    },
    transform: (slice) => ({
      heading: tx.extractHeading(slice, 'h2'),
    }),
  });

  const itemWithTag = {
    id: 10,
    raw_content: '[slotwire_slot key="hero"]<h2>From Explicit Tag</h2>[/slotwire_slot]',
  };

  const result = pipeline(itemWithTag);
  assert.equal(detectorRan, false, 'Detector must be bypassed when tag is present');
  assert.equal(result.heading, 'From Explicit Tag');
});

test('tx.createSlotPipeline: executes detectBoundary when explicit tags are absent', () => {
  let detectorRan = false;

  const pipeline = tx.createSlotPipeline({
    slotKey: 'hero',
    detectBoundary: (rawPost) => {
      detectorRan = true;
      // Scrapes hero heading from monolithic text
      return tx.extractFirst(/<div class="hero-block">([\s\S]*?)<\/div>/i, rawPost.raw_content, 1);
    },
    transform: (slice) => ({
      heading: tx.extractHeading(slice, 'h2'),
    }),
  });

  const monolithicUntaggedItem = {
    id: 11,
    raw_content: '<div class="other">Intro</div><div class="hero-block"><h2>Heuristic Detected Hero</h2></div>',
  };

  const result = pipeline(monolithicUntaggedItem);
  assert.equal(detectorRan, true, 'Detector should execute when tags are missing');
  assert.equal(result.heading, 'Heuristic Detected Hero');
});

test('tx.createSlotPipeline: fails fast and hard when tags are absent and no detector defined', () => {
  const pipeline = tx.createSlotPipeline({
    slotKey: 'missing_slot',
    transform: (slice) => ({ slice }),
  });

  const untaggedItem = {
    id: 12,
    slug: 'home-page',
    raw_content: '<p>Some un-bounded content without tags</p>',
  };

  assert.throws(
    () => pipeline(untaggedItem),
    /\[SlotWire Contract Error\] Missing required slot boundary for 'missing_slot'/
  );
});

test('tx.reconstituteBoundedContent: wraps slices located via detectors without corrupting document', () => {
  const rawDocument = `
<section class="banner">
  <h2>Welcome to My Site</h2>
  <p>Lead paragraph</p>
</section>
<section class="book">
  <h3>The Sabbatical Guide</h3>
  <p>Order today</p>
</section>
  `.trim();

  const rules = [
    {
      key: 'hero',
      archetype: 'hero',
      detectBoundary: (content) => {
        const match = content.match(/<section class="banner">[\s\S]*?<\/section>/i);
        return match ? match[0] : null;
      },
    },
    {
      key: 'book',
      archetype: 'feature',
      detectBoundary: (content) => {
        const match = content.match(/<section class="book">[\s\S]*?<\/section>/i);
        return match ? match[0] : null;
      },
    },
  ];

  const result = tx.reconstituteBoundedContent(rawDocument, rules);

  assert.equal(result.detectedSlots.length, 2);
  assert.ok(result.detectedSlots.includes('hero'));
  assert.ok(result.detectedSlots.includes('book'));

  // Verify tags wrapped accurately
  assert.ok(result.reconstitutedContent.includes('[slotwire_slot key="hero" archetype="hero"]'));
  assert.ok(result.reconstitutedContent.includes('[/slotwire_slot]'));
  assert.ok(result.reconstitutedContent.includes('[slotwire_slot key="book" archetype="feature"]'));

  // Verify diff generated
  assert.ok(result.diff.includes('+ [slotwire_slot key="hero"]'));
  assert.ok(result.diff.includes('+ [slotwire_slot key="book"]'));
});

test('tx.generateCompositeZipFiles: produces structured virtual file map for export', () => {
  const pages = [
    {
      id: 7,
      slug: 'home',
      fullReconstitutedContent: '[slotwire_slot key="hero"]...[/slotwire_slot]',
      diff: '+ [slotwire_slot key="hero"]',
      slots: [
        {
          key: 'hero',
          content: '<h2>Hero Content</h2>',
          data: { title: 'Hero Content', archetype: 'hero' },
        },
      ],
    },
  ];

  const files = tx.generateCompositeZipFiles(pages);

  assert.ok(files['README.md'], 'Includes README.md');
  assert.ok(files['pages/home/full-reconstituted-post.html'], 'Includes full drop-in HTML');
  assert.ok(files['pages/home/diff.txt'], 'Includes diff');
  assert.ok(files['pages/home/slots/hero.html'], 'Includes isolated slot slice');
  assert.ok(files['slottd-import/page_sections/home-hero.json'], 'Includes SlottD D1 ready JSON');
});

