# RAG Assistant — design and implementation plan

## Goal

Add a private **RAG Assistant** area to JobHunter. The first release is a useful, provider-backed retrieval workflow for the owner's career knowledge: interview notes, technical study material, architecture notes and reference documents.

This is not a loan-origination feature and it must not ingest identity documents, payslips, permits, bank statements or other sensitive customer data. JobHunter is a personal career-management application.

## Existing platform

- Frontend: React + TypeScript + Vite.
- Backend: ASP.NET Core 10 Minimal API.
- Database: PostgreSQL via EF Core 10 / Npgsql.
- Existing AI integration: server-side OpenAI-compatible Chat Completions provider (AI:ApiKey, AI:Model, optional AI:Endpoint).
- Admin endpoints require the existing JWT authentication fallback policy.

## MVP architecture

1. Admin uploads a `.txt`, `.md`, `.pdf` or `.docx` knowledge document (maximum 10 MB).
2. API validates file size and extension, extracts text from TXT/Markdown/PDF/DOCX, and stores document metadata and extracted plain text in PostgreSQL.
3. Application splits text into deterministic overlapping chunks and persists them.
4. User asks a question in the RAG Assistant section.
5. Backend retrieves the most relevant chunks using bounded lexical token matching against stored chunks (MVP; not PostgreSQL FTS or vector search).
6. Backend passes only retrieved context plus the question to the configured AI provider.
7. UI displays the answer and source document/chunk references.

The MVP uses PostgreSQL full-text search (`to_tsvector` / `plainto_tsquery`) with a GIN expression index. It avoids requiring an external Azure resource while providing indexed retrieval. The API contract is intentionally provider-neutral so vector/hybrid retrieval can be added later without changing the UI contract.

## Persistence model

- `KnowledgeDocuments`: title, file name, content type, full text, status, timestamps.
- `KnowledgeChunks`: document FK, ordinal, content, token estimate, timestamps.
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

1. Add OCR for scanned/image-only PDFs with Azure AI Document Intelligence.
2. Add embedding generation and Azure AI Search vector + hybrid retrieval adapter.
3. Add ingestion job tracking and asynchronous processing for larger files.
4. Add evaluation dataset, groundedness/relevance checks and usage telemetry.
5. Add per-document visibility and access controls if the app becomes multi-user.

## Local configuration

The MVP reuses the existing backend-only AI settings:

- `AI__ApiKey`
- `AI__Model`
- `AI__Endpoint` (optional HTTPS OpenAI-compatible Chat Completions endpoint)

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

The current advanced increment implements a two-stage **hybrid lexical retrieval** pipeline:

1. PostgreSQL full-text search (`to_tsquery` (OR across normalized query terms) / `ts_rank`) selects up to 40 candidates using the GIN index.
2. The application reranks those candidates deterministically using:
   - unique query-term coverage;
   - capped term frequency;
   - exact phrase / adjacent-token proximity;
   - query-term overlap with the document title.
3. The top five positive-scoring chunks are passed to the LLM, subject to the existing context character budget.

The ranker is provider-independent and unit-tested. It does not require an external search service and does not change the query response contract.

### Important distinction

This increment is **not vector search**: it does not generate embeddings and cannot reliably match conceptual synonyms that do not share vocabulary. Embeddings, semantic retrieval, query expansion and an optional cross-encoder reranker remain separate future increments. OCR and asynchronous ingestion are also not included yet.
