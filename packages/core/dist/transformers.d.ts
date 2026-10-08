/**
 * SlotWire Reusable Transformer Toolkit (`tx`)
 *
 * A collection of pure functional building blocks for extracting, sanitizing,
 * and mapping headless CMS / Divi / Gutenberg / HTML content payloads into
 * strongly-typed SlotWire schema contracts.
 */
import type { SlotBoundary, SlotTransformerDefinition, SlotTransformer } from './types.js';
import * as divi from './builders/divi.js';
export interface ButtonExtraction {
    text: string;
    url: string;
}
/**
 * Decodes common HTML entities
 */
export declare function decodeEntities(str: string): string;
/**
 * Strips Divi builder, Visual Composer, and generic shortcodes while preserving inner text
 */
export declare function cleanShortcodes(raw: string): string;
/**
 * Strips HTML tags and normalizes whitespace
 */
export declare function stripHtml(html: string): string;
/**
 * Extracts the first regex match or capture group
 */
export declare function extractFirst(pattern: RegExp, text: string, group?: number): string | null;
/**
 * Extracts all regex matches or capture groups
 */
export declare function extractAll(pattern: RegExp, text: string, group?: number): string[];
/**
 * Extracts all image URLs found in an HTML or shortcode string
 */
export declare function extractImages(raw: string): string[];
/**
 * Extracts heading text by tag name (e.g. 'h1', 'h2')
 */
export declare function extractHeading(raw: string, tag?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'): string | null;
/**
 * Extracts button text and URL from Divi shortcode `[et_pb_button ...]` or HTML `<a>`
 */
export declare function extractButton(raw: string): ButtonExtraction | null;
/**
 * Splits content into clean text paragraphs
 */
export declare function extractParagraphs(raw: string, minLength?: number): string[];
/**
 * Plucks a specific property from an array of objects
 */
export declare function pluck<T extends Record<string, any>, K extends keyof T>(items: T[], key: K): Array<T[K]>;
/**
 * Extracts explicit slot boundaries defined via [slotwire_slot key="..."] shortcodes
 * or Gutenberg <!-- wp:slotwire/slot {"key":"..."} --> container blocks.
 */
export declare function extractSlotBoundaries(rawContent: string): Record<string, SlotBoundary>;
/**
 * Resolves a single slot boundary by key from a raw document or content string.
 * Checks pre-parsed companion payload (item.slots[slotKey]) first, then scans raw text.
 */
export declare function getSlotBoundary(itemOrContent: any, slotKey: string): SlotBoundary | null;
/**
 * Convenience helper to extract just the inner string content of a slot boundary.
 */
export declare function getSlotContent(itemOrContent: any, slotKey: string, options?: {
    required?: boolean;
}): string | null;
/**
 * Creates a decoupled two-phase slot transformer pipeline:
 * Phase 1: Boundary determination (tag-first, detector-fallback)
 * Phase 2: Content sanitization and schema shaping
 */
export declare function createSlotPipeline<TData = any>(definition: SlotTransformerDefinition<TData>): SlotTransformer<any, TData> & {
    definition: SlotTransformerDefinition<TData>;
};
export interface ReconstitutionSlotRule {
    key: string;
    title?: string;
    archetype?: string;
    detectBoundary: (raw: any) => string | null;
}
export interface ReconstitutionResult {
    reconstitutedContent: string;
    diff: string;
    detectedSlots: string[];
    missedSlots: string[];
}
/**
 * Uses detectBoundary functions to compute non-overlapping slot spans in monolithic content
 * and wraps them in clean [slotwire_slot] tags, generating cut/paste text and a visual diff.
 */
export declare function reconstituteBoundedContent(rawContent: string, slotRules: ReconstitutionSlotRule[]): ReconstitutionResult;
export interface CompositePageExport {
    id: string | number;
    slug: string;
    title?: string;
    fullReconstitutedContent: string;
    diff?: string;
    slots: Array<{
        key: string;
        content: string;
        data?: any;
    }>;
}
/**
 * Packages all composite pages and their partitioned slices into a virtual filesystem dictionary
 * ready for zip streaming or disk persistence.
 */
export declare function generateCompositeZipFiles(pages: CompositePageExport[]): Record<string, string>;
/**
 * Zero-dependency PKZIP buffer generator.
 * Encodes a virtual filesystem dictionary into a valid standard ZIP binary buffer.
 */
export declare function createZipBuffer(files: Record<string, string | Uint8Array>): Uint8Array;
/**
 * Grouped `tx` namespace for concise import and usage:
 * `import { tx } from '@slotwire/core';`
 */
export declare const tx: {
    decodeEntities: typeof decodeEntities;
    cleanShortcodes: typeof cleanShortcodes;
    stripHtml: typeof stripHtml;
    extractFirst: typeof extractFirst;
    extractAll: typeof extractAll;
    extractImages: typeof extractImages;
    extractHeading: typeof extractHeading;
    extractButton: typeof extractButton;
    extractParagraphs: typeof extractParagraphs;
    pluck: typeof pluck;
    extractSlotBoundaries: typeof extractSlotBoundaries;
    getSlotBoundary: typeof getSlotBoundary;
    getSlotContent: typeof getSlotContent;
    createSlotPipeline: typeof createSlotPipeline;
    reconstituteBoundedContent: typeof reconstituteBoundedContent;
    generateCompositeZipFiles: typeof generateCompositeZipFiles;
    createZipBuffer: typeof createZipBuffer;
    divi: typeof divi;
};
//# sourceMappingURL=transformers.d.ts.map