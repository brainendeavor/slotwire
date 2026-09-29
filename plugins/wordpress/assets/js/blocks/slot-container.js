/**
 * SlotWire Gutenberg Slot Container Block
 * Registers the 'slotwire/slot' container block with <InnerBlocks />.
 */
(function(wp) {
  var registerBlockType = wp.blocks.registerBlockType;
  var createElement = wp.element.createElement;
  var Fragment = wp.element.Fragment;
  var InnerBlocks = wp.blockEditor ? wp.blockEditor.InnerBlocks : wp.editor.InnerBlocks;
  var InspectorControls = wp.blockEditor ? wp.blockEditor.InspectorControls : wp.editor.InspectorControls;
  var PanelBody = wp.components.PanelBody;
  var TextControl = wp.components.TextControl;
  var SelectControl = wp.components.SelectControl;

  var config = window.slotwireEditorConfig || {};
  var archetypes = config.archetypes || [];

  registerBlockType('slotwire/slot', {
    title: 'SlotWire Slot Boundary',
    icon: 'layout',
    category: 'layout',
    description: 'Designates a strongly-typed SlotWire slot boundary for decoupled headless Astro rendering.',
    attributes: {
      key: {
        type: 'string',
        default: '',
      },
      title: {
        type: 'string',
        default: '',
      },
      archetype: {
        type: 'string',
        default: 'section',
      },
    },
    supports: {
      html: false,
      anchor: true,
      customClassName: false,
    },
    edit: function(props) {
      var attributes = props.attributes;
      var setAttributes = props.setAttributes;
      var slotKey = attributes.key || 'unnamed_slot';

      return createElement(
        Fragment,
        null,
        createElement(
          InspectorControls,
          null,
          createElement(
            PanelBody,
            { title: '⚡ SlotWire Slot Configuration', initialOpen: true },
            createElement(TextControl, {
              label: 'Slot Key (Required)',
              help: 'Matches slot key in slotwire.config.ts (e.g. homepage_hero, book_about)',
              value: attributes.key,
              onChange: function(val) {
                setAttributes({ key: val.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') });
              },
            }),
            createElement(TextControl, {
              label: 'Display Title (Optional)',
              help: 'Human-readable label for the editor canvas',
              value: attributes.title,
              onChange: function(val) {
                setAttributes({ title: val });
              },
            }),
            createElement(SelectControl, {
              label: 'Semantic Archetype',
              value: attributes.archetype,
              options: archetypes.length > 0 ? archetypes : [{ label: 'Section', value: 'section' }],
              onChange: function(val) {
                setAttributes({ archetype: val });
              },
            })
          )
        ),
        createElement(
          'div',
          { className: 'wp-block-slotwire-slot' },
          createElement(
            'div',
            { className: 'slotwire-boundary-badge' },
            createElement('span', { className: 'slotwire-bolt' }, '⚡'),
            'Slot: ' + slotKey + (attributes.archetype ? ' (' + attributes.archetype + ')' : '')
          ),
          createElement(
            'div',
            { className: 'slotwire-boundary-hint' },
            'Content inside this container will be mapped to the "' + slotKey + '" slot in Astro.'
          ),
          createElement(InnerBlocks, {
            templateLock: false,
          })
        )
      );
    },
    save: function() {
      // Saves the inner blocks cleanly wrapped in HTML comment <!-- wp:slotwire/slot -->
      return createElement(InnerBlocks.Content);
    },
  });
})(window.wp);
