import { test } from 'node:test';
import assert from 'node:assert/strict';
import { s, defineContract, validateContract, tx } from '../dist/index.js';

test('validateContract: executes dry-run through transformers for WordPress composite slots', async () => {
  let fetchCount = 0;

  // Mock WordPress Home Page document with embedded Divi / SlotWire sections
  const mockHomePage = {
    id: 7,
    slug: 'cadynorthadmin',
    title: 'Home Page',
    content: `
      [slotwire_slot key="homepage_hero"]
        <h2>I'm Cady North</h2>
        <h6>Author & Financial Advisor</h6>
        <h1>A collection of my work</h1>
        <img src="https://cadynorth.com/wp-content/uploads/hero.jpg" alt="Hero" />
        <a href="/book">Order the book</a>
      [/slotwire_slot]
      [slotwire_slot key="homepage_press_bar"]
        <h3>As Seen In</h3>
        <img src="https://cadynorth.com/wp-content/uploads/wapo.png" alt="Wapo" />
      [/slotwire_slot]
    `,
  };

  const transformHero = (raw) => {
    const content = typeof raw === 'string' ? raw : raw?.content || '';
    const boundary = tx.getSlotBoundary(content, 'homepage_hero');
    if (!boundary) throw new Error('Missing homepage_hero boundary');
    return {
      name: "I'm Cady North",
      roles: 'Author & Financial Advisor',
      headline: 'A collection of my work',
      heroImage: 'https://cadynorth.com/wp-content/uploads/hero.jpg',
      ctaText: 'Order the book',
      ctaUrl: '/book',
    };
  };

  const transformPress = (raw) => {
    const content = typeof raw === 'string' ? raw : raw?.content || '';
    const boundary = tx.getSlotBoundary(content, 'homepage_press_bar');
    if (!boundary) throw new Error('Missing homepage_press_bar boundary');
    return {
      title: 'As Seen In',
      items: [{ name: 'The Washington Post', logoUrl: 'https://cadynorth.com/wp-content/uploads/wapo.png' }],
    };
  };

  const config = defineContract({
    cms: {
      provider: 'wordpress',
      apiUrl: 'https://cms.test.local',
    },
    slots: {
      homepage_hero: s.object(
        {
          name: s.string(),
          roles: s.string(),
          headline: s.string(),
          heroImage: s.image(),
          ctaText: s.string(),
          ctaUrl: s.string(),
        },
        { transform: transformHero }
      ).previewRoute('/'),

      homepage_press_bar: s.object(
        {
          title: s.string(),
          items: s.array(
            s.nestedObject({
              name: s.string(),
              logoUrl: s.image().optional(),
            })
          ),
        },
        { transform: transformPress }
      ).previewRoute('/'),
    },
  });

  const mockFetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('/wp-json/slotwire/v1/content/pages?id=7')) {
      fetchCount++;
      return {
        ok: true,
        status: 200,
        json: async () => [mockHomePage],
      };
    }
    if (urlStr.includes('/wp-content/uploads/hero.jpg') || urlStr.includes('/wp-content/uploads/wapo.png')) {
      return { ok: true, status: 200 };
    }
    return { ok: false, status: 404 };
  };

  const report = await validateContract(config, mockFetch);

  // Both slots successfully validated against transformed data!
  assert.equal(report.totalSlots, 2);
  assert.equal(report.validSlots, 2);
  assert.equal(report.missingSlots, 0);

  const heroResult = report.results.find((r) => r.slotKey === 'homepage_hero');
  assert.equal(heroResult.status, 'valid');
  assert.equal(heroResult.populatedFields, 6);
  assert.equal(heroResult.totalFields, 6);

  const pressResult = report.results.find((r) => r.slotKey === 'homepage_press_bar');
  assert.equal(pressResult.status, 'valid');
  assert.equal(pressResult.populatedFields, 2);

  // Verify in-flight memoization: 2 slots from Home Page fetched Home Page only ONCE!
  assert.equal(fetchCount, 1);
});

test('validateContract: catches transformer contract errors and flags slot as missing', async () => {
  const mockHomePageWithoutHero = {
    id: 7,
    slug: 'cadynorthadmin',
    content: '<p>Only simple content without boundaries</p>',
  };

  const failingTransform = tx.createSlotPipeline({
    slotKey: 'homepage_hero',
    requireBoundary: true,
    transform: () => ({ name: 'test' }),
  });

  const config = defineContract({
    cms: {
      provider: 'wordpress',
      apiUrl: 'https://cms.test.local',
    },
    slots: {
      homepage_hero: s.object(
        {
          name: s.string(),
        },
        { transform: failingTransform }
      ).previewRoute('/'),
    },
  });

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => [mockHomePageWithoutHero],
  });

  const report = await validateContract(config, mockFetch);
  assert.equal(report.totalSlots, 1);
  assert.equal(report.missingSlots, 1);
  assert.equal(report.validSlots, 0);
  assert.ok(report.results[0].errors[0].message.includes('Missing required slot boundary'));
});
