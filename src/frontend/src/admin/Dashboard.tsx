import { useEffect, useState } from 'react';
import { BookOpen, BriefcaseBusiness, Palette, Search, Target } from 'lucide-react';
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

export type AdminTab = 'overview' | 'applications' | 'portfolio' | 'blog' | 'contacts' | 'discovery' | 'companies' | 'account';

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
  const cards = summary
    ? [
        { label: 'Candidature', value: summary.total, hint: 'In totale' },
        { label: 'In corso', value: inProgress, hint: 'Candidate, screening o colloquio' },
        { label: 'Colloqui', value: summary.byStatus.Interview, hint: 'Da affrontare o in corso' },
        { label: 'Offerte', value: summary.byStatus.Offer, hint: 'Da valutare' }
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Area privata</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Panoramica</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">A che punto è la tua ricerca di lavoro e cosa c’è da fare.</p>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!summary && !error && <p role="status" className="text-sm text-muted-foreground">Caricamento...</p>}

      {summary && (
        <>
          <ul aria-label="Numeri" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(card => (
              <li key={card.label}>
                <Card className="h-full">
                  <CardHeader className="pb-2">
                    <CardDescription>{card.label}</CardDescription>
                    <CardTitle className="text-4xl font-black text-primary">{card.value}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">{card.hint}</CardContent>
                </Card>
              </li>
            ))}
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
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={() => onNavigate('applications')}><BriefcaseBusiness /> Candidature</Button>
          <Button variant="outline" onClick={() => onNavigate('portfolio')}><Palette /> Modifica il portfolio</Button>
          <Button variant="outline" onClick={() => onNavigate('blog')}><BookOpen /> Gestisci il blog</Button>
          <Button variant="outline" onClick={() => onNavigate('discovery')}><Search /> Job Discovery</Button>
          <Button variant="outline" onClick={() => onNavigate('companies')}><Target /> Company Radar</Button>
        </CardContent>
      </Card>
    </div>
  );
}
