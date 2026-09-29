export const prerender = false;
import { tx } from '@slotwire/core';
/**
 * Universal Composite Content Exporter & Matrix API:
 * GET  /api/slotwire/export-composite?format=zip|json
 * POST /api/slotwire/export-composite (custom payload processing)
 */
export async function handleExportCompositeRequest(request, options = {}) {
    const config = options.config || globalThis.__SLOTWIRE_CONFIG__;
    const url = new URL(request.url);
    const format = url.searchParams.get('format') || 'zip';
    const targetSlug = url.searchParams.get('slug') || '';
    const targetId = url.searchParams.get('id') || '';
    let requestBody = null;
    if (request.method === 'POST') {
        try {
            requestBody = await request.json();
        }
        catch { }
    }
    // 1. Collect candidate documents
    let rawDocuments = [];
    if (requestBody && Array.isArray(requestBody.pages)) {
        rawDocuments = requestBody.pages.map((p) => ({
            id: p.id || p.slug || 'doc',
            slug: p.slug || String(p.id),
            title: p.title || p.slug || 'Untitled',
            rawContent: p.rawContent || p.content?.rendered || p.content || '',
            route: p.route || '',
        }));
    }
    else if (globalThis.__SLOTWIRE_COMPOSITE_PAGES__) {
        rawDocuments = [...globalThis.__SLOTWIRE_COMPOSITE_PAGES__];
    }
    else if (config?.cms?.apiUrl && (config?.cms?.provider === 'wordpress' || !config?.cms?.provider)) {
        // Attempt to discover from WordPress REST API
        try {
            const wpApiUrl = config.cms.apiUrl.replace(/\/+$/, '');
            const siteId = config.siteId || config.cms?.siteId;
            const siteQuery = siteId ? `?site_id=${encodeURIComponent(siteId)}` : '';
            const res = await fetch(`${wpApiUrl}/wp-json/wp/v2/pages?per_page=100${siteQuery ? '&' + siteQuery.slice(1) : ''}`, {
                headers: {
                    'Accept': 'application/json',
                    ...(config.cms.apiKey ? { 'Authorization': `Bearer ${config.cms.apiKey}` } : {}),
                },
            });
            if (res.ok) {
                const pages = await res.json();
                if (Array.isArray(pages)) {
                    rawDocuments = pages.map((p) => ({
                        id: p.id,
                        slug: p.slug,
                        title: typeof p.title === 'object' ? p.title.rendered : String(p.title || p.slug),
                        rawContent: typeof p.content === 'object' ? p.content.rendered : String(p.content || ''),
                        route: p.slug === 'home' || p.slug === '7-2' || p.slug === 'homepage' ? '/' : `/${p.slug}`,
                    }));
                }
            }
        }
        catch (err) {
            console.warn('[SlotWire] Notice: Could not auto-fetch WordPress pages for composite matrix:', err);
        }
    }
    // Filter if targetSlug or targetId was specified
    if (targetSlug) {
        rawDocuments = rawDocuments.filter((d) => d.slug === targetSlug || d.slug.includes(targetSlug));
    }
    if (targetId) {
        rawDocuments = rawDocuments.filter((d) => String(d.id) === String(targetId));
    }
    // 2. Discover Slot Transformers & Boundary Rules from Config
    const slotRules = [];
    if (config?.slots) {
        for (const [slotKey, def] of Object.entries(config.slots)) {
            const transformFn = def.transform;
            const pipelineDef = transformFn?.definition;
            const detectBoundary = pipelineDef?.detectBoundary || (typeof transformFn === 'function' ? transformFn : undefined);
            slotRules.push({
                key: slotKey,
                title: def.defaultTitle || def.title || slotKey,
                archetype: def.archetype || (def.kind === 'collection' ? 'cards' : 'section'),
                previewRoute: def.previewRoute || '/',
                detectBoundary: typeof detectBoundary === 'function' ? detectBoundary : undefined,
            });
        }
    }
    // 3. Process each document and build composite manifests
    const manifests = [];
    const exportPages = [];
    for (const doc of rawDocuments) {
        const existingBoundaries = tx.extractSlotBoundaries(doc.rawContent);
        // Identify applicable rules for this document
        // Match by previewRoute, or if slot rule detected a slice in doc.rawContent, or if boundary tag exists
        const matchingRules = slotRules.filter((r) => {
            if (existingBoundaries[r.key])
                return true;
            if (r.detectBoundary) {
                try {
                    const slice = r.detectBoundary(doc.rawContent);
                    if (slice && slice.trim().length > 0)
                        return true;
                }
                catch { }
            }
            if (doc.route && r.previewRoute) {
                const normDoc = doc.route.replace(/\/+$/, '') || '/';
                const normSlot = r.previewRoute.replace(/\/+$/, '') || '/';
                if (normDoc === normSlot)
                    return true;
            }
            return false;
        });
        if (matchingRules.length === 0) {
            continue;
        }
        const reconstitutionRules = matchingRules
            .filter((r) => typeof r.detectBoundary === 'function')
            .map((r) => ({
            key: r.key,
            title: r.title,
            archetype: r.archetype,
            detectBoundary: r.detectBoundary,
        }));
        const reconResult = tx.reconstituteBoundedContent(doc.rawContent, reconstitutionRules);
        const compositeSlots = matchingRules.map((rule) => {
            const hasTag = Boolean(existingBoundaries[rule.key]);
            const wasDetected = reconResult.detectedSlots.includes(rule.key);
            return {
                key: rule.key,
                title: rule.title,
                archetype: rule.archetype,
                status: hasTag ? 'bounded' : wasDetected ? 'heuristic' : 'heuristic',
                source: hasTag ? existingBoundaries[rule.key].source : 'detector',
            };
        });
        const allBounded = compositeSlots.every((s) => s.status === 'bounded' && s.source !== 'detector');
        manifests.push({
            documentId: String(doc.id),
            title: doc.title,
            slug: doc.slug,
            slots: compositeSlots,
            allBounded,
            reconstitutedContent: reconResult.reconstitutedContent,
            diff: reconResult.diff,
        });
        // Build slices for Zip packaging
        const slotSlices = [];
        const updatedBoundaries = tx.extractSlotBoundaries(reconResult.reconstitutedContent);
        for (const rule of matchingRules) {
            const sliceContent = updatedBoundaries[rule.key]?.content ||
                existingBoundaries[rule.key]?.content ||
                (rule.detectBoundary ? rule.detectBoundary(doc.rawContent) || '' : '');
            slotSlices.push({
                key: rule.key,
                content: sliceContent,
            });
        }
        exportPages.push({
            id: doc.id,
            slug: doc.slug,
            title: doc.title,
            fullReconstitutedContent: reconResult.reconstitutedContent,
            diff: reconResult.diff,
            slots: slotSlices,
        });
    }
    // 4. Return response based on requested format
    if (format === 'json') {
        return new Response(JSON.stringify({
            totalDocuments: manifests.length,
            documents: manifests,
        }), {
            status: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'no-store',
            },
        });
    }
    // Generate virtual filesystem package
    const virtualFiles = tx.generateCompositeZipFiles(exportPages);
    const zipBytes = tx.createZipBuffer(virtualFiles);
    return new Response(zipBytes, {
        status: 200,
        headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': 'attachment; filename="slotwire-composite-content.zip"',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store',
        },
    });
}
export const GET = (context) => handleExportCompositeRequest(context.request);
export const POST = (context) => handleExportCompositeRequest(context.request);
//# sourceMappingURL=export-composite.js.map