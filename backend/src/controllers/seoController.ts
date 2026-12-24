import type { Request, Response } from 'express';
import { escapeXml, resolvePublicBaseUrl } from '../utils/http.js';

export function getRobotsTxt(req: Request, res: Response): void {
  const baseUrl = resolvePublicBaseUrl(req);
  const sitemapLine = baseUrl ? `\nSitemap: ${baseUrl}/sitemap.xml\n` : '';
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\n${sitemapLine}`);
}

export function getSitemapXml(req: Request, res: Response): void {
  const rawBaseUrl = resolvePublicBaseUrl(req);
  if (!rawBaseUrl) {
    res
      .type('application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n'
      );
    return;
  }
  const baseUrl = escapeXml(rawBaseUrl);
  const lastMod = new Date().toISOString().slice(0, 10);
  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${baseUrl}/</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
    );
}
