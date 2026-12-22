import { useEffect } from 'react';
import { safeJsonLdStringify } from '../shared/seoBuilder.ts';

export interface DocumentSeoOptions {
  title: string;
  description: string;
  ogImage?: string;
  canonicalPath?: string;
  canonicalUrl?: string;
  ogType?: 'website' | 'article';
  robots?: string;
  keywords?: string;
  googleSiteVerification?: string;
  faviconUrl?: string;
  appIconUrl?: string;
  jsonLd?: Record<string, unknown> | null;
}

function setMetaTag(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMetaTag(selector: string) {
  const tag = document.head.querySelector(selector);
  if (tag) tag.remove();
}

export function useDocumentSeo({
  title,
  description,
  ogImage,
  canonicalPath,
  canonicalUrl,
  ogType = 'website',
  robots,
  keywords,
  googleSiteVerification,
  faviconUrl,
  appIconUrl,
  jsonLd,
}: DocumentSeoOptions) {
  useEffect(() => {
    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag('meta[property="og:type"]', 'property', 'og:type', ogType);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    if (keywords) {
      setMetaTag('meta[name="keywords"]', 'name', 'keywords', keywords);
    }

    if (robots) {
      setMetaTag('meta[name="robots"]', 'name', 'robots', robots);
    } else {
      removeMetaTag('meta[name="robots"]');
    }

    if (googleSiteVerification) {
      setMetaTag(
        'meta[name="google-site-verification"]',
        'name',
        'google-site-verification',
        googleSiteVerification,
      );
    }

    if (ogImage) {
      const fullImg = ogImage.startsWith('/') ? `${window.location.origin}${ogImage}` : ogImage;
      setMetaTag('meta[property="og:image"]', 'property', 'og:image', fullImg);
      setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', fullImg);
    }

    const resolvedCanonical =
      canonicalUrl || `${window.location.origin}${canonicalPath ?? window.location.pathname}`;
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', resolvedCanonical);

    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', resolvedCanonical);

    if (faviconUrl) {
      let icon = document.head.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
      if (!icon) {
        icon = document.createElement('link');
        icon.setAttribute('rel', 'icon');
        document.head.appendChild(icon);
      }
      icon.setAttribute('href', faviconUrl);
    }

    if (appIconUrl) {
      let apple = document.head.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
      if (!apple) {
        apple = document.createElement('link');
        apple.setAttribute('rel', 'apple-touch-icon');
        document.head.appendChild(apple);
      }
      apple.setAttribute('href', appIconUrl);
    }

    if (jsonLd) {
      let script = document.getElementById('portfolio-jsonld') as HTMLScriptElement | null;
      if (!script) {
        // Fallback to any existing ld+json tag to avoid duplicate graphs
        script = document.head.querySelector('script[type="application/ld+json"]') as HTMLScriptElement | null;
      }
      if (!script) {
        script = document.createElement('script');
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.id = 'portfolio-jsonld';
      script.textContent = safeJsonLdStringify(jsonLd);
    }
  }, [
    title,
    description,
    ogImage,
    canonicalPath,
    canonicalUrl,
    ogType,
    robots,
    keywords,
    googleSiteVerification,
    faviconUrl,
    appIconUrl,
    jsonLd,
  ]);
}
