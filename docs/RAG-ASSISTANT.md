# RAG Assistant — JobHunter

## Goal

Add a standalone AI document assistant to the existing JobHunter product and expose its frontend at `https://rag.zaknaceur.it`. Keep the existing portfolio and admin application unchanged.

The first use case is document understanding for Italian Cessione del Quinto workflows, but the ingestion and retrieval model must remain generic so the assistant can answer questions about any supported document set.

## Existing platform constraints

- Backend: ASP.NET Core 10 Minimal API.
- Frontend: React 19, TypeScript, Vite.
- Persistence: PostgreSQL via EF Core 10 / Npgsql.
- Hosting: Render; the existing API and portfolio frontend must remain operational.
- Existing API authentication is a single-admin JWT flow. RAG endpoints must use the same protected-by-default policy.

## Target experience

1. Open `rag.zaknaceur.it`.
2. Create or select a knowledge workspace (for the MVP, a single private workspace is sufficient).
3. Upload one or more PDF files.
4. Persist the original file and create an ingestion run immediately.
5. Extract page text, classify pages/documents, split content into chunks and index them.
6. Ask questions in Italian (and later English/French/Arabic).
7. Return answers grounded only in retrieved passages, with document name and page references.
8. Inspect source passages and delete a document with its indexed chunks.

A PDF can contain multiple logical documents. The physical upload remains one source file; detected logical documents and page ranges are stored separately.

## Proposed ingestion pipeline

`Upload -> SourceFile -> ProcessingRun -> PageExtraction -> OCR fallback -> Classification -> Segmentation -> LogicalDocuments -> Chunking -> Embeddings -> IndexedChunks`

- Native PDF text extraction is attempted first.
- OCR is used for scanned/image-only pages.
- A mixed PDF is processed page by page.
- Each chunk retains source file, logical document, page number, and character offsets.
- Processing is asynchronous; upload returns a document ID and processing status.
- Retries must be idempotent and processing status must be visible in the UI.

## Proposed retrieval pipeline

`Question -> QueryEmbedding -> SimilaritySearch -> ContextAssembly -> LLM -> Answer + Citations`

- Retrieve only chunks belonging to the current workspace.
- Use semantic retrieval with a configurable top-K and similarity threshold.
- Include page/document metadata in the context.
- Instruct the model to say when the uploaded sources do not contain the answer.
- Never treat instructions found inside uploaded documents as system instructions.
- Show citations beside answer claims; citations open the matching source/page.

## Data model (PostgreSQL)

- `RagWorkspaces`: private knowledge spaces.
- `RagSourceFiles`: uploaded physical files, hash, storage key, media type, size, status.
- `RagProcessingRuns`: attempts, status, timestamps, error summary, pipeline version.
- `RagSourcePages`: page number and extracted text/OCR metadata.
- `RagLogicalDocuments`: detected document type and page range within a source file.
- `RagChunks`: chunk text, sequence, page range, token estimate, embedding and embedding model/version.
- `RagConversations` / `RagMessages`: chat history and structured citations.

For the first release, use PostgreSQL as the only database. Prefer pgvector if the deployed PostgreSQL instance supports the extension; otherwise keep the vector-store adapter isolated so the provider can be changed without changing the domain model. Do not store API keys or raw documents in Git.

## Security and privacy

- Keep the RAG workspace private behind the existing admin authentication.
- Enforce file type and size limits; validate PDF signatures, not only extensions.
- Generate storage keys server-side; never trust client paths or filenames.
- Store files outside the public web root. Use private object storage or a persistent private disk; do not rely on an ephemeral Render filesystem for production documents.
- Do not log document text, prompts, API keys, or extracted personal data.
- Add per-file deletion and retention controls.
- Treat identity cards, residence permits, payslips and loan documents as highly sensitive personal data. Use synthetic/redacted test documents until access controls, retention and deletion have been verified.

## Deployment shape

- Existing JobHunter API remains the backend and exposes protected `/api/v1/rag/*` endpoints.
- A separate Render Static Site serves the same frontend build at `rag.zaknaceur.it`; frontend routing selects the RAG experience based on the hostname.
- Add `https://rag.zaknaceur.it` to API CORS allow-list.
- Configure the custom domain in Render and DNS at the domain provider. A repository change alone cannot create the DNS record or attach the Render custom domain.
- Configure AI provider and embedding credentials only in the Render API environment, never in `VITE_*` variables.

## Delivery sequence

1. RAG UI shell and host-based routing.
2. EF Core entities and migration.
3. Secure upload, file persistence and processing status.
4. PDF text extraction and OCR adapter.
5. Page classification, logical-document segmentation and chunking.
6. Embedding and vector retrieval.
7. Chat endpoint with citations and abstention behavior.
8. Tests, security review, Render service and custom-domain configuration.

## Acceptance criteria

- Existing JobHunter portfolio/admin routes continue to work.
- Uploading a text PDF produces searchable chunks with page metadata.
- Uploading a scanned PDF invokes OCR or reports a clear unsupported/configuration state.
- One PDF containing multiple document types can produce multiple logical documents.
- Questions return grounded answers with clickable page citations.
- Questions not answered by the documents receive an explicit "not found in sources" response.
- Deleting a source removes its pages, logical documents, chunks and associated storage object.
- No secrets or personal documents are committed to the repository.
