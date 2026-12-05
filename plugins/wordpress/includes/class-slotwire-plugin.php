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

        // Optional WooCommerce "Return to shop" redirect when Public Site URL is configured
        add_filter('woocommerce_return_to_shop_redirect', [$this, 'filter_woo_return_to_shop_url']);
    }

    /**
     * Redirects WooCommerce "Return to shop" button to the configured Public Site URL (/shop).
     * Leaves WooCommerce's default URL untouched when slotwire_public_url is not configured.
     *
     * @param string $default_url Default WooCommerce shop URL.
     * @return string
     */
    public function filter_woo_return_to_shop_url($default_url) {
        $public_url = '';
        if (defined('SLOTWIRE_PUBLIC_URL') && SLOTWIRE_PUBLIC_URL) {
            $public_url = SLOTWIRE_PUBLIC_URL;
        } elseif (getenv('SLOTWIRE_PUBLIC_URL')) {
            $public_url = getenv('SLOTWIRE_PUBLIC_URL');
        } else {
            $public_url = get_option('slotwire_public_url', '');
        }

        $public_url = trim((string) $public_url);
        if ($public_url === '') {
            return $default_url;
        }

        return rtrim($public_url, '/') . '/shop';
    }
}
