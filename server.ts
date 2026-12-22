import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  createPortfolioApp,
  resolveWritableDirs,
  isPublicHtmlRoute,
  injectSeoMeta,
  injectCrawlableNoscript,
  injectMaintenanceNoscript,
} from './server/app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const dirs = resolveWritableDirs(__dirname, false);
  const {
    app,
    store,
    resolveCanonicalBaseUrl,
    handleRedirectRules,
    evaluateMaintenanceForRequest,
    applyMaintenanceHeaders,
    attachErrorHandler,
  } = createPortfolioApp({
    dataDir: dirs.dataDir,
    uploadDir: dirs.uploadDir,
    isServerless: false,
    storageWarning: dirs.storageWarning,
  });

  attachErrorHandler();

  const sendPublicHtml = (
    req: express.Request,
    res: express.Response,
    html: string,
  ) => {
    const baseUrl = resolveCanonicalBaseUrl(req);
    const maint = evaluateMaintenanceForRequest(req);
    if (maint.blocked) {
      applyMaintenanceHeaders(res, maint.info);
      const withMeta = injectMaintenanceNoscript(
        injectSeoMeta(html, {
          title: maint.info.pageTitle || "We'll Be Back Soon",
          description: maint.info.message || 'Scheduled maintenance is in progress.',
          ogImage: maint.info.backgroundImageUrl || maint.info.logoUrl || '',
          canonicalUrl: `${baseUrl}${req.path === '/' ? '' : req.path}`,
          ogType: 'website',
          robots: 'noindex, nofollow',
        }),
        maint.info,
      );
      res.status(503).setHeader('Content-Type', 'text/html; charset=utf-8').send(withMeta);
      return;
    }

    const seoMeta = store.getSeoMetaForPath(req.path, baseUrl);
    const branding = store.getBrandingSettings();
    const withMeta = injectCrawlableNoscript(
      injectSeoMeta(html, {
        ...seoMeta,
        faviconUrl: branding.faviconUrl || undefined,
        appIconUrl: branding.appIconUrl || undefined,
      }),
      seoMeta,
    );
    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(withMeta);
  };

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return next();
      }
      if (req.path.startsWith('/admin')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('Cache-Control', 'no-store');
        return next();
      }
      if (handleRedirectRules(req, res)) {
        return;
      }
      if (!isPublicHtmlRoute(req.path)) {
        return next();
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        sendPublicHtml(req, res, transformed);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/admin')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(indexHtml);
        return;
      }
      if (handleRedirectRules(req, res)) {
        return;
      }
      sendPublicHtml(req, res, indexHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
