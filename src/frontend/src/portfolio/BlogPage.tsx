import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft, ArrowRight, CalendarDays, Clock3, Code2, FolderOpen,
  Menu, Search, Tag, X, BookOpen, Sparkles, Copy, Share2, MessageCircle, Send
} from 'lucide-react';
import { blogApi, defaultBlogSettings, type BlogPost, type BlogSettings } from '../services/blogApi';
import { blogThemeStyle } from './blogTheme';
import './portfolio.css';

const wrap = 'blog-content-wrap mx-auto w-full max-w-[112rem] px-5 sm:px-8 lg:px-12 2xl:px-16';
type BlogLink = { label: string; url: string };
function parseLinks(value: string): BlogLink[] { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((item): item is BlogLink => { if (typeof item?.label !== 'string' || typeof item?.url !== 'string') return false; const url = item.url.trim().toLowerCase(); return (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('mailto:') || url.startsWith('tel:') || url.startsWith('/') && !url.startsWith('//') || url.startsWith('#')); }) : []; } catch { return []; } }
const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand-600';
const categoriesFallback = ['.NET', 'Architettura', 'AI', 'Frontend', 'DevOps', 'Tutorial'];

function safeCss(value: string) { return value.replace(/<\/style/gi, '<\\/style'); }

function formatDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
}

function readingTime(markdown: string) {
  return Math.max(1, Math.ceil(markdown.trim().split(/\s+/).length / 200));
}

function BrandMark({ settings }: { settings: BlogSettings }) {
  if (settings.logoUrl) return <img src={settings.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />;
  const initials = settings.siteName.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase() || 'BLOG';
  return <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-sm font-extrabold text-white" style={{ backgroundColor: settings.primaryColor }}>{initials}</span>;
}

function BlogHeader({ settings }: { settings: BlogSettings }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const links = parseLinks(settings.navigationJson);
  return (
    <>
      <div className="bg-brand-700 text-xs text-white">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2`}>
          <span className="font-bold uppercase tracking-widest">Blog</span>
          <span className="text-white/90">{settings.tagline}</span>
        </div>
      </div>
      <header data-blog-region="header" data-header-style={settings.headerStyle} className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
        <div className={`${wrap} flex items-center justify-between gap-4 py-3`}>
          <a href="/" aria-label={`${settings.siteName}, homepage`} className={`flex items-center gap-3 font-extrabold ${focusRing}`}>
            <BrandMark settings={settings} />
            <span className="hidden sm:inline">{settings.siteName}</span>
          </a>
          <nav aria-label="Navigazione principale" className="hidden items-center gap-1 lg:flex">
            {links.map((link, index) => <a key={link.url + index} href={link.url} aria-current={link.url === '/blog' ? 'page' : undefined} className={`rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-current/10 aria-[current=page]:bg-current/10 ${focusRing}`}>{link.label}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            <a href="/#contatti" className={`hidden items-center gap-1.5 rounded-full bg-rose-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-rose-700 sm:inline-flex ${focusRing}`}>Contattami <ArrowRight size={14} /></a>
            <button type="button" aria-expanded={menuOpen} aria-controls="blog-mobile-menu" onClick={() => setMenuOpen(open => !open)} className={`inline-flex items-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 lg:hidden ${focusRing}`}>
              {menuOpen ? <X size={17} /> : <Menu size={17} />}<span>Menu</span>
            </button>
          </div>
        </div>
        {menuOpen && <nav id="blog-mobile-menu" aria-label="Navigazione mobile" className="border-t border-lav-300 bg-white px-5 py-3 lg:hidden"><div className="mx-auto grid max-w-6xl gap-1">{links.map((link, index) => <a key={link.url + index} href={link.url} className={`rounded-xl px-4 py-3 font-semibold text-brand-900 hover:bg-lav-100 ${focusRing}`}>{link.label}</a>)}</div></nav>}
      </header>
    </>
  );
}

function TechVisual({ label = 'TECH' }: { label?: string }) {
  return (
    <div aria-hidden="true" className="card-blue relative flex min-h-48 items-center justify-center overflow-hidden">
      <div className="bg-grid absolute inset-0" />
      <Code2 className="absolute right-5 top-5 text-white/30" size={26} />
      <span className="relative line-clamp-2 select-none px-6 text-center text-3xl font-black tracking-tight text-white drop-shadow-lg sm:text-4xl">{label}</span>
    </div>
  );
}

function BlogHero({ search, onSearch, categories, selected, onSelect, settings }: {
  search: string; onSearch: (value: string) => void; categories: string[]; selected: string; onSelect: (value: string) => void; settings: BlogSettings;
}) {
  const heroImage = settings.heroImageUrl
    ? { backgroundImage: `linear-gradient(90deg,color-mix(in srgb,var(--blog-hero) 92%,transparent),color-mix(in srgb,var(--blog-hero) 55%,transparent)),url(${settings.heroImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : undefined;
  return (
    <section data-blog-region="hero" data-hero-style={settings.heroStyle} className="relative isolate overflow-hidden border-b" style={heroImage}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="bg-dots absolute inset-0" />
        <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -right-32 top-1/3 h-[26rem] w-[26rem] rounded-full bg-accent-400/25 blur-3xl" />
      </div>
      <div className={`${wrap} relative grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[1.1fr_.9fr] lg:py-20`}>
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-900 px-4 py-2 text-xs font-bold tracking-wide text-white"><BookOpen size={14} /> {settings.heroEyebrow}</span>
          <h1 className="mt-5 max-w-3xl text-4xl font-black leading-[1.04] tracking-tight sm:text-5xl lg:text-6xl">{settings.heroTitle}</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 sm:text-lg">{settings.heroDescription}</p>
          {settings.showSearch && <label className="mt-7 flex max-w-2xl items-center gap-3 rounded-2xl border border-lav-300 bg-white p-2 pl-4 shadow-lg shadow-brand-600/10">
            <Search size={19} className="shrink-0 text-brand-600" />
            <input value={search} onChange={event => onSearch(event.target.value)} placeholder="Cerca un articolo, tecnologia o argomento..." className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400" aria-label="Cerca articoli" />
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white"><Search size={18} /></span>
          </label>}
          {settings.showCategoryFilters && <div className="mt-5 flex flex-wrap gap-2" aria-label="Filtra per categoria">
            {['Tutti', ...categories].map(category => <button key={category} type="button" aria-pressed={selected === category} onClick={() => onSelect(category)} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${selected === category ? 'border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-600/25' : 'border-lav-300 bg-white/80 text-brand-900 hover:border-brand-500'}`}>{category}</button>)}
          </div>}
        </div>
        {settings.heroStyle !== "text-only" && <div className="relative hidden lg:block">
          <div aria-hidden="true" className="absolute inset-x-[10%] bottom-0 top-6 rotate-3 rounded-[2.5rem] bg-gradient-to-br from-brand-600 to-brand-500 shadow-2xl" />
          <div className="relative overflow-hidden rounded-[2.5rem] border-8 border-white shadow-2xl">{settings.heroImageUrl ? <img src={settings.heroImageUrl} alt="" className="h-full min-h-64 w-full object-cover" /> : <TechVisual label=".NET · AI" />}</div>
          <span className="absolute -left-3 top-10 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-brand-700 shadow-xl">.NET 10</span>
          <span className="absolute -right-3 bottom-10 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-brand-700 shadow-xl">AI · Cloud</span>
        </div>}
      </div>
    </section>
  );
}

function PostMeta({ post, minutes, showReadingTime = true }: { post: BlogPost; minutes?: number; showReadingTime?: boolean }) {
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400"><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{formatDate(post.publishedAt)}</span>{showReadingTime && <span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{minutes ?? 5} min di lettura</span>}</div>;
}

function ArticleCard({ post, settings }: { post: BlogPost; settings: BlogSettings }) {
  return (
    <article data-blog-region="card" className="group overflow-hidden rounded-[1.4rem] border border-lav-300 bg-white shadow-[0_8px_24px_rgba(15,23,42,.07)] transition duration-300 hover:-translate-y-1.5 hover:border-brand-500 hover:shadow-[0_18px_40px_rgba(28,51,200,.16)]">
      <a href={`/blog/${post.slug}`} className={`block ${focusRing}`}>
        {settings.showArticleCover && <div className="relative h-44 overflow-hidden">{post.coverImageUrl ? <img src={post.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /> : <TechVisual label={post.category || 'TECH'} />}</div>}
        <div className="p-5">
          <span className="inline-flex rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-700">{post.category}</span>
          <h3 className="mt-3 line-clamp-2 text-lg font-extrabold leading-snug tracking-tight text-brand-900 transition group-hover:text-brand-700">{post.title}</h3>
          <p className="mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600">{post.excerpt}</p>
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <PostMeta post={post} showReadingTime={settings.showReadingTime} />
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-lav-300 bg-brand-50 text-brand-700 transition group-hover:border-brand-600 group-hover:bg-brand-600 group-hover:text-white"><ArrowRight size={17} /></span>
          </div>
        </div>
      </a>
    </article>
  );
}

function BlogFooter({ settings }: { settings: BlogSettings }) {
  const heading = 'text-xs font-bold uppercase tracking-widest opacity-60';
  const link = `opacity-80 transition hover:underline hover:opacity-100 ${focusRing}`;
  return (
    <footer data-blog-region="footer">
      <div className={`${wrap} grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:py-16`}>
        <div className="sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-3"><BrandMark settings={settings} /><div><p className="font-extrabold">{settings.siteName}</p><p className="text-xs">{settings.tagline}</p></div></div>
          <p className="mt-4 max-w-xs text-sm leading-6">{settings.footerDescription}</p>
        </div>
        <div><h2 className={heading}>Navigazione</h2><ul className="mt-4 space-y-2 text-sm">{parseLinks(settings.navigationJson).map((item, index) => <li key={item.url + index}><a className={link} href={item.url}>{item.label}</a></li>)}</ul></div>
        <div><h2 className={heading}>Argomenti</h2><ul className="mt-4 space-y-2 text-sm">{['.NET', 'Architettura', 'AI', 'Frontend', 'DevOps'].map(item => <li key={item}>{item}</li>)}</ul></div>
        <div><h2 className={heading}>Seguimi</h2><div className="mt-4 flex flex-wrap gap-2">{parseLinks(settings.socialLinksJson).map((item, index) => <a key={item.url + index} href={item.url} target="_blank" rel="noreferrer noopener" className={`rounded-full border border-current/30 px-3 py-2 text-xs font-bold transition hover:bg-current/10 ${focusRing}`}>{item.label}</a>)}</div></div>
      </div>
      <div className="border-t border-current/10"><div className={`${wrap} flex flex-col gap-2 py-5 text-xs sm:flex-row sm:items-center sm:justify-between`}><span className="opacity-70">© {new Date().getFullYear()} {settings.authorName}. {settings.copyrightText}</span><a href="/" className={`opacity-70 transition hover:underline hover:opacity-100 ${focusRing}`}>Portfolio personale</a></div></div>
    </footer>
  );
}

export function BlogIndexPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState<BlogSettings>(defaultBlogSettings);
  useEffect(() => { blogApi.settings().then(value => setSettings(value)).catch(() => undefined); }, []);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tutti');

  useEffect(() => {
    let active = true;
    blogApi.list().then(result => { if (active) setPosts(result.items); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Non è stato possibile caricare gli articoli.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => { document.title = `Blog — ${settings.siteName}`; }, [settings.siteName]);

  const categories = useMemo(() => [...new Set(posts.map(post => post.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it')), [posts]);
  const filteredPosts = useMemo(() => posts.filter(post => {
    const matchesCategory = selectedCategory === 'Tutti' || post.category === selectedCategory;
    const term = search.trim().toLocaleLowerCase('it');
    const matchesSearch = !term || [post.title, post.excerpt, post.category, post.contentMarkdown].some(value => value?.toLocaleLowerCase('it').includes(term));
    return matchesCategory && matchesSearch;
  }), [posts, search, selectedCategory]);
  const featured = filteredPosts[0];
  const otherPosts = settings.showFeaturedArticle ? filteredPosts.slice(1) : filteredPosts;

  return (
    <div data-blog-template={settings.template} data-card-style={settings.cardStyle} data-button-style={settings.buttonStyle} data-radius={settings.borderRadius} data-shadow={settings.shadowStyle} data-article-layout={settings.articleLayout} className="min-h-screen font-sans text-slate-800 antialiased selection:bg-brand-600 selection:text-white" style={blogThemeStyle(settings)}>
      <style>{safeCss(settings.customCss)}</style>
      {settings.showHeader && <BlogHeader settings={settings} />}
      {settings.showHero && <BlogHero settings={settings} search={search} onSearch={setSearch} categories={categories.length ? categories : categoriesFallback} selected={selectedCategory} onSelect={setSelectedCategory} />}
      <main className={`${wrap} py-8 sm:py-12`}>
        {loading && <div role="status" className="rounded-3xl border border-lav-300 bg-white p-10 text-center font-semibold text-brand-800 shadow-sm">Caricamento degli articoli…</div>}
        {error && <div role="alert" className="rounded-3xl border border-red-200 bg-white p-8 text-center text-red-700 shadow-sm">{error}</div>}
        {!loading && !error && filteredPosts.length === 0 && <div className="rounded-3xl border border-dashed border-brand-200 bg-white p-12 text-center shadow-sm"><Sparkles className="mx-auto text-brand-600" size={28} /><h2 className="mt-4 text-2xl font-extrabold text-brand-900">{posts.length ? 'Nessun articolo trovato' : 'I primi articoli stanno arrivando'}</h2><p className="mt-2 text-sm text-slate-600">{posts.length ? 'Prova a cambiare la ricerca o la categoria selezionata.' : 'Qui troverai approfondimenti su sviluppo software, architetture e tecnologia.'}</p>{(search || selectedCategory !== 'Tutti') && <button type="button" onClick={() => { setSearch(''); setSelectedCategory('Tutti'); }} className="mt-5 rounded-full bg-brand-600 px-5 py-2 text-sm font-bold text-white">Azzera filtri</button>}</div>}
        {!loading && !error && featured && (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div>
              {settings.showFeaturedArticle && <a href={`/blog/${featured.slug}`} className={`group grid overflow-hidden rounded-[1.8rem] border border-lav-300 bg-white shadow-[0_14px_38px_rgba(30,41,91,.12)] transition hover:-translate-y-1 hover:shadow-[0_22px_50px_rgba(28,51,200,.18)] md:grid-cols-[.95fr_1.05fr] ${focusRing}`}>
                <div className="relative min-h-64 overflow-hidden bg-brand-900">{featured.coverImageUrl ? <img src={featured.coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" /> : <div className="absolute inset-0"><TechVisual label=".NET 10" /></div>}<span className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-lav-300/70 bg-white/95 px-4 py-2 text-xs font-extrabold text-brand-700 shadow-lg"><Sparkles size={14} /> In evidenza</span></div>
                <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10"><span className="w-fit rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-brand-700">{featured.category}</span><h2 className="mt-4 text-2xl font-black leading-tight tracking-tight text-brand-900 sm:text-3xl">{featured.title}</h2><p className="mt-4 line-clamp-3 text-sm leading-7 text-slate-600 sm:text-base">{featured.excerpt}</p><div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5"><PostMeta post={featured} minutes={readingTime(featured.contentMarkdown || '')} showReadingTime={settings.showReadingTime} /><span className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(225,29,72,.25)]">Leggi <ArrowRight size={16} /></span></div></div>
              </a>}
              {otherPosts.length > 0 && <div className="mb-5 mt-10 flex items-end justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-brand-700">Dal blog</p><h2 className="mt-2 text-2xl font-black tracking-tight text-brand-900 sm:text-3xl">Ultimi articoli</h2></div><span className="rounded-full border border-lav-300 bg-white px-4 py-2 text-xs font-bold text-brand-800">{filteredPosts.length} {filteredPosts.length === 1 ? 'articolo' : 'articoli'}</span></div>}
              {otherPosts.length > 0 && <div className="blog-post-grid grid gap-5">{otherPosts.map(post => <ArticleCard key={post.id} post={post} settings={settings} />)}</div>}
            </div>
            {settings.showSidebar && <aside className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
              {settings.showAuthorCard && <section className="rounded-[1.6rem] border border-lav-300 bg-white p-6 shadow-[0_10px_30px_rgba(30,41,91,.09)]"><div className="flex items-center gap-4"><BrandMark settings={settings} /><div><h2 className="font-extrabold text-brand-900">{settings.authorName}</h2><p className="mt-1 text-xs font-semibold text-brand-700">{settings.tagline}</p></div></div><p className="mt-5 text-sm leading-6 text-slate-600">{settings.footerDescription}</p><a href="/#chi-sono" className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-brand-700 hover:text-brand-900">Scopri il mio profilo <ArrowRight size={15} /></a></section>}
              <section className="card-blue overflow-hidden rounded-[1.6rem] p-6 text-white shadow-[0_12px_35px_rgba(8,19,85,.25)]"><div className="flex items-center gap-2 text-cyan-200"><FolderOpen size={18} /><span className="text-xs font-extrabold uppercase tracking-[.18em]">Esplora</span></div><h2 className="mt-3 text-xl font-extrabold">Categorie</h2><div className="mt-4 flex flex-wrap gap-2">{(categories.length ? categories : categoriesFallback).map(category => <button key={category} type="button" onClick={() => { setSelectedCategory(category); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:border-cyan-200 hover:bg-cyan-300/15">{category}</button>)}</div></section>
            </aside>}
          </div>
        )}
      </main>
      {settings.showFooter && <BlogFooter settings={settings} />}
    </div>
  );
}

function slugifyHeading(value: string) {
  return value.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function renderInline(value: string): ReactNode[] {
  const pattern = /(!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\))|(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) nodes.push(value.slice(cursor, index));
    if (match[1]) nodes.push(<img key={index} src={match[3]} alt={match[2]} loading="lazy" className="my-6 max-h-[34rem] w-full rounded-2xl object-contain" />);
    else if (match[4]) nodes.push(<a key={index} href={match[6]} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline underline-offset-4">{match[5]}</a>);
    else if (match[7]) nodes.push(<strong key={index}>{match[8]}</strong>);
    else if (match[9]) nodes.push(<em key={index}>{match[10]}</em>);
    else if (match[11]) nodes.push(<code key={index} className="rounded bg-slate-100 px-1.5 py-0.5 text-[.9em] text-brand-800">{match[12]}</code>);
    cursor = index + match[0].length;
  }
  if (cursor < value.length) nodes.push(value.slice(cursor));
  return nodes;
}

function MarkdownBody({ markdown }: { markdown: string }) {
  const blocks: ReactNode[] = [];
  const lines = markdown.split(/\r?\n/);
  let codeLines: string[] = [];
  let codeLanguage = '';
  let inCode = false;
  let listItems: string[] = [];
  let orderedItems: string[] = [];
  const flushLists = (key: string) => {
    if (listItems.length) { blocks.push(<ul key={'ul-' + key} className="my-5 list-disc space-y-2 pl-6 text-base leading-8 text-slate-700">{listItems.map((item, index) => <li key={index}>{renderInline(item)}</li>)}</ul>); listItems = []; }
    if (orderedItems.length) { blocks.push(<ol key={'ol-' + key} className="my-5 list-decimal space-y-2 pl-6 text-base leading-8 text-slate-700">{orderedItems.map((item, index) => <li key={index}>{renderInline(item)}</li>)}</ol>); orderedItems = []; }
  };
  const cells = (value: string) => value.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
  lines.forEach((line, index) => {
    if (line.trim().startsWith('```')) {
      flushLists(String(index));
      if (inCode) blocks.push(<div key={'code-' + index} className="my-8 overflow-hidden rounded-2xl border border-white/10 bg-navy-950 text-cyan-50 shadow-[0_14px_35px_rgba(2,8,23,.2)]"><div className="border-b border-white/10 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-accent-300">{codeLanguage || 'code'}</div><pre className="overflow-x-auto p-5 text-sm leading-7"><code>{codeLines.join('\n')}</code></pre></div>);
      else codeLanguage = line.trim().slice(3).trim();
      codeLines = []; inCode = !inCode; return;
    }
    if (inCode) { codeLines.push(line); return; }
    if (!line.trim()) { flushLists(String(index)); return; }
    if (/^\s*([-*_])\1\1+\s*$/.test(line)) { flushLists(String(index)); blocks.push(<hr key={'hr-' + index} className="my-10 border-slate-200" />); return; }
    if (/^\s*\|/.test(line) && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) {
      flushLists(String(index));
      const rows = [cells(line)];
      let cursor = index + 2;
      while (cursor < lines.length && /^\s*\|/.test(lines[cursor])) rows.push(cells(lines[cursor++]));
      blocks.push(<div key={'table-' + index} className="my-8 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full border-collapse text-left text-sm"><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex} className={rowIndex === 0 ? 'bg-slate-50 font-bold text-slate-900' : 'border-t border-slate-100'}>{row.map((cell, cellIndex) => rowIndex === 0 ? <th key={cellIndex} className="px-4 py-3">{renderInline(cell)}</th> : <td key={cellIndex} className="px-4 py-3 text-slate-700">{renderInline(cell)}</td>)}</tr>)}</tbody></table></div>);
      for (let skip = index + 1; skip < cursor; skip++) lines[skip] = '';
      return;
    }
    if (/^[-*+]\s+/.test(line)) { orderedItems = []; listItems.push(line.replace(/^[-*+]\s+/, '')); return; }
    if (/^\d+[.)]\s+/.test(line)) { listItems = []; orderedItems.push(line.replace(/^\d+[.)]\s+/, '')); return; }
    flushLists(String(index));
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const id = slugifyHeading(heading[2]);
      const cls = level === 1 ? 'mt-12 text-3xl font-black tracking-tight text-brand-900 sm:text-4xl' : level === 2 ? 'mt-10 text-2xl font-extrabold tracking-tight text-brand-900' : 'mt-8 text-xl font-extrabold text-brand-900';
      blocks.push(level === 1 ? <h2 id={id} key={index} className={cls}>{renderInline(heading[2])}</h2> : level === 2 ? <h2 id={id} key={index} className={cls}>{renderInline(heading[2])}</h2> : <h3 id={id} key={index} className={cls}>{renderInline(heading[2])}</h3>);
    } else if (/^>\s?/.test(line)) blocks.push(<blockquote key={index} className="my-7 rounded-r-2xl border-l-4 border-brand-600 bg-brand-50 px-6 py-4 text-lg italic leading-8 text-brand-900">{renderInline(line.replace(/^>\s?/, ''))}</blockquote>);
    else blocks.push(<p key={index} className="my-5 text-base leading-8 text-slate-700 sm:text-lg">{renderInline(line)}</p>);
  });
  flushLists('final');
  if (inCode && codeLines.length) blocks.push(<pre key="code-final" className="my-8 overflow-x-auto rounded-2xl bg-navy-950 p-5 text-sm leading-7 text-cyan-50"><code>{codeLines.join('\n')}</code></pre>);
  return <div className="mt-8">{blocks}</div>;
}

function ArticleContents({ markdown }: { markdown: string }) {
  const headings = markdown.split(/\r?\n/).map(line => line.match(/^##\s+(.+)$/)).filter((match): match is RegExpMatchArray => Boolean(match)).map(match => match[1]);
  if (!headings.length) return null;
  return <nav aria-label="Indice dell'articolo" className="rounded-2xl border border-lav-300 bg-white p-5 shadow-sm"><h2 className="font-extrabold text-brand-900">In questo articolo</h2><ol className="mt-4 space-y-3">{headings.map(heading => <li key={heading}><a href={`#${slugifyHeading(heading)}`} className="text-sm font-medium text-slate-600 transition hover:text-brand-700">{heading}</a></li>)}</ol></nav>;
}

export function BlogArticlePage({ slug }: { slug: string }) {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState<BlogSettings>(defaultBlogSettings);
  useEffect(() => { blogApi.settings().then(value => setSettings(value)).catch(() => undefined); }, []);
  useEffect(() => {
    let active = true;
    blogApi.get(slug).then(result => { if (active) setPost(result); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Articolo non trovato.'); });
    return () => { active = false; };
  }, [slug]);
  useEffect(() => {
    if (!post) return;
    document.title = (post.seoTitle || post.title) + ' — ' + settings.siteName;
    const description = post.seoDescription || post.excerpt;
    let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta); }
    meta.content = description;
    for (const [property, value] of [['og:title', post.seoTitle || post.title], ['og:description', description], ['og:type', 'article'], ['og:url', window.location.href]] as const) {
      let tag = document.querySelector('meta[property="' + property + '"]') as HTMLMetaElement | null;
      if (!tag) { tag = document.createElement('meta'); tag.setAttribute('property', property); document.head.appendChild(tag); }
      tag.content = value;
    }
  }, [post, settings.siteName]);

  return (
    <div data-blog-template={settings.template} data-card-style={settings.cardStyle} data-button-style={settings.buttonStyle} data-radius={settings.borderRadius} data-shadow={settings.shadowStyle} data-article-layout={settings.articleLayout} className="min-h-screen font-sans text-slate-800 antialiased selection:bg-brand-600 selection:text-white" style={blogThemeStyle(settings)}>
      <style>{safeCss(settings.customCss)}</style>
      {settings.showHeader && <BlogHeader settings={settings} />}
      <main>
        {error ? <section className={`${wrap} py-20`}><div className="rounded-3xl border border-red-200 bg-white p-10 text-center"><h1 className="text-3xl font-black text-brand-900">Articolo non disponibile</h1><a className="mt-6 inline-flex items-center gap-2 font-bold text-brand-700" href="/blog"><ArrowLeft size={17} /> Torna al blog</a></div></section>
        : !post ? <section className={`${wrap} py-20`}><div role="status" className="rounded-3xl border border-lav-300 bg-white p-10 text-center font-semibold text-brand-800">Caricamento articolo…</div></section>
        : <>
          <div className="border-b border-lav-300 bg-white/70"><div className={`${wrap} py-4 text-xs text-slate-500`}><a href="/blog" className="hover:text-brand-700 hover:underline">Blog</a><span className="mx-2">/</span><span>{post.category}</span><span className="mx-2">/</span><span className="text-brand-900">{post.title}</span></div></div>
          {settings.showArticleCover && <section className="pb-10 pt-6"><div className={wrap}><div className="overflow-hidden rounded-[1.8rem] border border-lav-300 shadow-xl">{post.coverImageUrl ? <img src={post.coverImageUrl} alt="" className="max-h-[24rem] w-full object-cover" /> : <TechVisual label={post.category || 'TECH'} />}</div></div></section>}
          <div className={`${wrap} grid items-start gap-7 pb-16 ${settings.showSidebar ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : ""}`}>
            <article data-blog-region="article" className={`${settings.showArticleCover ? '-mt-14' : 'mt-8'} relative z-10 rounded-[1.8rem] border border-lav-300 bg-white p-6 shadow-[0_18px_50px_rgba(30,41,91,.14)] sm:p-9 lg:p-12`}>
              <a href="/blog" className={`mb-7 inline-flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-900 ${focusRing}`}><ArrowLeft size={16} /> Tutti gli articoli</a>
              <span className="inline-flex rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-brand-700">{post.category}</span>
              <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight text-brand-900 sm:text-4xl lg:text-5xl">{post.title}</h1>
              <p className="mt-5 text-lg leading-8 text-slate-600">{post.excerpt}</p>
              <div className="mt-7 flex flex-wrap items-center gap-5 border-b border-slate-100 pb-6"><PostMeta post={post} minutes={readingTime(post.contentMarkdown || '')} showReadingTime={settings.showReadingTime} />{post.tags.length > 0 && <span className="inline-flex items-center gap-2 text-xs text-slate-500"><Tag size={14} />{post.tags.join(' · ')}</span>}</div>
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 py-5" aria-label="Condividi articolo">
                <span className="mr-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><Share2 size={16} /> Condividi</span>
                <a className="inline-flex items-center gap-2 rounded-full border border-lav-300 px-3 py-2 text-xs font-semibold hover:border-blue-400 hover:text-brand-700" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer"><Share2 size={14} /> LinkedIn</a>
                <a className="inline-flex items-center gap-2 rounded-full border border-lav-300 px-3 py-2 text-xs font-semibold hover:border-brand-500 hover:text-brand-700" href={`https://wa.me/?text=${encodeURIComponent(post.title + ' ' + window.location.href)}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>
                <a className="inline-flex items-center gap-2 rounded-full border border-lav-300 px-3 py-2 text-xs font-semibold hover:border-brand-500 hover:text-brand-700" href={`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(post.title)}`} target="_blank" rel="noreferrer"><Send size={14} /> Telegram</a>
                <button type="button" className="inline-flex items-center gap-2 rounded-full border border-lav-300 px-3 py-2 text-xs font-semibold hover:border-violet-400 hover:text-brand-900" onClick={() => { void navigator.clipboard.writeText(window.location.href); }}><Copy size={14} /> Copia link</button>
              </div>
              <MarkdownBody markdown={post.contentMarkdown} />
              <div className="mt-12 border-t border-slate-100 pt-7"><p className="text-sm font-bold text-slate-500">Hai trovato utile questo articolo?</p><a href="/#contatti" className="mt-3 inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-rose-700">Parliamone <ArrowRight size={16} /></a></div>
            </article>
            {settings.showSidebar && <aside className="grid gap-5 lg:sticky lg:top-24"><ArticleContents markdown={post.contentMarkdown} />{settings.showAuthorCard && <section className="rounded-2xl border border-lav-300 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><BrandMark settings={settings} /><div><h2 className="font-extrabold text-brand-900">{settings.authorName}</h2><p className="text-xs text-slate-500">{settings.tagline}</p></div></div><p className="mt-4 text-sm leading-6 text-slate-600">{settings.footerDescription}</p><a href="/#chi-sono" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-brand-700">Profilo completo <ArrowRight size={14} /></a></section>}</aside>}
          </div>
        </>}
      </main>
      {settings.showFooter && <BlogFooter settings={settings} />}
    </div>
  );
}

export default function BlogRoute() {
  const path = window.location.pathname;
  if (path === '/blog' || path === '/blog/') return <BlogIndexPage />;
  return <BlogArticlePage slug={decodeURIComponent(path.slice('/blog/'.length))} />;
}
