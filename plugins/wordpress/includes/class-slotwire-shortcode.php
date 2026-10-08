<?php
/**
 * SlotWire Boundary Shortcode & Editor Integration
 *
 * Implements [slotwire_slot key="..."] shortcode boundary tag.
 * On traditional WordPress themes, cleanly unwraps inner content via do_shortcode()
 * ensuring zero tag leakage to site visitors.
 * In the WordPress Editor (Gutenberg & Classic), provides visual boundaries and auto-discovery.
 *
 * @package SlotwireHeadless
 */

if (!defined('ABSPATH')) {
    exit;
}

class Slotwire_Shortcode {

    /**
     * Registers shortcodes and admin editor hooks.
     */
    public function init() {
        add_shortcode('slotwire_slot', [$this, 'render_shortcode']);

        // Admin editor assets
        add_action('enqueue_block_editor_assets', [$this, 'enqueue_block_editor_assets']);
        add_action('admin_print_footer_scripts', [$this, 'register_quicktags']);
        add_action('admin_enqueue_scripts', [$this, 'enqueue_editor_styles']);
    }

    /**
     * Shortcode render handler.
     *
     * Unconditionally unwraps the inner content so visitors to the WordPress site
     * never see technical [slotwire_slot] tags.
     *
     * @param array       $atts    Shortcode attributes.
     * @param string|null $content Enclosed content.
     * @return string Unwrapped inner content.
     */
    public function render_shortcode($atts, $content = null) {
        if (null === $content) {
            return '';
        }

        $atts = shortcode_atts([
            'key'           => '',
            'archetype'     => '',
            'title'         => '',
            'headless_only' => false,
            'hidden'        => false,
        ], $atts, 'slotwire_slot');

        // If designated as headless-only or hidden, suppress completely from traditional WordPress frontend
        $is_headless_only = filter_var($atts['headless_only'], FILTER_VALIDATE_BOOLEAN) || filter_var($atts['hidden'], FILTER_VALIDATE_BOOLEAN);
        if ($is_headless_only) {
            return '';
        }

        // On the WordPress frontend theme, cleanly evaluate and return inner content.
        return do_shortcode($content);
    }

    /**
     * Enqueues Gutenberg container block assets.
     */
    public function enqueue_block_editor_assets() {
        wp_enqueue_script(
            'slotwire-block-slot-container',
            SLOTWIRE_PLUGIN_URL . 'assets/js/blocks/slot-container.js',
            ['wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-data', 'wp-i18n'],
            SLOTWIRE_VERSION,
            true
        );

        wp_enqueue_style(
            'slotwire-editor-boundaries-css',
            SLOTWIRE_PLUGIN_URL . 'assets/css/editor-boundaries.css',
            [],
            SLOTWIRE_VERSION
        );

        // Pass active slot catalog and REST endpoint to block editor
        $frontend_url = get_option('slotwire_frontend_url', '');
        $rest_slots_url = rest_url('slotwire/v1/meta/slots');

        wp_localize_script('slotwire-block-slot-container', 'slotwireEditorConfig', [
            'frontendUrl'  => $frontend_url,
            'slotsMetaUrl' => $rest_slots_url,
            'archetypes'   => [
                ['label' => 'Hero Banner', 'value' => 'hero'],
                ['label' => 'Feature / Spotlight', 'value' => 'feature'],
                ['label' => 'Grid / Bento', 'value' => 'grid'],
                ['label' => 'Card / Bio', 'value' => 'card'],
                ['label' => 'Author / Profile', 'value' => 'author'],
                ['label' => 'Gallery / Media', 'value' => 'gallery'],
                ['label' => 'Navigation / Links', 'value' => 'navigation'],
                ['label' => 'Call to Action', 'value' => 'cta'],
                ['label' => 'FAQ / Accordion', 'value' => 'faq'],
                ['label' => 'Custom / Section', 'value' => 'section'],
            ],
        ]);
    }

    /**
     * Enqueues editor styling for Classic Editor / TinyMCE.
     */
    public function enqueue_editor_styles($hook) {
        if ($hook === 'post.php' || $hook === 'post-new.php') {
            wp_enqueue_style(
                'slotwire-editor-boundaries-css',
                SLOTWIRE_PLUGIN_URL . 'assets/css/editor-boundaries.css',
                [],
                SLOTWIRE_VERSION
            );
        }
    }

    /**
     * Registers Quicktags toolbar button in Classic Editor text tab.
     */
    public function register_quicktags() {
        if (!wp_script_is('quicktags')) {
            return;
        }
        ?>
        <script type="text/javascript">
        if (typeof QTags !== 'undefined') {
            QTags.addButton(
                'slotwire_slot_tag',
                '⚡ SlotWire Slot',
                function() {
                    var slotKey = prompt('Enter Slot Key (e.g. homepage_hero, book_about):', '');
                    if (slotKey) {
                        slotKey = slotKey.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
                        QTags.insertContent(
                            '[slotwire_slot key="' + slotKey + '"]\n',
                            '\n[/slotwire_slot]'
                        );
                    }
                },
                '',
                'q',
                'Wrap content in a SlotWire slot boundary'
            );
        }
        </script>
        <?php
    }
}
