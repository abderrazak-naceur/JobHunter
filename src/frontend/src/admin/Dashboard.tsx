import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Award, BookOpen, BriefcaseBusiness, CalendarClock, MessagesSquare, Palette, Search, Target, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { APPLICATION_STATUSES, applicationApi, type Application, type ApplicationSummary } from '@/services/applicationApi';
import { contactApi, type ContactSummary } from '@/services/contactApi';
import { jobDiscoveryApi, type JobListing } from '@/services/jobDiscoveryApi';
import AnalyticsPanel from './AnalyticsPanel';
import { formatDate, isOverdue, statusMeta } from './applications/statusMeta';

/** An application still waiting for an answer this many days after the last change. */
const STALE_AFTER_DAYS = 14;
const DAY_MS = 86_400_000;

export type AdminTab = 'overview' | 'applications' | 'portfolio' | 'blog' | 'contacts' | 'discovery' | 'companies' | 'account' | 'rag';

/** Where the job search stands, and what to do next. */
export default function Dashboard({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const [summary, setSummary] = useState<ApplicationSummary | null>(null);
  const [error, setError] = useState('');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [contacts, setContacts] = useState<ContactSummary | null>(null);
  const [stale, setStale] = useState<Application[]>([]);

  // These extra cards are a convenience: if one cannot load, it is simply left out.
  useEffect(() => {
    let active = true;
    jobDiscoveryApi.jobs({ minimumMatchScore: 70, page: 1, pageSize: 50 })
      .then(result => { if (active) setJobs([...result.items].sort((a, b) => b.matchScore - a.matchScore).slice(0, 5)); }).catch(() => undefined);
    contactApi.summary()
      .then(result => { if (active) setContacts(result); }).catch(() => undefined);
    applicationApi.list({ status: 'Applied', page: 1, pageSize: 100 })
      .then(result => {
        if (!active) return;
        const limit = Date.now() - STALE_AFTER_DAYS * DAY_MS;
        // Waiting time counts from the day it was sent; the last edit is only a fallback.
        const since = (item: Application) => item.appliedOn ?? item.updatedAt;
        setStale(result.items
          .filter(item => new Date(since(item)).getTime() < limit)
          .sort((a, b) => since(a).localeCompare(since(b))));
      }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    applicationApi.summary()
      .then(result => { if (active) setSummary(result); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Impossibile caricare i dati.'); });
    return () => { active = false; };
  }, []);

  const inProgress = summary ? summary.byStatus.Applied + summary.byStatus.Screening + summary.byStatus.Interview : 0;
  const cards: { label: string; value: number; hint: string; icon: LucideIcon; tint: string; ink: string }[] = summary
    ? [
        { label: 'Candidature', value: summary.total, hint: 'In totale', icon: BriefcaseBusiness, tint: '#e0e4fa', ink: '#1c33c8' },
        { label: 'In corso', value: inProgress, hint: 'Candidate, screening o colloquio', icon: Activity, tint: '#ede9fe', ink: '#6d28d9' },
        { label: 'Colloqui', value: summary.byStatus.Interview, hint: 'Da affrontare o in corso', icon: MessagesSquare, tint: '#d1fae5', ink: '#047857' },
        { label: 'Offerte', value: summary.byStatus.Offer, hint: 'Da valutare', icon: Award, tint: '#fef3c7', ink: '#b45309' }
      ]
    : [];

  const hour = new Date().getHours();
  const greeting = hour < 13 ? 'Buongiorno' : hour < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const next = summary?.upcoming[0];
  const intro = !summary
    ? 'Ecco a che punto è la tua ricerca di lavoro.'
    : inProgress === 0
      ? 'Non hai candidature in corso: è un buon momento per cercare nuove offerte.'
      : `${inProgress === 1 ? 'Hai 1 candidatura in corso' : `Hai ${inProgress} candidature in corso`}${next ? `. Prossimo passo: ${next.nextStep || 'da definire'} (${next.company}, ${formatDate(next.nextStepOn)})` : ''}.`;

  const shortcuts: { tab: AdminTab; label: string; hint: string; icon: LucideIcon; tint: string; ink: string }[] = [
    { tab: 'applications', label: 'Candidature', hint: 'Stato e prossimi passi', icon: BriefcaseBusiness, tint: '#e0e4fa', ink: '#1c33c8' },
    { tab: 'discovery', label: 'Job Discovery', hint: 'Cerca nuove offerte', icon: Search, tint: '#cffafe', ink: '#0e7490' },
    { tab: 'companies', label: 'Company Radar', hint: 'Aziende da tenere d’occhio', icon: Target, tint: '#ffe4e6', ink: '#be123c' },
    { tab: 'portfolio', label: 'Modifica il portfolio', hint: 'Profilo, esperienze e CV', icon: Palette, tint: '#ede9fe', ink: '#6d28d9' },
    { tab: 'blog', label: 'Gestisci il blog', hint: 'Articoli e bozze', icon: BookOpen, tint: '#d1fae5', ink: '#047857' }
  ];

  return (
    <div className="space-y-6">
      <section className="hero-card" aria-label="Riepilogo">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Panoramica</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{greeting}.</h1>
        <p className="mt-2 max-w-2xl text-white/80">{intro}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button className="bg-rose-600 text-white hover:bg-rose-700" onClick={() => onNavigate('discovery')}><Search /> Cerca nuove offerte</Button>
          <Button variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={() => onNavigate('applications')}><CalendarClock /> Vedi le candidature</Button>
        </div>
      </section>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!summary && !error && <p role="status" className="text-sm text-muted-foreground">Caricamento...</p>}

      {summary && (
        <>
          <ul aria-label="Numeri" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {cards.map(card => {
              const Icon = card.icon;
              return (
                <li key={card.label}>
                  <Card className="stat-tile h-full gap-3" style={{ '--tint': card.tint } as React.CSSProperties}>
                    <CardHeader className="pb-0">
                      <span className="mb-1 grid size-10 place-items-center rounded-xl" style={{ background: card.tint, color: card.ink }}><Icon className="size-5" aria-hidden="true" /></span>
                      <CardDescription className="font-medium">{card.label}</CardDescription>
                      <CardTitle className="text-4xl font-black text-primary">{card.value}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">{card.hint}</CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Prossimi passi</CardTitle>
                <CardDescription>Le candidature aperte con una scadenza, dalla più vicina.</CardDescription>
              </CardHeader>
              <CardContent>
                {summary.upcoming.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nessun passo in programma. Aggiungi una data alle tue candidature.</p>
                ) : (
                  <ul className="divide-y">
                    {summary.upcoming.map(step => {
                      const overdue = isOverdue(step.nextStepOn);
                      return (
                        <li key={step.id} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{step.nextStep || 'Prossimo passo'}</p>
                            <p className="truncate text-sm text-muted-foreground">{step.company} · {step.role}</p>
                          </div>
                          <span className={`shrink-0 text-sm ${overdue ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>
                            {formatDate(step.nextStepOn)}{overdue && ' · in ritardo'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Per stato</CardTitle>
                <CardDescription>Quante candidature ci sono in ogni fase.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {APPLICATION_STATUSES.map(status => (
                    <li key={status} className="flex items-center justify-between">
                      <Badge variant="outline" className={statusMeta[status].className}>{statusMeta[status].label}</Badge>
                      <span className="font-semibold">{summary.byStatus[status]}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {(jobs.length > 0 || (contacts?.followUpsDue ?? 0) > 0 || stale.length > 0) && (
            <div className="grid gap-6 lg:grid-cols-3">
              {jobs.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Offerte compatibili</CardTitle>
                    <CardDescription>Le più compatibili con il tuo profilo (almeno 70%).</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ul className="divide-y">
                      {jobs.map(job => (
                        <li key={job.id} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{job.title}</p>
                            <p className="truncate text-sm text-muted-foreground">{job.companyName}</p>
                          </div>
                          <Badge variant="secondary">{job.matchScore}%</Badge>
                        </li>
                      ))}
                    </ul>
                    <Button size="sm" variant="outline" onClick={() => onNavigate('discovery')}>Vedi tutte le offerte</Button>
                  </CardContent>
                </Card>
              )}
              {contacts && contacts.followUpsDue > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Da ricontattare</CardTitle>
                    <CardDescription>{contacts.followUpsDue === 1 ? '1 persona' : `${contacts.followUpsDue} persone`} oggi o in ritardo.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ul className="divide-y">
                      {contacts.nextFollowUps.slice(0, 5).map(contact => (
                        <li key={contact.id} className="flex items-center justify-between gap-3 py-2">
                          <p className="truncate font-medium">{contact.name}</p>
                          <span className={`shrink-0 text-sm ${isOverdue(contact.nextFollowUpOn) ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>{formatDate(contact.nextFollowUpOn)}</span>
                        </li>
                      ))}
                    </ul>
                    <Button size="sm" variant="outline" onClick={() => onNavigate('contacts')}>Vai ai contatti</Button>
                  </CardContent>
                </Card>
              )}
              {stale.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Senza risposta</CardTitle>
                    <CardDescription>Inviate da oltre {STALE_AFTER_DAYS} giorni senza novità: forse è ora di un follow-up.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ul className="divide-y">
                      {stale.slice(0, 5).map(item => (
                        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{item.company}</p>
                            <p className="truncate text-sm text-muted-foreground">{item.role}</p>
                          </div>
                          <span className="shrink-0 text-sm text-muted-foreground">{formatDate(item.appliedOn)}</span>
                        </li>
                      ))}
                    </ul>
                    <Button size="sm" variant="outline" onClick={() => onNavigate('applications')}>Controlla l'elenco</Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}

      <AnalyticsPanel />

      <Card>
        <CardHeader>
          <CardTitle>Vai a</CardTitle>
          <CardDescription>Le aree che usi di più, a portata di clic.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.tab} type="button" className="shortcut" onClick={() => onNavigate(item.tab)}>
                <span className="shortcut-icon" style={{ '--tint': item.tint, '--ink': item.ink } as React.CSSProperties}><Icon className="size-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><strong>{item.label}</strong><small>{item.hint}</small></span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
