import { useEffect } from 'react';

interface SeoOptions {
  title: string;
  description: string;
  ogImage?: string;
  canonicalPath?: string;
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

export function useDocumentSeo({ title, description, ogImage, canonicalPath }: SeoOptions) {
  useEffect(() => {
    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    if (ogImage) {
      const fullImg = ogImage.startsWith('/') ? `${window.location.origin}${ogImage}` : ogImage;
      setMetaTag('meta[property="og:image"]', 'property', 'og:image', fullImg);
    }

    const canonicalUrl = `${window.location.origin}${canonicalPath ?? window.location.pathname}`;
    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
  }, [title, description, ogImage, canonicalPath]);
}
