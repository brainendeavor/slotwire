export declare const prerender = false;
import type { SlotWireConfig } from '@slotwire/core';
export interface ExportCompositeHandlerOptions {
    config?: SlotWireConfig;
}
/**
 * Universal Composite Content Exporter & Matrix API:
 * GET  /api/slotwire/export-composite?format=zip|json
 * POST /api/slotwire/export-composite (custom payload processing)
 */
export declare function handleExportCompositeRequest(request: Request, options?: ExportCompositeHandlerOptions): Promise<Response>;
export declare const GET: (context: any) => Promise<Response>;
export declare const POST: (context: any) => Promise<Response>;
//# sourceMappingURL=export-composite.d.ts.map