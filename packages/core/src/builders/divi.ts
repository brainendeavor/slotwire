/**
 * SlotWire Divi Builder Module
 *
 * Dedicated parser for extracting structured layouts, blurbs, images,
 * and visibility state from Elegant Themes Divi shortcodes.
 */

import { decodeEntities, stripHtml, cleanShortcodes } from '../transformers.js';

export interface DiviVisibilityOptions {
  /**
   * If true, elements marked with headless_only="true" will be treated as visible
   * even if they have native Divi disabled attributes (disabled="on" or disabled_on="on|on|on").
   */
  allowHeadlessOnly?: boolean;
}

export interface DiviImageItem {
  src: string;
  url?: string;
  title?: string;
  title_text?: string;
  alt?: string;
  align?: string;
}

export interface DiviBlurbItem {
  title: string;
  description: string;
  buttonText?: string;
  buttonUrl?: string;
  icon?: string;
  backgroundColor?: string;
}

export interface DiviSectionItem {
  adminLabel: string;
  raw: string;
  innerContent: string;
  isVisible: boolean;
  isHeadlessOnly: boolean;
}

/**
 * Determines whether a Divi shortcode block is visible.
 * Suppresses sections, rows, or modules where disabled="on" or disabled_on="on|on|on".
 *
 * When allowHeadlessOnly is true, sections explicitly wrapped or flagged with
 * headless_only="true" are preserved for headless Astro rendering while remaining
 * suppressed from the legacy Divi frontend.
 */
export function isDiviVisible(raw: string, options: DiviVisibilityOptions = {}): boolean {
  if (!raw || typeof raw !== 'string') return false;

  // 1. If designated as headless_only and the caller allows headless blocks, it is visible to headless
  if (options.allowHeadlessOnly && /headless_only=(?:\"|')true(?:\"|')/i.test(raw)) {
    return true;
  }

  // 2. Check Divi native disabled attributes
  // disabled="on"
  if (/disabled=(?:&#8221;|\"|')on(?:&#8221;|\"|')/i.test(raw)) {
    return false;
  }

  // disabled_on="on|on|on" (disabled across phone, tablet, and desktop)
  if (/disabled_on=(?:&#8221;|\"|')on\|on\|on(?:&#8221;|\"|')/i.test(raw)) {
    return false;
  }

  // Inline CSS display: none
  if (/display:\s*none/i.test(raw)) {
    return false;
  }

  return true;
}

/**
 * Extracts attribute values from a shortcode string (supporting single quotes, double quotes, HTML entities, and unquoted values).
 */
export function extractShortcodeAttr(tagContent: string, attrName: string): string | null {
  if (!tagContent) return null;
  const decoded = decodeEntities(tagContent);
  const regex = new RegExp(`${attrName}=(?:["']([^"']*)["']|([^\\s\\]]+))`, 'i');
  const match = decoded.match(regex);
  if (!match) return null;
  const val = match[1] !== undefined ? match[1] : match[2];
  return val ? val.trim() : null;
}

/**
 * Parses all [et_pb_image ...] modules from Divi content.
 * Automatically extracts image src, destination URL, alt text, and title.
 */
export function parseDiviImages(content: string, options: DiviVisibilityOptions = {}): DiviImageItem[] {
  if (!content) return [];
  const items: DiviImageItem[] = [];

  const imageRegex = /\[et_pb_image\s+([^\]]*)(?:\/\]|\](?:[\s\S]*?\[\/et_pb_image\])?)/gi;
  let match: RegExpExecArray | null;

  while ((match = imageRegex.exec(content)) !== null) {
    const rawTag = match[0];
    const rawAttrs = match[1];

    if (!isDiviVisible(rawTag, options)) {
      continue;
    }

    const src = extractShortcodeAttr(rawAttrs, 'src');
    if (!src) continue;

    const url = extractShortcodeAttr(rawAttrs, 'url') || undefined;
    const titleText = extractShortcodeAttr(rawAttrs, 'title_text') || undefined;
    const alt = extractShortcodeAttr(rawAttrs, 'alt') || undefined;
    const align = extractShortcodeAttr(rawAttrs, 'align') || undefined;

    // Derive a clean display title: prioritize known media hosts, then alt/titleText
    let title = '';
    if (url) {
      try {
        const parsedUrl = new URL(url);
        const host = parsedUrl.hostname.replace(/^www\./, '');
        if (host.includes('wsj.com')) title = 'The Wall Street Journal';
        else if (host.includes('businessinsider.com')) title = 'Business Insider';
        else if (host.includes('fortune.com')) title = 'Fortune';
        else if (host.includes('washingtonpost.com')) title = 'The Washington Post';
        else if (host.includes('shoutoutsocal.com')) title = 'Shoutout SoCal';
      } catch {
        // ignore invalid URL
      }
    }

    if (!title) {
      title = (alt || titleText || '')
        .replace(/-scaled$/i, '')
        .replace(/[-_]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    items.push({
      src,
      url,
      title: title || undefined,
      title_text: titleText,
      alt,
      align,
    });
  }

  return items;
}

/**
 * Parses all Divi blurbs and column card structures.
 * Supports both standalone [et_pb_blurb] and columns containing a blurb plus an [et_pb_button].
 */
export function parseDiviBlurbs(content: string, options: DiviVisibilityOptions = {}): DiviBlurbItem[] {
  if (!content) return [];
  const items: DiviBlurbItem[] = [];

  // 1. Try parsing by column structure first (so buttons within the same column are grouped with their blurb)
  const columnRegex = /\[et_pb_column\s+([^\]]*)\]([\s\S]*?)\[\/et_pb_column\]/gi;
  let colMatch: RegExpExecArray | null;
  let parsedFromColumns = false;

  while ((colMatch = columnRegex.exec(content)) !== null) {
    const colAttrs = colMatch[1];
    const colInner = colMatch[2];

    if (!isDiviVisible(colAttrs, options)) {
      continue;
    }

    const blurbMatch = colInner.match(/\[et_pb_blurb\s+([^\]]*)\]([\s\S]*?)\[\/et_pb_blurb\]/i);
    if (!blurbMatch) continue;

    parsedFromColumns = true;
    const blurbAttrs = blurbMatch[1];
    const blurbInner = blurbMatch[2];

    if (!isDiviVisible(blurbAttrs, options)) {
      continue;
    }

    const title = extractShortcodeAttr(blurbAttrs, 'title') || '';
    const description = cleanShortcodes(blurbInner);

    // Look for button inside the same column
    let btnText: string | undefined;
    let btnUrl: string | undefined;

    const btnMatch = colInner.match(/\[et_pb_button\s+([^\]]*)\]/i);
    if (btnMatch) {
      btnText = extractShortcodeAttr(btnMatch[1], 'button_text') || undefined;
      btnUrl = extractShortcodeAttr(btnMatch[1], 'button_url') || undefined;
    } else {
      // Check if blurb itself has url
      btnUrl = extractShortcodeAttr(blurbAttrs, 'url') || undefined;
      if (btnUrl) btnText = 'Learn More';
    }

    const bgColor = extractShortcodeAttr(colAttrs, 'background_color') || undefined;
    const icon = extractShortcodeAttr(blurbAttrs, 'font_icon') || undefined;

    items.push({
      title,
      description,
      buttonText: btnText,
      buttonUrl: btnUrl,
      icon,
      backgroundColor: bgColor,
    });
  }

  // 2. If no column-wrapped blurbs were found, parse standalone [et_pb_blurb]
  if (!parsedFromColumns) {
    const standaloneBlurbRegex = /\[et_pb_blurb\s+([^\]]*)\]([\s\S]*?)\[\/et_pb_blurb\]/gi;
    let sMatch: RegExpExecArray | null;

    while ((sMatch = standaloneBlurbRegex.exec(content)) !== null) {
      const bAttrs = sMatch[1];
      const bInner = sMatch[2];

      if (!isDiviVisible(bAttrs, options)) {
        continue;
      }

      const title = extractShortcodeAttr(bAttrs, 'title') || '';
      const description = cleanShortcodes(bInner);
      const url = extractShortcodeAttr(bAttrs, 'url') || undefined;
      const icon = extractShortcodeAttr(bAttrs, 'font_icon') || undefined;

      items.push({
        title,
        description,
        buttonText: url ? 'Learn More' : undefined,
        buttonUrl: url,
        icon,
      });
    }
  }

  return items;
}

/**
 * Extracts top-level [et_pb_section] blocks from raw Divi content.
 */
export function extractDiviSections(content: string, options: DiviVisibilityOptions = {}): DiviSectionItem[] {
  if (!content) return [];
  const sections: DiviSectionItem[] = [];

  const sectionRegex = /\[et_pb_section\s+([^\]]*)\]([\s\S]*?)\[\/et_pb_section\]/gi;
  let match: RegExpExecArray | null;

  while ((match = sectionRegex.exec(content)) !== null) {
    const attrs = match[1];
    const inner = match[2];
    const adminLabel = extractShortcodeAttr(attrs, 'admin_label') || '';
    const isVisible = isDiviVisible(attrs, options);
    const isHeadlessOnly = /headless_only=(?:\"|')true(?:\"|')/i.test(match[0]);

    sections.push({
      adminLabel,
      raw: match[0],
      innerContent: inner,
      isVisible,
      isHeadlessOnly,
    });
  }

  return sections;
}
