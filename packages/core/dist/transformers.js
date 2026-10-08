/**
 * SlotWire Reusable Transformer Toolkit (`tx`)
 *
 * A collection of pure functional building blocks for extracting, sanitizing,
 * and mapping headless CMS / Divi / Gutenberg / HTML content payloads into
 * strongly-typed SlotWire schema contracts.
 */
import * as divi from './builders/divi.js';
/**
 * Decodes common HTML entities
 */
export function decodeEntities(str) {
    if (!str)
        return '';
    return str
        .replace(/&#8217;/g, "'")
        .replace(/&#8216;/g, "'")
        .replace(/&#8220;/g, '"')
        .replace(/&#8221;/g, '"')
        .replace(/&#8211;/g, '–')
        .replace(/&#8212;/g, '—')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&nbsp;/g, ' ');
}
/**
 * Strips Divi builder, Visual Composer, and generic shortcodes while preserving inner text
 */
export function cleanShortcodes(raw) {
    if (!raw)
        return '';
    return decodeEntities(raw
        .replace(/\[\/?et_pb_[^\]]*\]/g, ' ')
        .replace(/\[\/?wpforms[^\]]*\]/g, ' ')
        .replace(/\[\/?vc_[^\]]*\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim());
}
/**
 * Strips HTML tags and normalizes whitespace
 */
export function stripHtml(html) {
    if (!html)
        return '';
    const clean = html.replace(/<[^>]+>/g, ' ');
    return decodeEntities(clean).replace(/\s+/g, ' ').trim();
}
/**
 * Extracts the first regex match or capture group
 */
export function extractFirst(pattern, text, group = 1) {
    if (!text)
        return null;
    const match = text.match(pattern);
    if (!match)
        return null;
    return (match[group] !== undefined ? match[group] : match[0]).trim();
}
/**
 * Extracts all regex matches or capture groups
 */
export function extractAll(pattern, text, group = 1) {
    if (!text)
        return [];
    const results = [];
    const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    let match;
    while ((match = regex.exec(text)) !== null) {
        const val = match[group] !== undefined ? match[group] : match[0];
        if (val)
            results.push(val.trim());
    }
    return results;
}
/**
 * Extracts all image URLs found in an HTML or shortcode string
 */
export function extractImages(raw) {
    if (!raw)
        return [];
    const matches = raw.match(/https?:\/\/[^\s"'<>\\]+\.(?:jpg|jpeg|png|svg|webp|gif)/gi) || [];
    return Array.from(new Set(matches));
}
/**
 * Extracts heading text by tag name (e.g. 'h1', 'h2')
 */
export function extractHeading(raw, tag = 'h1') {
    if (!raw)
        return null;
    const regex = new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, 'is');
    const match = raw.match(regex);
    return match ? stripHtml(match[1]) : null;
}
/**
 * Extracts button text and URL from Divi shortcode `[et_pb_button ...]` or HTML `<a>`
 */
export function extractButton(raw) {
    if (!raw)
        return null;
    const decoded = decodeEntities(raw);
    // Divi shortcode pattern: quoted or unquoted attributes
    const btnUrlMatch = decoded.match(/button_url=["']([^"']+)["']/i) || decoded.match(/button_url=([^"'\s\]]+)/i);
    const btnTextMatch = decoded.match(/button_text=["']([^"']+)["']/i) || decoded.match(/button_text=([^"'\s\]]+)/i);
    if (btnUrlMatch && btnTextMatch) {
        return {
            url: btnUrlMatch[1].trim().replace(/^["']|["']$/g, ''),
            text: btnTextMatch[1].trim().replace(/^["']|["']$/g, ''),
        };
    }
    // HTML link pattern
    const aMatch = decoded.match(/<a[^>]+href=["']([^"']+)["'][^>]*>(.*?)<\/a>/i);
    if (aMatch) {
        return {
            url: aMatch[1].trim(),
            text: stripHtml(aMatch[2]).trim(),
        };
    }
    return null;
}
/**
 * Splits content into clean text paragraphs
 */
export function extractParagraphs(raw, minLength = 30) {
    if (!raw)
        return [];
    const clean = raw
        .replace(/\[\/?et_pb_[^\]]*\]/g, '\n---P---\n')
        .replace(/<\/p>/gi, '\n---P---\n');
    return clean
        .split('\n---P---\n')
        .map((p) => stripHtml(p))
        .filter((p) => p.length >= minLength);
}
/**
 * Plucks a specific property from an array of objects
 */
export function pluck(items, key) {
    return (items || []).map((item) => item[key]);
}
/**
 * Extracts explicit slot boundaries defined via [slotwire_slot key="..."] shortcodes
 * or Gutenberg <!-- wp:slotwire/slot {"key":"..."} --> container blocks.
 */
export function extractSlotBoundaries(rawContent) {
    const boundaries = {};
    if (!rawContent || typeof rawContent !== 'string')
        return boundaries;
    // 1. Parse Gutenberg container blocks: <!-- wp:slotwire/slot {"key":"..."} -->...<!-- /wp:slotwire/slot -->
    const gbRegex = /<!--\s+wp:slotwire\/slot\s+({[\s\S]*?})\s+-->([\s\S]*?)<!--\s+\/wp:slotwire\/slot\s+-->/gi;
    let gbMatch;
    while ((gbMatch = gbRegex.exec(rawContent)) !== null) {
        try {
            const attrs = JSON.parse(gbMatch[1]);
            const key = String(attrs.key || attrs.slot || '').trim();
            if (key) {
                boundaries[key] = {
                    key,
                    title: attrs.title || '',
                    archetype: attrs.archetype || 'section',
                    content: gbMatch[2].trim(),
                    rawContent: gbMatch[0],
                    source: 'gutenberg',
                    startOffset: gbMatch.index,
                    endOffset: gbMatch.index + gbMatch[0].length,
                    attributes: attrs,
                };
            }
        }
        catch {
            // Ignore invalid JSON in block comment
        }
    }
    // 2. Parse shortcode boundaries: [slotwire_slot key="..."]...[/slotwire_slot]
    const scRegex = /\[slotwire_slot\s+([^\]]*)\]([\s\S]*?)\[\/slotwire_slot\]/gi;
    let scMatch;
    while ((scMatch = scRegex.exec(rawContent)) !== null) {
        const rawAtts = scMatch[1];
        const inner = scMatch[2].trim();
        const keyMatch = rawAtts.match(/key=["']([^"']+)["']/i) || rawAtts.match(/key=([^"'\s\]]+)/i);
        if (keyMatch) {
            const key = keyMatch[1].trim();
            const titleMatch = rawAtts.match(/title=["']([^"']+)["']/i);
            const archetypeMatch = rawAtts.match(/archetype=["']([^"']+)["']/i);
            boundaries[key] = {
                key,
                title: titleMatch ? titleMatch[1].trim() : '',
                archetype: archetypeMatch ? archetypeMatch[1].trim() : 'section',
                content: inner,
                rawContent: scMatch[0],
                source: 'tag',
                startOffset: scMatch.index,
                endOffset: scMatch.index + scMatch[0].length,
                attributes: {
                    key,
                    ...(titleMatch ? { title: titleMatch[1].trim() } : {}),
                    ...(archetypeMatch ? { archetype: archetypeMatch[1].trim() } : {}),
                },
            };
        }
    }
    return boundaries;
}
/**
 * Resolves a single slot boundary by key from a raw document or content string.
 * Checks pre-parsed companion payload (item.slots[slotKey]) first, then scans raw text.
 */
export function getSlotBoundary(itemOrContent, slotKey) {
    if (!itemOrContent)
        return null;
    // 1. Pre-parsed companion dictionary from /wp-json/slotwire/v1/*
    if (itemOrContent.slots && typeof itemOrContent.slots === 'object' && itemOrContent.slots[slotKey]) {
        const s = itemOrContent.slots[slotKey];
        return {
            key: slotKey,
            title: s.title || '',
            archetype: s.archetype || 'section',
            content: s.content || s.raw_content || '',
            rawContent: s.raw_content || s.content || '',
            source: s.source || 'tag',
            attributes: s.attributes || {},
        };
    }
    // 2. Scan raw content string
    const rawText = typeof itemOrContent === 'string'
        ? itemOrContent
        : itemOrContent.raw_content || itemOrContent.content?.rendered || itemOrContent.content || '';
    if (!rawText)
        return null;
    const boundaries = extractSlotBoundaries(rawText);
    return boundaries[slotKey] || null;
}
/**
 * Convenience helper to extract just the inner string content of a slot boundary.
 */
export function getSlotContent(itemOrContent, slotKey, options = {}) {
    const boundary = getSlotBoundary(itemOrContent, slotKey);
    if (boundary) {
        return boundary.content;
    }
    if (options.required) {
        const docId = itemOrContent?.slug || itemOrContent?.id || 'unknown';
        throw new Error(`[SlotWire Contract Error] Missing required slot boundary for '${slotKey}' in document '${docId}'.\n` +
            `Remediation:\n` +
            `  Open this post in WordPress and wrap the section in:\n` +
            `    [slotwire_slot key="${slotKey}"] ... [/slotwire_slot]\n` +
            `  Or insert the 'SlotWire Slot' Gutenberg block and set the key to '${slotKey}'.`);
    }
    return null;
}
/**
 * Creates a decoupled two-phase slot transformer pipeline:
 * Phase 1: Boundary determination (tag-first, detector-fallback)
 * Phase 2: Content sanitization and schema shaping
 */
export function createSlotPipeline(definition) {
    const slotKey = definition.slotKey;
    const targetKey = definition.boundaryKey || slotKey;
    const pipeline = (rawItem, context) => {
        // 1. Check for explicit boundary tag (completely bypasses detector)
        const boundary = getSlotBoundary(rawItem, targetKey);
        if (boundary) {
            const res = definition.transform(boundary.content, {
                slotKey,
                collection: context?.collection || '',
                provider: context?.provider,
                archetype: boundary.archetype || context?.archetype,
            });
            if (res && typeof res === 'object') {
                try {
                    Object.defineProperty(res, '__slotwire_boundary', {
                        value: boundary.source || 'tag',
                        enumerable: false,
                        writable: true,
                    });
                    const docId = rawItem?.id || rawItem?.ID;
                    if (docId !== undefined && docId !== null) {
                        Object.defineProperty(res, '__slotwire_doc_id', {
                            value: String(docId),
                            enumerable: false,
                            writable: true,
                        });
                    }
                    const docSlug = rawItem?.slug || rawItem?.post_name;
                    if (docSlug) {
                        Object.defineProperty(res, '__slotwire_doc_slug', {
                            value: String(docSlug),
                            enumerable: false,
                            writable: true,
                        });
                    }
                }
                catch { }
            }
            return res;
        }
        // 2. Fallback to heuristic detector if provided and boundaries not strictly required
        if (definition.detectBoundary && !definition.requireBoundary) {
            const detectedSlice = definition.detectBoundary(rawItem);
            if (detectedSlice !== null && detectedSlice !== undefined) {
                const res = definition.transform(detectedSlice, {
                    slotKey,
                    collection: context?.collection || '',
                    provider: context?.provider,
                    archetype: context?.archetype,
                });
                if (res && typeof res === 'object') {
                    try {
                        Object.defineProperty(res, '__slotwire_boundary', {
                            value: 'heuristic',
                            enumerable: false,
                            writable: true,
                        });
                        const docId = rawItem?.id || rawItem?.ID;
                        if (docId !== undefined && docId !== null) {
                            Object.defineProperty(res, '__slotwire_doc_id', {
                                value: String(docId),
                                enumerable: false,
                                writable: true,
                            });
                        }
                        const docSlug = rawItem?.slug || rawItem?.post_name;
                        if (docSlug) {
                            Object.defineProperty(res, '__slotwire_doc_slug', {
                                value: String(docSlug),
                                enumerable: false,
                                writable: true,
                            });
                        }
                    }
                    catch { }
                }
                return res;
            }
        }
        // 3. Fail fast and hard
        const docId = rawItem?.slug || rawItem?.id || 'unknown';
        throw new Error(`[SlotWire Contract Error] Missing required slot boundary for '${slotKey}' in document '${docId}'.\n` +
            `Remediation:\n` +
            `  Open this post in WordPress and wrap the section in:\n` +
            `    [slotwire_slot key="${targetKey}"] ... [/slotwire_slot]\n` +
            `  Or insert the 'SlotWire Slot' Gutenberg block and set the key to '${targetKey}'.`);
    };
    pipeline.definition = definition;
    return pipeline;
}
/**
 * Uses detectBoundary functions to compute non-overlapping slot spans in monolithic content
 * and wraps them in clean [slotwire_slot] tags, generating cut/paste text and a visual diff.
 */
export function reconstituteBoundedContent(rawContent, slotRules) {
    if (!rawContent) {
        return { reconstitutedContent: '', diff: '', detectedSlots: [], missedSlots: [] };
    }
    const existingBoundaries = extractSlotBoundaries(rawContent);
    const spans = [];
    const detectedSlots = [];
    const missedSlots = [];
    for (const rule of slotRules) {
        // If already tagged, record as detected and do not duplicate
        if (existingBoundaries[rule.key]) {
            detectedSlots.push(rule.key);
            continue;
        }
        const slice = rule.detectBoundary(rawContent);
        if (slice && slice.trim().length > 0) {
            const idx = rawContent.indexOf(slice);
            if (idx !== -1) {
                spans.push({
                    key: rule.key,
                    title: rule.title,
                    archetype: rule.archetype,
                    startIndex: idx,
                    endIndex: idx + slice.length,
                    slice,
                });
                detectedSlots.push(rule.key);
            }
            else {
                missedSlots.push(rule.key);
            }
        }
        else {
            missedSlots.push(rule.key);
        }
    }
    // Sort spans in ascending order by startIndex
    spans.sort((a, b) => a.startIndex - b.startIndex);
    // Filter out any overlapping spans to avoid corrupting markup
    const nonOverlappingSpans = [];
    let lastEnd = -1;
    for (const span of spans) {
        if (span.startIndex >= lastEnd) {
            nonOverlappingSpans.push(span);
            lastEnd = span.endIndex;
        }
        else {
            missedSlots.push(span.key);
            const detIdx = detectedSlots.indexOf(span.key);
            if (detIdx !== -1)
                detectedSlots.splice(detIdx, 1);
        }
    }
    // Interleave tags from end to start to preserve string indices
    let output = rawContent;
    const sortedDesc = [...nonOverlappingSpans].sort((a, b) => b.startIndex - a.startIndex);
    for (const span of sortedDesc) {
        const openTag = `[slotwire_slot key="${span.key}"${span.archetype ? ` archetype="${span.archetype}"` : ''}${span.title ? ` title="${span.title}"` : ''}]\n`;
        const closeTag = `\n[/slotwire_slot]`;
        output =
            output.slice(0, span.startIndex) +
                openTag +
                output.slice(span.startIndex, span.endIndex) +
                closeTag +
                output.slice(span.endIndex);
    }
    // Generate unified diff summary
    const diffLines = [];
    diffLines.push('--- original');
    diffLines.push('+++ reconstituted');
    for (const span of nonOverlappingSpans) {
        diffLines.push(`+ [slotwire_slot key="${span.key}"]`);
        diffLines.push(`  ${span.slice.slice(0, 80).replace(/\n/g, ' ')}...`);
        diffLines.push(`+ [/slotwire_slot]`);
    }
    return {
        reconstitutedContent: output,
        diff: diffLines.join('\n'),
        detectedSlots,
        missedSlots,
    };
}
/**
 * Packages all composite pages and their partitioned slices into a virtual filesystem dictionary
 * ready for zip streaming or disk persistence.
 */
export function generateCompositeZipFiles(pages) {
    const files = {};
    files['README.md'] = `# SlotWire Composite Content Export\n\n` +
        `This package contains isolated slot files and complete drop-in cut/paste documents for WordPress.\n\n` +
        `## Directory Structure:\n` +
        `- /pages/{slug}/full-reconstituted-post.html: Drop-in text with [slotwire_slot] boundary tags for WordPress editor.\n` +
        `- /pages/{slug}/slots/{slotKey}.html: Isolated markup slice for each slot.\n` +
        `- /slottd-import/: Structured JSON records ready for direct import into SlottD (Cloudflare D1) or Astro Content Layer.\n`;
    for (const page of pages) {
        const pageDir = `pages/${page.slug}`;
        files[`${pageDir}/full-reconstituted-post.html`] = page.fullReconstitutedContent;
        if (page.diff) {
            files[`${pageDir}/diff.txt`] = page.diff;
        }
        for (const slot of page.slots) {
            files[`${pageDir}/slots/${slot.key}.html`] = slot.content;
            if (slot.data) {
                files[`slottd-import/page_sections/${page.slug}-${slot.key}.json`] = JSON.stringify({
                    page_slug: page.slug,
                    section_key: slot.key,
                    ...slot.data,
                }, null, 2);
            }
        }
    }
    return files;
}
/**
 * Zero-dependency PKZIP buffer generator.
 * Encodes a virtual filesystem dictionary into a valid standard ZIP binary buffer.
 */
export function createZipBuffer(files) {
    const fileEntries = [];
    function computeCrc32(data) {
        let crc = ~0;
        for (let i = 0; i < data.length; i++) {
            crc ^= data[i];
            for (let j = 0; j < 8; j++) {
                crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
            }
        }
        return ~crc >>> 0;
    }
    const localHeaders = [];
    let currentOffset = 0;
    for (const [filename, content] of Object.entries(files)) {
        const nameBytes = new TextEncoder().encode(filename.replace(/^\/+/, ''));
        const contentBytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
        const crc = computeCrc32(contentBytes);
        const localHeader = new Uint8Array(30 + nameBytes.length + contentBytes.length);
        const view = new DataView(localHeader.buffer);
        view.setUint32(0, 0x04034b50, true);
        view.setUint16(4, 20, true);
        view.setUint16(6, 0, true);
        view.setUint16(8, 0, true);
        view.setUint16(10, 0, true);
        view.setUint16(12, 0, true);
        view.setUint32(14, crc, true);
        view.setUint32(18, contentBytes.length, true);
        view.setUint32(22, contentBytes.length, true);
        view.setUint16(26, nameBytes.length, true);
        view.setUint16(28, 0, true);
        localHeader.set(nameBytes, 30);
        localHeader.set(contentBytes, 30 + nameBytes.length);
        fileEntries.push({
            nameBytes,
            contentBytes,
            crc,
            offset: currentOffset,
        });
        localHeaders.push(localHeader);
        currentOffset += localHeader.length;
    }
    const centralDirHeaders = [];
    const centralDirStartOffset = currentOffset;
    for (const entry of fileEntries) {
        const cdHeader = new Uint8Array(46 + entry.nameBytes.length);
        const view = new DataView(cdHeader.buffer);
        view.setUint32(0, 0x02014b50, true);
        view.setUint16(4, 20, true);
        view.setUint16(6, 20, true);
        view.setUint16(8, 0, true);
        view.setUint16(10, 0, true);
        view.setUint16(12, 0, true);
        view.setUint32(16, entry.crc, true);
        view.setUint32(20, entry.contentBytes.length, true);
        view.setUint32(24, entry.contentBytes.length, true);
        view.setUint16(28, entry.nameBytes.length, true);
        view.setUint16(30, 0, true);
        view.setUint16(32, 0, true);
        view.setUint16(34, 0, true);
        view.setUint16(36, 0, true);
        view.setUint32(38, 0, true);
        view.setUint32(42, entry.offset, true);
        cdHeader.set(entry.nameBytes, 46);
        centralDirHeaders.push(cdHeader);
        currentOffset += cdHeader.length;
    }
    const centralDirSize = currentOffset - centralDirStartOffset;
    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 0x06054b50, true);
    eocdView.setUint16(4, 0, true);
    eocdView.setUint16(6, 0, true);
    eocdView.setUint16(8, fileEntries.length, true);
    eocdView.setUint16(10, fileEntries.length, true);
    eocdView.setUint32(12, centralDirSize, true);
    eocdView.setUint32(16, centralDirStartOffset, true);
    eocdView.setUint16(20, 0, true);
    const totalLength = currentOffset + eocd.length;
    const result = new Uint8Array(totalLength);
    let pos = 0;
    for (const lh of localHeaders) {
        result.set(lh, pos);
        pos += lh.length;
    }
    for (const cd of centralDirHeaders) {
        result.set(cd, pos);
        pos += cd.length;
    }
    result.set(eocd, pos);
    return result;
}
/**
 * Grouped `tx` namespace for concise import and usage:
 * `import { tx } from '@slotwire/core';`
 */
export const tx = {
    decodeEntities,
    cleanShortcodes,
    stripHtml,
    extractFirst,
    extractAll,
    extractImages,
    extractHeading,
    extractButton,
    extractParagraphs,
    pluck,
    extractSlotBoundaries,
    getSlotBoundary,
    getSlotContent,
    createSlotPipeline,
    reconstituteBoundedContent,
    generateCompositeZipFiles,
    createZipBuffer,
    divi,
};
//# sourceMappingURL=transformers.js.map