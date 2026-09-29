export const prerender = false;

import type { SlotWireConfig } from '@slotwire/core';

export interface SlotsHandlerOptions {
  config?: SlotWireConfig;
}

/**
 * SlotWire Schema Discovery Endpoint: GET /api/slotwire/slots
 * Exposes the active contract slots catalog to the WordPress companion plugin
 * and Gutenberg container block for dynamic slot key selection.
 */
export async function handleSlotsDiscoveryRequest(
  request: Request,
  options: SlotsHandlerOptions = {}
): Promise<Response> {
  const config = options.config || (globalThis as any).__SLOTWIRE_CONFIG__;

  if (!config || !config.slots) {
    return new Response(JSON.stringify({ error: 'SlotWire contract config not loaded', slots: [] }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }

  const catalog = Object.entries(config.slots).map(([key, def]: [string, any]) => {
    let label = def.defaultTitle || def.title || key;
    let archetype = def.archetype || (def.kind === 'collection' ? 'cards' : 'section');

    return {
      key,
      label,
      archetype,
      kind: def.kind || 'object',
      collection: def.collectionName || key,
    };
  });

  return new Response(
    JSON.stringify({
      provider: config.cms?.provider || 'wordpress',
      siteId: config.siteId || config.cms?.siteId || '',
      totalSlots: catalog.length,
      slots: catalog,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=60',
      },
    }
  );
}

export const GET = (context: any) => handleSlotsDiscoveryRequest(context.request);
