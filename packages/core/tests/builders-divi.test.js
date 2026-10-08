import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tx } from '../dist/index.js';

test('tx.divi.isDiviVisible: suppresses disabled modules and respects headless_only', () => {
  // Normal visible block
  assert.equal(tx.divi.isDiviVisible('[et_pb_section admin_label="Hero"]'), true);

  // Divi disabled attribute variations
  assert.equal(tx.divi.isDiviVisible('[et_pb_section disabled="on"]'), false);
  assert.equal(tx.divi.isDiviVisible('[et_pb_section disabled=&#8221;on&#8221;]'), false);
  assert.equal(tx.divi.isDiviVisible('[et_pb_section disabled_on="on|on|on"]'), false);
  assert.equal(tx.divi.isDiviVisible('[et_pb_row style="display: none;"]'), false);

  // Headless only bypass when allowed
  const headlessTag = '[slotwire_slot key="book_frameworks" headless_only="true"][et_pb_section disabled="on" disabled_on="on|on|on"]';
  assert.equal(tx.divi.isDiviVisible(headlessTag, { allowHeadlessOnly: false }), false);
  assert.equal(tx.divi.isDiviVisible(headlessTag, { allowHeadlessOnly: true }), true);
});

test('tx.divi.parseDiviImages: extracts all images and metadata from Divi markup', () => {
  const section4Content = `
    [et_pb_row column_structure="1_5,1_5,1_5,1_5,1_5" _builder_version="4.16" max_height="100px" global_colors_info="{}"]
    [et_pb_column type="1_5" _builder_version="4.16" global_colors_info="{}"][et_pb_image src="https://cadynorth.com/wp-content/uploads/2026/09/The-Wall-Street-Journal-Logo-scaled.png" title_text="The-Wall-Street-Journal-Logo" url="https://www.wsj.com/personal-finance/mini-retirements-career-breaks-travel-volunteer-ab5ce6f3" url_new_window="on" _builder_version="4.27.8"][/et_pb_image][/et_pb_column]
    [et_pb_column type="1_5" _builder_version="4.16" global_colors_info="{}"][et_pb_image src="https://cadynorth.com/wp-content/uploads/2020/06/Screen-Shot-2020-06-15-at-12.15.26-PM.png" title_text="Screen Shot 2020-06-15 at 12.15.26 PM" url="https://www.businessinsider.com/things-you-probably-didnt-know-a-financial-planner-could-do-for-you?r=DE&IR=T" url_new_window="on" _builder_version="4.27.8"][/et_pb_image][/et_pb_column]
    [et_pb_column type="1_5" _builder_version="4.16" global_colors_info="{}"][et_pb_image src="https://cadynorth.com/wp-content/uploads/2026/09/fortune-logo-2016-840×485-1.jpeg" title_text="fortune-logo-2016-840×485" url="https://fortune.com/2024/11/22/ceo-executive-sabbatical-gap-year/" url_new_window="on" _builder_version="4.27.8"][/et_pb_image][/et_pb_column]
    [et_pb_column type="1_5" _builder_version="4.16" global_colors_info="{}"][et_pb_image src="https://cadynorth.com/wp-content/uploads/2020/06/washington-post-white-logo.png" title_text="washington post white logo" url="https://www.washingtonpost.com/sf/brand-connect/allstate/balancing-act/" url_new_window="on" _builder_version="4.16"][/et_pb_image][/et_pb_column]
    [et_pb_column type="1_5" _builder_version="4.16" global_colors_info="{}"][et_pb_image src="https://cadynorth.com/wp-content/uploads/2021/02/Screen-Shot-2021-02-09-at-7.32.50-AM.png" alt="shoutout socal" title_text="shoutout socal logo" url="https://shoutoutsocal.com/meet-cady-north-financial-advisor-and-author/" url_new_window="on" _builder_version="4.16"][/et_pb_image][/et_pb_column]
    [/et_pb_row]
  `;

  const images = tx.divi.parseDiviImages(section4Content);
  assert.equal(images.length, 5);

  assert.equal(images[0].title, 'The Wall Street Journal');
  assert.ok(images[0].src.includes('The-Wall-Street-Journal-Logo'));
  assert.ok(images[0].url.includes('wsj.com'));

  assert.equal(images[1].title, 'Business Insider');
  assert.ok(images[1].url.includes('businessinsider.com'));

  assert.equal(images[2].title, 'Fortune');
  assert.ok(images[2].url.includes('fortune.com'));

  assert.equal(images[3].title, 'The Washington Post');
  assert.ok(images[3].url.includes('washingtonpost.com'));

  assert.equal(images[4].title, 'Shoutout SoCal');
  assert.ok(images[4].url.includes('shoutoutsocal.com'));
});

test('tx.divi.parseDiviBlurbs: extracts columns with blurbs and buttons', () => {
  const section3Content = `
    [et_pb_row column_structure="1_3,1_3,1_3" make_equal="on" _builder_version="4.16" global_colors_info="{}"]
    [et_pb_column type="1_3" _builder_version="4.16" background_color="#a1a87e" global_colors_info="{}"]
    [et_pb_blurb title="Blog" _builder_version="4.16"]
    <p>I write about money, mindset, work culture, and sabbaticals</p>
    [/et_pb_blurb]
    [et_pb_button button_url="https://cadynorth.com/blog" button_text="Learn More" _builder_version="4.16"][/et_pb_button]
    [/et_pb_column]
    [et_pb_column type="1_3" _builder_version="4.16" background_color="#bcc493" global_colors_info="{}"]
    [et_pb_blurb title="Book" _builder_version="4.16"]
    <p><em>The Resiliency Effect</em>: How To Own Your Adversity to Act on Your Biggest Dreams</p>
    [/et_pb_blurb]
    [et_pb_button button_url="https://www.amazon.com/dp/B08PVZ8BTT" url_new_window="on" button_text="Learn More" _builder_version="4.16"][/et_pb_button]
    [/et_pb_column]
    [et_pb_column type="1_3" _builder_version="4.16" background_color="#ccd6a0" global_colors_info="{}"]
    [et_pb_blurb title="Speaking" _builder_version="4.16"]
    <p>Invite Cady to speak at your next workshop, event or gathering</p>
    [/et_pb_blurb]
    [et_pb_button button_url="https://cadynorth.com/events-and-media-inquiries" button_text="Learn More" _builder_version="4.16"][/et_pb_button]
    [/et_pb_column]
    [/et_pb_row]
  `;

  const blurbs = tx.divi.parseDiviBlurbs(section3Content);
  assert.equal(blurbs.length, 3);

  assert.equal(blurbs[0].title, 'Blog');
  assert.ok(blurbs[0].description.includes('sabbaticals'));
  assert.equal(blurbs[0].buttonText, 'Learn More');
  assert.equal(blurbs[0].buttonUrl, 'https://cadynorth.com/blog');

  assert.equal(blurbs[1].title, 'Book');
  assert.ok(blurbs[1].description.includes('The Resiliency Effect'));
  assert.equal(blurbs[1].buttonUrl, 'https://www.amazon.com/dp/B08PVZ8BTT');

  assert.equal(blurbs[2].title, 'Speaking');
  assert.ok(blurbs[2].description.includes('Invite Cady to speak'));
  assert.equal(blurbs[2].buttonUrl, 'https://cadynorth.com/events-and-media-inquiries');
});
