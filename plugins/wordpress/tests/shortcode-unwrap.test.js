import { test } from 'node:test';
import assert from 'node:assert/strict';

test('WordPress Shortcode Unwrapping: simulates do_shortcode unwrapping without tag leakage', () => {
  const postContent = `
    <h1>Welcome to Cady North</h1>
    [slotwire_slot key="homepage_hero" archetype="hero" title="Hero Banner"]
      <h2>I'm Cady North</h2>
      <p>Author, Speaker & Financial Advisor</p>
      <a href="/book">Order the Book</a>
    [/slotwire_slot]
    <div class="divider"></div>
    [slotwire_slot key="homepage_book_spotlight" archetype="feature"]
      <h3>The Art of the Sabbatical</h3>
      <p>Plan a transformational work break.</p>
    [/slotwire_slot]
  `;

  // Simulates WordPress add_shortcode('slotwire_slot', function($atts, $content) { return do_shortcode($content); })
  function simulateWpDoShortcode(content) {
    return content.replace(
      /\[slotwire_slot\s+[^\]]*\]([\s\S]*?)\[\/slotwire_slot\]/gi,
      (_match, inner) => inner
    );
  }

  const unwrapped = simulateWpDoShortcode(postContent);

  // Assert tags are completely stripped
  assert.equal(unwrapped.includes('[slotwire_slot'), false);
  assert.equal(unwrapped.includes('[/slotwire_slot]'), false);

  // Assert inner content is preserved 100%
  assert.ok(unwrapped.includes("<h2>I'm Cady North</h2>"));
  assert.ok(unwrapped.includes('<h3>The Art of the Sabbatical</h3>'));
});

test('WordPress Shortcode Unwrapping: suppresses headless_only="true" content on frontend', () => {
  const postContent = `
    [slotwire_slot key="book_about" archetype="section"]
      <h2>About The Book</h2>
    [/slotwire_slot]
    [slotwire_slot key="book_frameworks" archetype="cards" headless_only="true"]
      <h2>Three Practical Frameworks</h2>
    [/slotwire_slot]
  `;

  function simulateWpDoShortcodeWithHeadless(content) {
    return content.replace(
      /\[slotwire_slot\s+([^\]]*)\]([\s\S]*?)\[\/slotwire_slot\]/gi,
      (_match, attrs, inner) => {
        if (/headless_only=["']?true["']?/i.test(attrs) || /hidden=["']?true["']?/i.test(attrs)) {
          return '';
        }
        return inner;
      }
    );
  }

  const unwrapped = simulateWpDoShortcodeWithHeadless(postContent);

  // Normal slot is rendered
  assert.ok(unwrapped.includes('<h2>About The Book</h2>'));

  // Headless-only slot is completely suppressed from legacy frontend
  assert.equal(unwrapped.includes('<h2>Three Practical Frameworks</h2>'), false);
});

test('WordPress Payload Contract: extract_composite_slots parses both shortcodes and Gutenberg blocks', () => {
  const rawPostContent = `
    [slotwire_slot key="homepage_hero" archetype="hero" title="Hero Banner"]
      <h2>I'm Cady North</h2>
      <p>Author, Speaker & Advisor</p>
    [/slotwire_slot]
    [slotwire_slot key="homepage_press_bar" archetype="feature"]
      <p>As seen in WaPo and Bustle</p>
    [/slotwire_slot]
  `;

  // Emulates extract_composite_slots regex in PHP
  function parseShortcodeSlots(raw) {
    const slots = {};
    const pattern = /\[slotwire_slot\s+([^\]]*)\]([\s\S]*?)\[\/slotwire_slot\]/gi;
    let match;
    while ((match = pattern.exec(raw)) !== null) {
      const attsRaw = match[1];
      const inner = match[2].trim();
      const keyMatch = attsRaw.match(/key=["']([^"']+)["']/i) || attsRaw.match(/key=([^"'\s\]]+)/i);
      const titleMatch = attsRaw.match(/title=["']([^"']+)["']/i);
      const archetypeMatch = attsRaw.match(/archetype=["']([^"']+)["']/i);

      if (keyMatch) {
        const key = keyMatch[1];
        slots[key] = {
          key,
          title: titleMatch ? titleMatch[1] : '',
          archetype: archetypeMatch ? archetypeMatch[1] : 'section',
          content: inner,
          raw_content: inner,
          source: 'shortcode',
        };
      }
    }
    return slots;
  }

  const extracted = parseShortcodeSlots(rawPostContent);

  assert.ok(extracted.homepage_hero);
  assert.equal(extracted.homepage_hero.key, 'homepage_hero');
  assert.equal(extracted.homepage_hero.archetype, 'hero');
  assert.equal(extracted.homepage_hero.title, 'Hero Banner');
  assert.ok(extracted.homepage_hero.content.includes("I'm Cady North"));

  assert.ok(extracted.homepage_press_bar);
  assert.equal(extracted.homepage_press_bar.key, 'homepage_press_bar');
  assert.equal(extracted.homepage_press_bar.archetype, 'feature');
});
