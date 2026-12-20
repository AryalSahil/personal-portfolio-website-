import { useState, useMemo } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { MarkdownText } from './MarkdownText.tsx';
import { useDocumentSeo } from '../../hooks/useDocumentSeo.ts';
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
      <div className="space-y-3 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Technical Writing
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Articles, architectural notes, and lessons learned across software engineering and community work.
        </p>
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
  post,
  onNavigate,
}: {
  post: BlogPost | undefined;
  onNavigate: (path: string) => void;
}) {
  useDocumentSeo({
    title: post ? post.seoTitle || `${post.title} — Aryal Sahil` : 'Article not found — Aryal Sahil',
    description: post ? post.seoDescription || post.excerpt : 'Requested article could not be found.',
    ogImage: post?.coverImageUrl,
    canonicalPath: post ? `/blog/${post.slug}` : '/blog',
  });

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Article not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          This article may have been unpublished or moved.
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
    <article className="max-w-3xl mx-auto px-6 py-16 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate('/blog')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to writing</span>
      </button>

      <header className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {post.categoryName} · {post.publishedAt || 'Draft'} · {post.readTimeMinutes} min read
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

      <div className="pt-2">
        <MarkdownText content={post.content} />
      </div>

      {post.tags.length > 0 && (
        <footer className="pt-8 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400">
          Topics: {post.tags.join(' · ')}
        </footer>
      )}
    </article>
  );
}
