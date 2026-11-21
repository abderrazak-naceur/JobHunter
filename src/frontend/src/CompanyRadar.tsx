import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2, ExternalLink, Pencil, Plus, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { companyApi, type Company, type CompanyPriority, type CompanyRequest } from './services/companyApi';

const emptyForm: CompanyRequest = {
  name: '', website: '', careersUrl: '', location: 'Milano', sector: 'Software / IT',
  technologies: '.NET, C#, React', priority: 'Media', notes: '', followed: true
};

const PRIORITIES: CompanyPriority[] = ['Alta', 'Media', 'Bassa'];
const priorityRank: Record<CompanyPriority, number> = { Alta: 0, Media: 1, Bassa: 2 };
const priorityClass: Record<CompanyPriority, string> = {
  Alta: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200',
  Media: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200',
  Bassa: ''
};
const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm';

/** Target companies: who to watch, how much it matters, and where their careers page is. */
export default function CompanyRadar() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<CompanyPriority | ''>('');
  const [onlyFollowed, setOnlyFollowed] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CompanyRequest>(emptyForm);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await companyApi.list(query);
      setCompanies(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile caricare le aziende.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { void loadCompanies(); }, [loadCompanies]);

  const followedCount = useMemo(() => companies.filter(company => company.followed).length, [companies]);
  const highCount = useMemo(() => companies.filter(company => company.priority === 'Alta').length, [companies]);
  const visible = useMemo(() => companies
    .filter(company => (!priorityFilter || company.priority === priorityFilter) && (!onlyFollowed || company.followed))
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.name.localeCompare(b.name)),
  [companies, priorityFilter, onlyFollowed]);
  const filtering = Boolean(query || priorityFilter || onlyFollowed);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setShowForm(true);
  }

  function openEditForm(company: Company) {
    setEditingId(company.id);
    setForm({
      name: company.name, website: company.website, careersUrl: company.careersUrl,
      location: company.location, sector: company.sector, technologies: company.technologies,
      priority: company.priority, notes: company.notes, followed: company.followed
    });
    setError('');
    setShowForm(true);
  }

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingId) await companyApi.update(editingId, form);
      else await companyApi.create(form);
      toast.success(editingId ? 'Azienda aggiornata' : `${form.name} aggiunta al radar`);
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadCompanies();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Salvataggio non riuscito.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleFollow(company: Company) {
    try {
      await companyApi.update(company.id, { ...company, followed: !company.followed });
      await loadCompanies();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Aggiornamento non riuscito.');
    }
  }

  async function confirmDelete() {
    if (!deleting || removing) return;
    setRemoving(true);
    try {
      await companyApi.remove(deleting.id);
      toast.success(`${deleting.name} rimossa dal radar`);
      setDeleting(null);
      await loadCompanies();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Eliminazione non riuscita.');
      setDeleting(null);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Scouting aziende</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Company Radar</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">Costruisci la tua lista di aziende target e tieni a portata di mano le loro pagine Lavora con noi.</p>
        </div>
        <Button onClick={openCreateForm}><Plus /> Aggiungi azienda</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardHeader className="pb-2"><CardDescription>Aziende salvate</CardDescription><CardTitle className="text-3xl">{companies.length}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Nel tuo radar</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Seguite</CardDescription><CardTitle className="text-3xl">{followedCount}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Quelle che vuoi tenere d'occhio</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Priorità alta</CardDescription><CardTitle className="text-3xl">{highCount}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Le prime da controllare</CardContent></Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" aria-label="Cerca aziende" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cerca azienda, settore, tecnologia o città..." />
        </div>
        <div role="group" aria-label="Filtra per priorità" className="flex flex-wrap gap-2">
          <Button size="sm" variant={priorityFilter === '' ? 'default' : 'outline'} aria-pressed={priorityFilter === ''} onClick={() => setPriorityFilter('')}>Tutte</Button>
          {PRIORITIES.map(item => (
            <Button key={item} size="sm" variant={priorityFilter === item ? 'default' : 'outline'} aria-pressed={priorityFilter === item} onClick={() => setPriorityFilter(item)}>{item}</Button>
          ))}
          <Button size="sm" variant={onlyFollowed ? 'default' : 'outline'} aria-pressed={onlyFollowed} onClick={() => setOnlyFollowed(value => !value)}><Star /> Solo seguite</Button>
        </div>
        <Button variant="ghost" size="icon" aria-label="Aggiorna elenco" onClick={() => void loadCompanies()}><RefreshCw /></Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {showForm && (
        <Card>
          <form onSubmit={saveCompany}>
            <CardHeader>
              <CardTitle>{editingId ? 'Modifica azienda' : 'Nuova azienda target'}</CardTitle>
              <CardDescription>Il link Careers è il punto da cui controlli le posizioni aperte.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="co-name">Nome azienda *</Label><Input id="co-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Es. Azienda S.p.A." required maxLength={180} /></div>
                <div className="space-y-2"><Label htmlFor="co-website">Sito ufficiale</Label><Input id="co-website" value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} placeholder="https://www.azienda.it" /></div>
                <div className="space-y-2 md:col-span-2"><Label htmlFor="co-careers">URL Lavora con noi / Careers *</Label><Input id="co-careers" value={form.careersUrl} onChange={e => setForm({ ...form, careersUrl: e.target.value })} placeholder="https://www.azienda.it/careers" required /></div>
                <div className="space-y-2"><Label htmlFor="co-location">Città / area</Label><Input id="co-location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Milano" maxLength={180} /></div>
                <div className="space-y-2"><Label htmlFor="co-sector">Settore</Label><Input id="co-sector" value={form.sector} onChange={e => setForm({ ...form, sector: e.target.value })} placeholder="Software / IT" maxLength={180} /></div>
                <div className="space-y-2"><Label htmlFor="co-tech">Tecnologie d'interesse</Label><Input id="co-tech" value={form.technologies} onChange={e => setForm({ ...form, technologies: e.target.value })} placeholder=".NET, C#, React" maxLength={1000} /></div>
                <div className="space-y-2"><Label htmlFor="co-priority">Priorità</Label><select id="co-priority" className={selectClass} value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value as CompanyPriority })}>{PRIORITIES.map(item => <option key={item}>{item}</option>)}</select></div>
                <div className="space-y-2 md:col-span-2"><Label htmlFor="co-notes">Note</Label><Textarea id="co-notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Perché vuoi seguire questa azienda?" maxLength={4000} /></div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Annulla</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Salvataggio...' : editingId ? 'Salva modifiche' : 'Salva azienda'}</Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {loading ? <p role="status" className="text-sm text-muted-foreground">Caricamento aziende...</p> :
        visible.length === 0 ? (
          <Card><CardContent className="p-10 text-center">
            <Building2 className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-3 font-semibold">{filtering ? 'Nessuna azienda trovata' : 'Il tuo radar è ancora vuoto'}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{filtering ? 'Prova a modificare la ricerca o i filtri.' : 'Aggiungi le aziende che ti interessano, anche se oggi non hanno offerte aperte.'}</p>
            {!filtering && <Button className="mt-4" onClick={openCreateForm}><Plus /> Aggiungi la prima azienda</Button>}
          </CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visible.map(company => (
              <Card key={company.id} className="flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{company.name}</CardTitle>
                    <Badge variant="outline" className={priorityClass[company.priority]}>{company.priority} priorità</Badge>
                  </div>
                  <CardDescription>{[company.location, company.sector].filter(Boolean).join(' · ')}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  <div className="flex flex-wrap gap-1">{company.technologies.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 5).map(tag => <Badge key={tag} variant="secondary" className="font-normal">{tag}</Badge>)}</div>
                  {company.notes && <p className="line-clamp-3 text-sm text-muted-foreground">{company.notes}</p>}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <a className="inline-flex items-center gap-1 text-primary hover:underline" href={company.careersUrl} target="_blank" rel="noreferrer noopener">Pagina Careers <ExternalLink className="size-3.5" aria-hidden="true" /></a>
                    {company.website && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={company.website} target="_blank" rel="noreferrer noopener">Sito ufficiale <ExternalLink className="size-3.5" aria-hidden="true" /></a>}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <Button size="sm" variant={company.followed ? 'secondary' : 'outline'} onClick={() => void toggleFollow(company)}><Star />{company.followed ? 'Seguita' : 'Segui'}</Button>
                    <div className="flex gap-1">
                      <Button variant="outline" size="icon" aria-label={`Modifica ${company.name}`} onClick={() => openEditForm(company)}><Pencil /></Button>
                      <Button variant="outline" size="icon" aria-label={`Elimina ${company.name}`} onClick={() => setDeleting(company)}><Trash2 /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      }

      <AlertDialog open={deleting !== null} onOpenChange={open => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare {deleting?.name} dal radar?</AlertDialogTitle>
            <AlertDialogDescription>L’azienda e le tue note verranno eliminate. L’operazione non si può annullare.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction disabled={removing} onClick={event => { event.preventDefault(); void confirmDelete(); }}>{removing ? 'Eliminazione...' : 'Elimina'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
