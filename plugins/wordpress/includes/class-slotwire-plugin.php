<?php
/**
 * SlotWire Plugin Coordinator
 *
 * Singleton coordinator orchestrating all headless modules:
 * CORS, Preview Links, REST endpoints, Revalidation Webhooks, Slot Meta, and Admin UI.
 *
 * @package SlotwireHeadless
 */

if (!defined('ABSPATH')) {
    exit;
}

class Slotwire_Plugin {

    /**
     * Singleton instance.
     *
     * @var Slotwire_Plugin|null
     */
    private static $instance = null;

    /**
     * Component instances.
     */
    public $cors;
    public $preview;
    public $rest;
    public $webhook;
    public $meta;
    public $admin;
    public $shortcode;

    /**
     * Retrieves the single instance of this class.
     *
     * @return Slotwire_Plugin
     */
    public static function instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    /**
     * Private constructor to enforce singleton pattern.
     */
    private function __construct() {
        $this->load_dependencies();
        $this->init_components();
    }

    /**
     * Loads required class files.
     */
    private function load_dependencies() {
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-cors.php';
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-preview.php';
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-rest.php';
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-webhook.php';
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-meta.php';
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-admin.php';
        require_once SLOTWIRE_PLUGIN_DIR . 'includes/class-slotwire-shortcode.php';
    }

    /**
     * Instantiates components and registers WordPress lifecycle hooks.
     */
    private function init_components() {
        $this->cors      = new Slotwire_Cors();
        $this->preview   = new Slotwire_Preview();
        $this->rest      = new Slotwire_Rest();
        $this->webhook   = new Slotwire_Webhook();
        $this->meta      = new Slotwire_Meta();
        $this->admin     = new Slotwire_Admin();
        $this->shortcode = new Slotwire_Shortcode();

        $this->cors->init();
        $this->preview->init();
        $this->rest->init();
        $this->webhook->init();
        $this->meta->init();
        $this->admin->init();
        $this->shortcode->init();

        // Optional visitor-facing redirects & backlink rewrites when Public Site URL is configured
        add_filter('woocommerce_return_to_shop_redirect', [$this, 'filter_woo_return_to_shop_url']);
        add_filter('woocommerce_cart_item_permalink', [$this, 'filter_woo_cart_item_permalink'], 10, 2);
        add_filter('nav_menu_link_attributes', [$this, 'filter_nav_menu_link_attributes'], 10, 1);
        add_filter('et_html_logo_container', [$this, 'filter_logo_link_html'], 10, 1);
        add_filter('get_custom_logo', [$this, 'filter_logo_link_html'], 10, 1);
    }

    /**
     * Resolves the configured Public Site URL (without trailing slash), or empty string if unconfigured.
     *
     * @return string
     */
    private function get_public_url() {
        $public_url = '';
        if (defined('SLOTWIRE_PUBLIC_URL') && SLOTWIRE_PUBLIC_URL) {
            $public_url = SLOTWIRE_PUBLIC_URL;
        } elseif (getenv('SLOTWIRE_PUBLIC_URL')) {
            $public_url = getenv('SLOTWIRE_PUBLIC_URL');
        } else {
            $public_url = get_option('slotwire_public_url', '');
        }

        $public_url = trim((string) $public_url);
        return $public_url !== '' ? rtrim($public_url, '/') : '';
    }

    /**
     * Redirects WooCommerce "Return to shop" button to the configured Public Site URL (/shop).
     * Leaves WooCommerce's default URL untouched when slotwire_public_url is not configured.
     *
     * @param string $default_url Default WooCommerce shop URL.
     * @return string
     */
    public function filter_woo_return_to_shop_url($default_url) {
        $public_url = $this->get_public_url();
        if ($public_url === '') {
            return $default_url;
        }

        return $public_url . '/shop';
    }

    /**
     * Rewrites WooCommerce cart item product links to {public_url}/shop/{slug}.
     *
     * @param string $permalink Default WooCommerce product permalink.
     * @param array  $cart_item WooCommerce cart item array.
     * @return string
     */
    public function filter_woo_cart_item_permalink($permalink, $cart_item) {
        $public_url = $this->get_public_url();
        if ($public_url === '' || empty($cart_item['data']) || !method_exists($cart_item['data'], 'get_slug')) {
            return $permalink;
        }

        $slug = $cart_item['data']->get_slug();
        if (empty($slug)) {
            return $permalink;
        }

        return $public_url . '/shop/' . rawurlencode($slug);
    }

    /**
     * Rewrites header/footer nav menu links pointing at the WP origin to the configured Public Site URL,
     * while preserving WooCommerce checkout/cart/account and WP admin paths on the WP origin.
     *
     * @param array $atts HTML attributes applied to the menu item's <a> element.
     * @return array
     */
    public function filter_nav_menu_link_attributes($atts) {
        if (is_admin() || empty($atts['href'])) {
            return $atts;
        }

        $public_url = $this->get_public_url();
        if ($public_url === '') {
            return $atts;
        }

        $href = $atts['href'];
        $wp_origin = rtrim(home_url(), '/');

        if (stripos($href, $wp_origin) === 0) {
            $relative = substr($href, strlen($wp_origin));
        } elseif (isset($href[0]) && $href[0] === '/' && (!isset($href[1]) || $href[1] !== '/')) {
            $relative = $href;
        } else {
            return $atts;
        }

        if ($relative === '' || $relative[0] !== '/') {
            $relative = '/' . $relative;
        }

        // Keep interactive WooCommerce & WP admin paths on the WordPress origin
        $wp_only_prefixes = ['/cart', '/checkout', '/my-account', '/wp-admin', '/wp-login.php'];
        foreach ($wp_only_prefixes as $prefix) {
            if (stripos($relative, $prefix) === 0) {
                return $atts;
            }
        }

        $atts['href'] = $public_url . $relative;
        return $atts;
    }

    /**
     * Rewrites site logo anchor href (Divi & standard WP themes) from home_url() to the Public Site URL.
     *
     * @param string $html Rendered logo HTML.
     * @return string
     */
    public function filter_logo_link_html($html) {
        if (is_admin() || empty($html)) {
            return $html;
        }

        $public_url = $this->get_public_url();
        if ($public_url === '') {
            return $html;
        }

        $wp_home_slash = esc_url(home_url('/'));
        $wp_home_bare  = rtrim($wp_home_slash, '/');
        $target        = esc_url($public_url . '/');

        return str_replace(
            ['href="' . $wp_home_slash . '"', "href='" . $wp_home_slash . "'", 'href="' . $wp_home_bare . '"', "href='" . $wp_home_bare . "'"],
            ['href="' . $target . '"', "href='" . $target . "'", 'href="' . $target . '"', "href='" . $target . "'"],
            $html
        );
    }
}
