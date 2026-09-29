import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleSlotsDiscoveryRequest } from '../dist/endpoints/slots.js';
import { handleExportCompositeRequest } from '../dist/endpoints/export-composite.js';
import { tx } from '@slotwire/core';

test('handleSlotsDiscoveryRequest: exports slots catalog for WordPress companion plugin', async () => {
  const mockConfig = {
    cms: {
      provider: 'wordpress',
      apiUrl: 'https://cadynorth.com',
    },
    siteId: 'cadynorth.com',
    slots: {
      homepage_hero: {
        title: 'Homepage Hero Banner',
        archetype: 'hero',
        kind: 'object',
      },
      blog_posts: {
        title: 'Blog Articles',
        archetype: 'cards',
        kind: 'collection',
        collectionName: 'posts',
      },
    },
  };

  const req = new Request('http://localhost:4321/api/slotwire/slots');
  const res = await handleSlotsDiscoveryRequest(req, { config: mockConfig });

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'application/json');

  const data = await res.json();
  assert.equal(data.totalSlots, 2);
  assert.equal(data.provider, 'wordpress');
  assert.equal(data.siteId, 'cadynorth.com');
  assert.equal(data.slots[0].key, 'homepage_hero');
  assert.equal(data.slots[0].archetype, 'hero');
  assert.equal(data.slots[1].key, 'blog_posts');
  assert.equal(data.slots[1].kind, 'collection');
});

test('handleExportCompositeRequest: returns JSON manifest of composite documents and boundary statuses', async () => {
  const detectHero = (raw) => {
    return String(raw).includes('Cady North') ? '<section>Cady North Hero</section>' : null;
  };

  const transformHero = tx.createSlotPipeline({
    slotKey: 'home_hero',
    detectBoundary: detectHero,
    transform: (inner) => ({ text: inner }),
  });

  const mockConfig = {
    cms: {
      provider: 'wordpress',
      apiUrl: 'https://cadynorth.com',
    },
    slots: {
      home_hero: {
        title: 'Home Hero',
        archetype: 'hero',
        previewRoute: '/',
        transform: transformHero,
      },
    },
  };

  const postBody = {
    pages: [
      {
        id: 7,
        slug: 'home',
        title: 'Home Page',
        route: '/',
        rawContent: '<div><header>Top Bar</header><section>Cady North Hero</section><footer>Footer</footer></div>',
      },
    ],
  };

  const req = new Request('http://localhost:4321/api/slotwire/export-composite?format=json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(postBody),
  });

  const res = await handleExportCompositeRequest(req, { config: mockConfig });
  assert.equal(res.status, 200);

  const data = await res.json();
  assert.equal(data.totalDocuments, 1);
  const doc = data.documents[0];
  assert.equal(doc.slug, 'home');
  assert.equal(doc.slots.length, 1);
  assert.equal(doc.slots[0].key, 'home_hero');
  assert.equal(doc.slots[0].status, 'heuristic');
  assert.ok(doc.reconstitutedContent.includes('[slotwire_slot key="home_hero"'));
});

test('handleExportCompositeRequest: streams valid zip archive with slot slices', async () => {
  const detectHero = (raw) => {
    return String(raw).includes('Cady North') ? '<section>Cady North Hero</section>' : null;
  };

  const transformHero = tx.createSlotPipeline({
    slotKey: 'home_hero',
    detectBoundary: detectHero,
    transform: (inner) => ({ text: inner }),
  });

  const mockConfig = {
    cms: {
      provider: 'wordpress',
    },
    slots: {
      home_hero: {
        title: 'Home Hero',
        archetype: 'hero',
        previewRoute: '/',
        transform: transformHero,
      },
    },
  };

  const postBody = {
    pages: [
      {
        id: 7,
        slug: 'home',
        title: 'Home Page',
        route: '/',
        rawContent: '<div><section>Cady North Hero</section></div>',
      },
    ],
  };

  const req = new Request('http://localhost:4321/api/slotwire/export-composite?format=zip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(postBody),
  });

  const res = await handleExportCompositeRequest(req, { config: mockConfig });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'application/zip');
  assert.ok(res.headers.get('Content-Disposition').includes('slotwire-composite-content.zip'));

  const arrayBuf = await res.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);
  // Standard zip file starts with PK\x03\x04 (0x50, 0x4b, 0x03, 0x04)
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
});
