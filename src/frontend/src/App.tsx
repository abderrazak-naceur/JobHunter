import { useEffect, useRef, useState } from 'react';
import { BookOpen, BriefcaseBusiness, ExternalLink, KeyRound, LayoutDashboard, LogOut, Palette, Search, Target, Users, BrainCircuit, type LucideIcon } from 'lucide-react';
import { Toaster } from 'sonner';
import AccountPage from './admin/account/AccountPage';
import DataExport from './admin/account/DataExport';
import ApplicationsPage from './admin/applications/ApplicationsPage';
import Dashboard, { type AdminTab } from './admin/Dashboard';
import PortfolioAdmin from './admin/portfolio/PortfolioAdmin';
import BlogAdmin from './admin/blog/BlogAdmin';
import ContactsPage from './admin/contacts/ContactsPage';
import CompanyRadar from './CompanyRadar';
import JobDiscovery from './JobDiscovery';
import RagAssistant from './admin/RagAssistant';
import RagAssistant from './admin/RagAssistant';
import { signOut } from './auth/session';
import './styles.css';

type NavItem = { id: AdminTab; label: string; icon: LucideIcon; group: string };

const nav: NavItem[] = [
  { id: 'overview', label: 'Panoramica', icon: LayoutDashboard, group: 'Ricerca del lavoro' },
  { id: 'discovery', label: 'Job Discovery', icon: Search, group: 'Ricerca del lavoro' },
  { id: 'rag', label: 'RAG Assistant', icon: BrainCircuit, group: 'AI & Apprendimento' },
  { id: 'rag', label: 'RAG Assistant', icon: BrainCircuit, group: 'AI & Apprendimento' },
  { id: 'companies', label: 'Company Radar', icon: Target, group: 'Ricerca del lavoro' },
  { id: 'applications', label: 'Candidature', icon: BriefcaseBusiness, group: 'Ricerca del lavoro' },
  { id: 'contacts', label: 'Contatti', icon: Users, group: 'Ricerca del lavoro' },
  { id: 'portfolio', label: 'Portfolio', icon: Palette, group: 'Sito pubblico' },
  { id: 'blog', label: 'Blog', icon: BookOpen, group: 'Sito pubblico' },
  { id: 'account', label: 'Sicurezza', icon: KeyRound, group: 'Account' }
];
const groups = Array.from(new Set(nav.map(item => item.group)));

/** The area named in the address (#candidature...), so a reload or a bookmark returns to it. */
function tabFromHash(current: AdminTab = 'overview'): AdminTab {
  const id = window.location.hash.replace('#', '');
  // Other anchors (such as the skip link, #contenuto) are not areas: stay where we are.
  return nav.some(item => item.id === id) ? (id as AdminTab) : current;
}

/** Private area: everything that can be created, edited and deleted lives here. */
export default function App() {
  const [tab, setTabState] = useState<AdminTab>(tabFromHash);
  const setTab = (next: AdminTab) => {
    if (window.location.hash !== '#' + next) window.history.pushState(null, '', '#' + next);
    setTabState(next);
  };

  useEffect(() => {
    const onNavigate = () => setTabState(current => tabFromHash(current));
    window.addEventListener('popstate', onNavigate);
    window.addEventListener('hashchange', onNavigate);
    return () => {
      window.removeEventListener('popstate', onNavigate);
      window.removeEventListener('hashchange', onNavigate);
    };
  }, []);
  const current = nav.find(item => item.id === tab)!;
  const dateText = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const today = dateText.charAt(0).toUpperCase() + dateText.slice(1);
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    document.title = `${current.label} · Portfolio - area privata`;
    // After choosing an area, keyboard and screen reader users land on its content, not back on the menu.
    if (firstRender.current) firstRender.current = false;
    else mainRef.current?.focus();
  }, [current.label]);
  return (
    <div className="app-shell">
      <a href="#contenuto" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-slate-900">
        Vai al contenuto
      </a>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">P</div>
          <div><strong>Portfolio</strong><small>AREA PRIVATA</small></div>
        </div>
        <nav aria-label="Aree di gestione">
          {groups.map(group => (
            <div key={group} className="nav-group">
              <p className="workspace-label">{group}</p>
              {nav.filter(item => item.group === group).map(item => {
                const Icon = item.icon;
                return (
                  <button key={item.id} title={item.label} className={`nav-item ${tab === item.id ? 'active' : ''}`} aria-label={item.label} aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>
                    <Icon size={18} aria-hidden="true" /><span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a className="nav-item" title="Vedi il sito" href="/" target="_blank" rel="noreferrer" aria-label="Vedi il sito (si apre in una nuova scheda)"><ExternalLink size={18} aria-hidden="true" /><span>Vedi il sito</span></a>
          <button className="nav-item" title="Esci" aria-label="Esci" onClick={signOut}><LogOut size={18} aria-hidden="true" /><span>Esci</span></button>
        </div>
      </aside>

      <main className="main" id="contenuto" ref={mainRef} tabIndex={-1} aria-label={current.label}>
        <header className="topbar">
          <div className="crumb">Gestione <span>/</span> {current.label}</div>
          <div className="topbar-right">
            <span className="topbar-date">{today}</span>
            <div className="avatar" aria-hidden="true">AN</div>
          </div>
        </header>
        <section className="content">
          {tab === 'overview' && <Dashboard onNavigate={setTab} />}
          {tab === 'applications' && <ApplicationsPage />}
          {tab === 'portfolio' && <PortfolioAdmin />}
          {tab === 'blog' && <BlogAdmin />}
          {tab === 'contacts' && <ContactsPage />}
          {tab === 'discovery' && <JobDiscovery />}
          {tab === 'rag' && <RagAssistant />}
          {tab === 'rag' && <RagAssistant />}
          {tab === 'companies' && <CompanyRadar />}
          {tab === 'account' && (
            <div className="space-y-6">
              <AccountPage />
              <DataExport />
            </div>
          )}
        </section>
      </main>

      <Toaster richColors position="top-right" />
    </div>
  );
}
