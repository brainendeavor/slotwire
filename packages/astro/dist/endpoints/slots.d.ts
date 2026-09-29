export declare const prerender = false;
import type { SlotWireConfig } from '@slotwire/core';
export interface SlotsHandlerOptions {
    config?: SlotWireConfig;
}
/**
 * SlotWire Schema Discovery Endpoint: GET /api/slotwire/slots
 * Exposes the active contract slots catalog to the WordPress companion plugin
 * and Gutenberg container block for dynamic slot key selection.
 */
export declare function handleSlotsDiscoveryRequest(request: Request, options?: SlotsHandlerOptions): Promise<Response>;
export declare const GET: (context: any) => Promise<Response>;
//# sourceMappingURL=slots.d.ts.map