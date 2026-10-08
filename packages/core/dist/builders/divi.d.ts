/**
 * SlotWire Divi Builder Module
 *
 * Dedicated parser for extracting structured layouts, blurbs, images,
 * and visibility state from Elegant Themes Divi shortcodes.
 */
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
export declare function isDiviVisible(raw: string, options?: DiviVisibilityOptions): boolean;
/**
 * Extracts attribute values from a shortcode string (supporting single quotes, double quotes, HTML entities, and unquoted values).
 */
export declare function extractShortcodeAttr(tagContent: string, attrName: string): string | null;
/**
 * Parses all [et_pb_image ...] modules from Divi content.
 * Automatically extracts image src, destination URL, alt text, and title.
 */
export declare function parseDiviImages(content: string, options?: DiviVisibilityOptions): DiviImageItem[];
/**
 * Parses all Divi blurbs and column card structures.
 * Supports both standalone [et_pb_blurb] and columns containing a blurb plus an [et_pb_button].
 */
export declare function parseDiviBlurbs(content: string, options?: DiviVisibilityOptions): DiviBlurbItem[];
/**
 * Extracts top-level [et_pb_section] blocks from raw Divi content.
 */
export declare function extractDiviSections(content: string, options?: DiviVisibilityOptions): DiviSectionItem[];
//# sourceMappingURL=divi.d.ts.map