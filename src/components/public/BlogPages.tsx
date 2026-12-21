import { useState, useMemo, useEffect } from 'react';
import { ArrowLeft, ArrowUpRight, Search, Eye, Link2, Check, Rss } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { MarkdownText, extractMarkdownHeadings } from './MarkdownText.tsx';
import { ReadingProgressBar, TableOfContents } from './ReadingTools.tsx';
import { useDocumentSeo } from '../../hooks/useDocumentSeo.ts';
import { fetchPreviewRecord, trackAndGetPublicView } from '../../lib/dataService.ts';
import type { BlogPost, BlogCategory } from '../../shared/types.ts';

export function BlogListPage({
  posts,
  categories,
  onNavigate,
}: {
  posts: BlogPost[];
  categories: BlogCategory[];
  onNavigate: (path: string) => void;
}) {
  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return posts.filter((post) => {
      const catOk = selectedCat === 'all' || post.categoryName === selectedCat;
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [posts, selectedCat, search]);

  return (
    <div className="max-w-5xl mx-auto px-6 py-16 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-3 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Technical Writing
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Articles, architectural notes, and lessons learned across software engineering and community work.
          </p>
        </div>
        <a
          href="/rss.xml"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 w-fit shrink-0 transition-colors"
        >
          <Rss className="w-3.5 h-3.5 text-amber-500" />
          <span>RSS Feed</span>
        </a>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            All Topics
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.name)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCat === cat.name
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <label className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          No published articles match your filter yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
          {filtered.map((post) => (
            <article
              key={post.id}
              onClick={() => onNavigate(`/blog/${post.slug}`)}
              className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start cursor-pointer group"
            >
              {post.coverImageUrl && (
                <div className="md:col-span-4">
                  <SafeImage
                    src={post.coverImageUrl}
                    alt={post.title}
                    containerClassName="aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
              )}
              <div className={post.coverImageUrl ? 'md:col-span-8 space-y-2.5' : 'md:col-span-12 space-y-2.5'}>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {post.categoryName} · {post.publishedAt || 'Draft'} · {post.readTimeMinutes} min read
                </p>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {post.title}
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {post.excerpt}
                </p>
                {post.tags.length > 0 && (
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
                    {post.tags.join(' · ')}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function BlogDetailPage({
  post: publishedPost,
  allPosts = [],
  slug,
  previewToken,
  onNavigate,
}: {
  post: BlogPost | undefined;
  allPosts?: BlogPost[];
  slug?: string;
  previewToken?: string | null;
  onNavigate: (path: string) => void;
}) {
  const [previewPost, setPreviewPost] = useState<BlogPost | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(Boolean(previewToken));
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [views, setViews] = useState(0);

  useEffect(() => {
    if (!previewToken || !slug) {
      setPreviewPost(null);
      setLoadingPreview(false);
      setPreviewError(null);
      return;
    }
    let cancelled = false;
    setLoadingPreview(true);
    setPreviewError(null);
    fetchPreviewRecord<BlogPost>('blogPosts', slug, previewToken)
      .then((item) => {
        if (!cancelled) setPreviewPost(item);
      })
      .catch((err) => {
        if (!cancelled) setPreviewError(err instanceof Error ? err.message : 'Preview unavailable.');
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, previewToken]);

  useEffect(() => {
    if (previewToken || !publishedPost) {
      setViews(0);
      return;
    }
    let cancelled = false;
    void trackAndGetPublicView('blogPosts', publishedPost.slug).then((count) => {
      if (!cancelled) setViews(count);
    });
    return () => {
      cancelled = true;
    };
  }, [previewToken, publishedPost]);

  const post = previewToken ? previewPost ?? publishedPost : publishedPost;
  const isDraftPreview = Boolean(previewToken && previewPost);

  const headings = useMemo(() => (post ? extractMarkdownHeadings(post.content) : []), [post]);

  const relatedPosts = useMemo(() => {
    if (!post) return [];
    const tagSet = new Set(post.tags.map((t) => t.toLowerCase()));
    return allPosts
      .filter((p) => p.slug !== post.slug)
      .map((p) => {
        let score = p.categoryName === post.categoryName ? 2 : 0;
        for (const tag of p.tags) {
          if (tagSet.has(tag.toLowerCase())) score += 1;
        }
        return { post: p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.post);
  }, [post, allPosts]);

  useDocumentSeo({
    title: post ? post.seoTitle || `${post.title} — Aryal Sahil` : 'Article not found — Aryal Sahil',
    description: post ? post.seoDescription || post.excerpt : 'Requested article could not be found.',
    ogImage: post?.coverImageUrl,
    canonicalPath: post ? `/blog/${post.slug}` : '/blog',
  });

  const handleCopyLink = async () => {
    if (!post) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/blog/${encodeURIComponent(post.slug)}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  if (loadingPreview) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-3">
        <div className="w-7 h-7 mx-auto rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-600 animate-spin" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading draft preview...</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Article not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {previewError || 'This article may have been unpublished or moved.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/blog')}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 cursor-pointer"
        >
          Back to blog
        </button>
      </div>
    );
  }

  return (
    <div className={`${headings.length >= 2 ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-6 py-16 space-y-10 page-enter`}>
      <ReadingProgressBar />

      {isDraftPreview && (
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200">
          <span className="inline-flex items-center gap-2 font-medium">
            <Eye className="w-4 h-4" />
            <span>Private preview — Status: {post.status}</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="text-xs font-semibold underline underline-offset-2 cursor-pointer"
          >
            Back to Admin
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/blog')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to writing</span>
        </button>

        {!isDraftPreview && (
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link copied' : 'Copy share link'}</span>
          </button>
        )}
      </div>

      <header className="space-y-4 max-w-3xl">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {post.categoryName} · {post.publishedAt || 'Draft'} · {post.readTimeMinutes} min read
          {!isDraftPreview && views > 0 ? ` · ${views.toLocaleString()} view${views === 1 ? '' : 's'}` : ''}
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-slate-900 dark:text-slate-50">
          {post.title}
        </h1>
        <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
          {post.excerpt}
        </p>
      </header>

      {post.coverImageUrl && (
        <SafeImage
          src={post.coverImageUrl}
          alt={post.title}
          loading="eager"
          containerClassName="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
        />
      )}

      <div className={headings.length >= 2 ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 items-start' : ''}>
        <article className={headings.length >= 2 ? 'lg:col-span-8 min-w-0 space-y-6' : 'space-y-6'}>
          <MarkdownText content={post.content} />
          {post.tags.length > 0 && (
            <footer className="pt-8 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400">
              Topics: {post.tags.join(' · ')}
            </footer>
          )}
        </article>
        {headings.length >= 2 && (
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <TableOfContents headings={headings} />
          </aside>
        )}
      </div>

      {!isDraftPreview && relatedPosts.length > 0 && (
        <section className="pt-10 border-t border-slate-200 dark:border-slate-800 space-y-5">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Related Articles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {relatedPosts.map((rel) => (
              <button
                key={rel.slug}
                type="button"
                onClick={() => onNavigate(`/blog/${rel.slug}`)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-3 group cursor-pointer"
              >
                <div className="space-y-1.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {rel.categoryName} · {rel.readTimeMinutes} min
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {rel.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{rel.excerpt}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                  <span>Read article</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
