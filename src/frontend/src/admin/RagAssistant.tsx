import { useEffect, useRef, useState } from 'react';
import { Bot, FileText, MessageSquare, RefreshCw, Send, Trash2, Upload, BookOpen, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/services/http';

type KnowledgeDocument = {
  id: string;
  title: string;
  fileName: string;
  chunkCount: number;
  status: string;
  createdAt: string;
};

type RagSource = {
  documentId: string;
  documentTitle: string;
  chunkId: string;
  excerpt: string;
};

type RagAnswer = { answer: string; model: string; sources: RagSource[] };
type RagReindexResult = { queuedDocuments: number; remainingChunks: number; completed: boolean; model: string; message: string };
type RagUploadResult = { id: string; embeddingQueued: boolean };
type RagEmbeddingJob = { id: string; documentTitle: string; status: string; attempts: number; maxAttempts: number; nextAttemptAt: string; lastError?: string | null; createdAt: string };

const formatDate = (value: string) => new Date(value).toLocaleDateString('it-IT', {
  day: '2-digit', month: 'short', year: 'numeric'
});

export default function RagAssistant() {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [embeddingJobs, setEmbeddingJobs] = useState<RagEmbeddingJob[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<RagAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<{ configured: boolean; model: string; embeddingConfigured: boolean; embeddingModel?: string | null; retrieval: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function load() {
    setError('');
    try {
      const [items, readiness, jobs] = await Promise.all([
        apiRequest<KnowledgeDocument[]>('/api/v1/admin/rag/documents'),
        apiRequest<{ configured: boolean; model: string; embeddingConfigured: boolean; embeddingModel?: string | null; retrieval: string }>('/api/v1/admin/rag/status'),
        apiRequest<RagEmbeddingJob[]>('/api/v1/admin/rag/embeddings/jobs')
      ]);
      setDocuments(items);
      setStatus(readiness);
      setEmbeddingJobs(jobs);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossibile caricare i documenti.');
    }
  }

  useEffect(() => { void load(); }, []);

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const extension = file.name.split('.').pop()?.toLowerCase();
      if (!['txt', 'md', 'pdf', 'docx'].includes(extension ?? '')) {
        throw new Error('Formato non supportato. Usa TXT, Markdown, PDF o DOCX.');
      }
      if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        throw new Error('Il file deve essere non vuoto e non può superare 10 MB.');
      }
      const form = new FormData();
      form.append('file', file);
      const result = await apiRequest<RagUploadResult>('/api/v1/admin/rag/documents', {
        method: 'POST',
        body: form
      });
      setNotice(result.embeddingQueued
        ? 'Documento salvato. La generazione degli embeddings è stata messa in coda e verrà elaborata in background.'
        : 'Documento salvato. La ricerca lessicale è disponibile; configura il provider embeddings per attivare la ricerca semantica.');
      await load();
      if (fileInput.current) fileInput.current.value = '';
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Caricamento non riuscito.');
    } finally {
      setUploading(false);
    }
  }

  async function remove(documentId: string) {
    if (!window.confirm('Eliminare questo documento e tutti i suoi chunk?')) return;
    setError('');
    try {
      await apiRequest<void>(`/api/v1/admin/rag/documents/${documentId}`, { method: 'DELETE' });
      setDocuments(items => items.filter(item => item.id !== documentId));
      setAnswer(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Eliminazione non riuscita.');
    }
  }

  async function reindexEmbeddings() {
    if (reindexing) return;
    setReindexing(true);
    setError('');
    setNotice('');
    try {
      const result = await apiRequest<RagReindexResult>('/api/v1/admin/rag/embeddings/reindex', {
        method: 'POST',
        body: JSON.stringify({ batchSize: 500 })
      });
      setNotice(result.completed
        ? 'Tutti i chunk hanno già un embedding.'
        : `Indicizzazione pianificata: ${result.queuedDocuments} documenti in coda, ${result.remainingChunks} chunk da elaborare con ${result.model}. Il worker gestirà automaticamente i batch e gli eventuali retry.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Reindicizzazione embeddings non riuscita.');
    } finally {
      setReindexing(false);
    }
  }
  async function ask(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError('');
    setAnswer(null);
    try {
      const result = await apiRequest<RagAnswer>('/api/v1/admin/rag/query', {
        method: 'POST',
        body: JSON.stringify({ question: question.trim() })
      });
      setAnswer(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossibile ottenere una risposta.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="hero-card">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Knowledge workspace</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-white/15"><Bot className="size-6" /></span>
          <div>
            <h1 className="text-3xl font-extrabold">RAG Assistant</h1>
            <p className="mt-1 max-w-2xl text-sm text-white/80">Carica i tuoi appunti tecnici e interroga la tua knowledge base con risposte basate sulle fonti. Gli embeddings vengono generati in background.</p>
          </div>
        </div>
      </section>

      {notice && <div role="status" className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-primary">{notice}</div>}
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</div>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="flex items-center gap-3 pt-6"><FileText className="size-5 text-primary" /><div><p className="text-2xl font-bold">{documents.length}</p><p className="text-xs text-muted-foreground">Documenti indicizzati</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-3 pt-6"><BookOpen className="size-5 text-primary" /><div><p className="text-2xl font-bold">{documents.reduce((sum, item) => sum + item.chunkCount, 0)}</p><p className="text-xs text-muted-foreground">Chunk disponibili</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-3 pt-6"><Bot className="size-5 text-primary" /><div><p className="text-sm font-semibold">{status?.configured ? status.model : 'AI non configurata'}</p><p className="text-xs text-muted-foreground">{status?.retrieval ?? 'Verifica configurazione...'}</p><p className="text-[11px] text-muted-foreground">{status?.embeddingConfigured ? `Embeddings: ${status.embeddingModel}` : 'Embeddings non configurati'}</p></div></CardContent></Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><MessageSquare className="size-5" /> Fai una domanda</CardTitle>
            <CardDescription>Le risposte vengono generate usando i passaggi recuperati dai tuoi documenti. Le fonti sono mostrate sotto la risposta.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={ask} className="space-y-3">
              <Textarea value={question} onChange={event => setQuestion(event.target.value)} placeholder="Es. Spiegami la differenza tra Vector Search e Hybrid Search..." rows={4} maxLength={2000} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">{question.length}/2000 caratteri</p>
                <Button type="submit" disabled={busy || !question.trim() || documents.length === 0}>{busy ? <RefreshCw className="size-4 animate-spin" /> : <Send className="size-4" />}{busy ? 'Sto cercando...' : 'Chiedi al RAG'}</Button>
              </div>
            </form>
            {!documents.length && <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Carica prima almeno un documento di conoscenza per iniziare.</p>}
            {answer && <section className="space-y-3 rounded-xl border p-4" aria-live="polite">
              <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Risposta</h3><Badge variant="secondary">{answer.model}</Badge></div>
              <p className="whitespace-pre-wrap text-sm leading-7">{answer.answer}</p>
              <div className="border-t pt-3">
                <h4 className="mb-2 text-sm font-semibold">Fonti recuperate</h4>
                {answer.sources.length ? <ul className="space-y-2">{answer.sources.map(source => <li key={source.chunkId} className="rounded-lg bg-muted/60 p-3"><p className="text-sm font-medium">{source.documentTitle}</p><p className="mt-1 text-xs text-muted-foreground">{source.excerpt}</p><p className="mt-1 text-[11px] text-muted-foreground">Chunk {source.chunkId}</p></li>)}</ul> : <p className="text-xs text-muted-foreground">Nessuna fonte disponibile.</p>}
              </div>
            </section>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Knowledge base</CardTitle><CardDescription>File TXT, Markdown, PDF e DOCX, massimo 10 MB. I PDF scansionati richiedono OCR e non sono ancora supportati.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <input ref={fileInput} type="file" accept=".txt,.md,.pdf,.docx,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" aria-label="Seleziona un file TXT o Markdown" onChange={event => void upload(event.target.files?.[0])} />
            <Button className="w-full" variant="outline" disabled={uploading} onClick={() => fileInput.current?.click()}><Upload className="size-4" />{uploading ? 'Elaborazione...' : 'Carica documento'}</Button>
            <Button className="w-full" variant="ghost" size="sm" onClick={() => void load()}><RefreshCw className="size-4" />Aggiorna elenco</Button>
            {status?.embeddingConfigured && documents.length > 0 && <Button className="w-full" variant="outline" size="sm" disabled={reindexing} onClick={() => void reindexEmbeddings()}><RefreshCw className={reindexing ? 'size-4 animate-spin' : 'size-4'} />{reindexing ? 'Indicizzazione embeddings...' : 'Indicizza embeddings mancanti'}</Button>}
            <div className="divide-y">
              {documents.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">Nessun documento ancora.</p> : documents.map(document => (
                <div key={document.id} className="flex items-start gap-3 py-3">
                  <FileText className="mt-1 size-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{document.title}</p><p className="text-xs text-muted-foreground">{document.chunkCount} chunk · {formatDate(document.createdAt)}</p><Badge variant="outline" className="mt-1">{document.status}</Badge></div>
                  <Button size="icon" variant="ghost" aria-label={`Elimina ${document.title}`} onClick={() => void remove(document.id)}><Trash2 className="size-4" /></Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><RefreshCw className="size-5" /> Coda di indicizzazione</CardTitle>
          <CardDescription>Ultimi 20 processi embeddings. I lavori in errore vengono ritentati automaticamente; quelli esauriti possono essere pianificati di nuovo con la reindicizzazione.</CardDescription>
        </CardHeader>
        <CardContent>
          {embeddingJobs.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Nessun processo embeddings registrato.</p>
          ) : (
            <div className="divide-y">
              {embeddingJobs.map(job => (
                <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{job.documentTitle}</p>
                    <p className="text-xs text-muted-foreground">Tentativi: {job.attempts}/{job.maxAttempts} · Prossimo tentativo: {formatDate(job.nextAttemptAt)}</p>
                    {job.lastError && <p className="mt-1 text-xs text-destructive">{job.lastError}</p>}
                  </div>
                  <Badge variant={job.status === 'Completed' ? 'default' : job.status === 'Failed' ? 'destructive' : 'secondary'}>{job.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
