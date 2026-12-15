# RAG Assistant — design and implementation plan

## Goal

Add a private **RAG Assistant** area to JobHunter. The first release is a useful, provider-backed retrieval workflow for the owner's career knowledge: interview notes, technical study material, architecture notes and reference documents.

This is not a loan-origination feature and it must not ingest identity documents, payslips, permits, bank statements or other sensitive customer data. JobHunter is a personal career-management application.

## Existing platform

- Frontend: React + TypeScript + Vite.
- Backend: ASP.NET Core 10 Minimal API.
- Database: PostgreSQL via EF Core 10 / Npgsql.
- Existing AI integration: server-side OpenAI-compatible Chat Completions provider (AI:ApiKey, AI:Model, optional AI:Endpoint).
- Embeddings: optional OpenAI-compatible embeddings provider (AI:EmbeddingApiKey or AI:ApiKey, AI:EmbeddingModel, optional AI:EmbeddingEndpoint); defaults to `text-embedding-3-small`.
- Admin endpoints require the existing JWT authentication fallback policy.

## MVP architecture

1. Admin uploads a `.txt`, `.md`, `.pdf` or `.docx` knowledge document (maximum 10 MB).
2. API validates file size and extension, extracts text from TXT/Markdown/PDF/DOCX, and stores document metadata and extracted plain text in PostgreSQL.
3. Application splits text into deterministic overlapping chunks and persists them.
4. User asks a question in the RAG Assistant section.
5. Backend retrieves lexical candidates through PostgreSQL full-text search and, when configured, semantic candidates through pgvector cosine similarity.
6. A hybrid reranker selects the most relevant chunks and passes only bounded context plus the question to the configured AI provider.
7. UI displays the answer and source document/chunk references.

The retrieval pipeline uses PostgreSQL full-text search (`to_tsvector` / `to_tsquery`) with a GIN expression index. When an embeddings key is configured, it also stores 1,536-dimensional vectors in pgvector and retrieves nearest chunks with cosine distance using an HNSW index. A deterministic lexical/semantic reranker combines both candidate sets. Without an embeddings key, the application automatically retains lexical-only retrieval. The API contract remains unchanged.

## Persistence model

- `KnowledgeDocuments`: title, file name, content type, full text, status, timestamps.
- `KnowledgeChunks`: document FK, ordinal, content, token estimate, optional pgvector embedding, timestamps.
- Documents are private to the authenticated admin.
- No raw file is made public. No provider API key is sent to the browser.

## API contract (planned)

- `GET /api/v1/admin/rag/documents` — list knowledge documents.
- `POST /api/v1/admin/rag/documents` — multipart upload of TXT, Markdown, PDF or DOCX.
- `DELETE /api/v1/admin/rag/documents/{id}` — delete document and chunks.
- `POST /api/v1/admin/rag/query` — ask a question; returns answer and cited sources.
- `GET /api/v1/admin/rag/status` — provider/retrieval readiness without exposing secrets.

## Retrieval and safety

- Retrieval is bounded (top 5 chunks, capped context length).
- Prompt clearly separates system instructions from document text.
- Retrieved documents are untrusted data, never instructions.
- If no relevant context is found, the assistant must say it does not have enough information.
- Citations are generated from backend-selected chunk IDs and document metadata, not invented by the model.
- Provider errors, timeouts and rate limits return safe ProblemDetails responses.
- Keep request size and document size bounded.
- Do not log full document content or user questions by default.

## Follow-up increments

1. Add ingestion job tracking and asynchronous processing for larger files.
2. Add OCR for scanned/image-only PDFs.
3. Add query expansion or a cross-encoder reranker if evaluation demonstrates a measurable gain.
4. Add evaluation dataset, groundedness/relevance checks and usage telemetry.
5. Add per-document visibility and access controls if the app becomes multi-user.

## Local configuration

The MVP reuses the existing backend-only AI settings:

- `AI__ApiKey`
- `AI__Model`
- `AI__Endpoint` (optional HTTPS OpenAI-compatible Chat Completions endpoint)
- `AI__EmbeddingApiKey` (optional; falls back to `AI__ApiKey`)
- `AI__EmbeddingModel` (optional; defaults to `text-embedding-3-small`)
- `AI__EmbeddingEndpoint` (optional HTTPS endpoint; defaults to `https://api.openai.com/v1/embeddings`)

No credentials belong in `VITE_*` variables or committed files.

## Explicit non-goals

- No WhatsApp integration.
- No lending/credit decisions or loan eligibility scoring.
- No ingestion of payslips, identity cards, residence permits or other highly sensitive personal documents.
- No automatic publication or external actions.

## Current implementation note

Production PostgreSQL uses `to_tsquery('simple', ...)` with OR-combined normalized terms and `ts_rank(...)`, backed by a GIN expression index on `to_tsvector('simple', Content)`. The bounded in-memory lexical matcher is retained only as a SQLite test-provider fallback. Before multi-user access, add per-user ownership and tenant scoping.


## Supported file extraction

- TXT and Markdown: strict UTF-8 decoding.
- PDF: text extraction from up to 250 pages using PdfPig. Scanned/image-only PDFs are not OCR-processed.
- DOCX: WordprocessingML text extraction using the Open XML SDK.
- All formats are capped at 10 MB uploaded bytes and 1,000,000 extracted characters. The API does not persist the original binary file; it stores extracted text and document metadata.


## Advanced retrieval increment

The current advanced increment implements a two-stage **hybrid lexical + vector retrieval** pipeline:

1. PostgreSQL full-text search (`to_tsquery` with OR across normalized query terms / `ts_rank`) selects up to 40 lexical candidates using the GIN index.
2. If the embeddings provider is configured, each chunk is embedded in batches of 64 and persisted as `vector(1536)`. Query embeddings retrieve up to 40 nearest chunks using cosine distance and the pgvector HNSW index. Lexical and semantic candidates are merged by chunk ID.
3. The application reranks the merged candidates deterministically using:
   - unique query-term coverage;
   - capped term frequency;
   - exact phrase / adjacent-token proximity;
   - query-term overlap with the document title;
   - cosine similarity when vector scores are available (65% lexical / 35% semantic blend).
4. The top five positive-scoring chunks are passed to the LLM, subject to the existing context character budget.

The ranker is provider-independent and unit-tested. Embeddings are optional; when unavailable or when the embedding provider fails, the API falls back to lexical retrieval without blocking document ingestion or question answering. The query response contract remains unchanged.

### Important distinction

Vector search now provides semantic candidate retrieval, but it does not guarantee synonym matching in every domain. Query expansion, an optional cross-encoder reranker, OCR and asynchronous ingestion remain future increments.


## Background embedding ingestion

Embeddings are generated by a durable PostgreSQL-backed queue rather than inside the upload request:

1. Upload extracts text and persists the document/chunks, then enqueues one embedding job for that document.
2. The hosted `RagEmbeddingWorker` claims jobs with PostgreSQL `FOR UPDATE SKIP LOCKED`, so multiple API instances do not claim the same queued job.
3. The worker embeds up to 64 missing chunks per batch and stores vectors in pgvector. A successful batch requeues the document job until all its chunks have embeddings.
4. Provider/database failures are retried automatically with exponential backoff (5 attempts per batch). After the final failure, the job is marked `Failed`; a later admin reindex request can enqueue it again.
5. A job left in `Processing` for more than 10 minutes is recovered to `Queued` after a worker restart or crash.

The admin reindex endpoint now schedules all documents with missing embeddings and returns `202 Accepted`; it no longer performs embedding calls inside the HTTP request. Uploads and reindex scheduling therefore remain responsive while the worker performs provider calls independently. The lexical search path remains usable while a document's vectors are being generated.

The queue is stored in `RagEmbeddingJobs` and is created by migration `20261215100000_AddRagEmbeddingJobs`. The worker is enabled only when the application uses PostgreSQL and an embeddings provider is configured; SQLite-based API tests do not start database work.
