# Centex Coverage Copilot

A Next.js App Router and TypeScript workspace for personal and commercial insurance: document review, insurance-only guidance, preliminary Centex carrier matching, and comparison of user-entered quotes.

The interface uses the supplied Centex logo, navy/blue brand colors, responsive navigation, and a conversation-first starting view. The original logo is preserved in `public/centex-logo.png`.

## Run locally

Requires Node.js 22+ and pnpm. The lockfile pins installed versions.

```powershell
pnpm install
Copy-Item .env.example .env.local
pnpm dev
```

Open http://127.0.0.1:3000. Guided mode works without credentials. To enable conversational AI, set `OPENAI_API_KEY` in `.env.local` and restart the server. Optionally set `OPENAI_MODEL` (default: `gpt-4.1-mini`). Never expose these as `NEXT_PUBLIC_` variables. Use a vision/OCR pipeline separately for scans; this version reads searchable documents only.

```powershell
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

## What works

- Searchable PDFs (up to 50 pages), DOCX, TXT, CSV, and Markdown, up to 10 MB each and 10 files per case. Parsing happens in the browser. DOCX uses text section references, not physical page numbers. Scanned PDFs without text are rejected with an OCR message.
- Labeled-field extraction with filename, text evidence, and page reference. Supports declarations, binders, invoices, and insured requests. Missing fields stay missing; invoices are not automatically treated as term premiums.
- An insurance-only advisory service without an API key, with agent-style recommendations, source-linked policy findings, deductible exposure calculations, coverage concerns, and suggested next steps. With a key, a server-side OpenAI Responses integration provides broader insurance Q&A and document interpretation using the same recommendation-first review requirements. It identifies itself as an AI assistant, not a licensed human agent.
- An 18-market Centex directory verified at https://www.centexis.com/#carriers on December 8, 2026. Conservative product-category mappings are preliminary; they do not verify live appetite, state eligibility, agency appointment, or pricing. BTIS is an intermediary. Residual markets have special eligibility conditions.
- Comparison of actual user-entered premiums, term lengths, and fees, annualized as `(premium + term fees) * 12 / term months`. Savings appear only for quotes the user explicitly confirms as equivalent. Term differences and coverage changes still need agent review.
- Quote reviews conditionally recommend the lowest entered comparable option, identify ties, explain when retaining the current policy as the price benchmark makes more sense, and flag explicit higher-deductible/reduced-limit/settlement-basis tradeoffs. Uploaded quotes are reviewed alongside declarations; missing terms or fees prevent a definitive savings conclusion. Multiple insureds or coverage lines must be separated before a combined switching recommendation.
- Fictional sample documents and downloadable review worksheet. There are no invented carrier quote prices.

## Data and deployment

Documents, case details, quote entries, and conversation remain in tab memory; a refresh clears them. No database, file upload storage, localStorage, or logging of document contents is implemented. The exported worksheet contains the case details; handle it accordingly.

In AI mode, question history and entered profile details are sent to the server and to OpenAI. Document text is included only after the user enables the sharing checkbox. The total document context is limited to 80,000 characters per request. Removing a document clears the chat; turning off sharing does not erase prior provider processing. Start a new chat to remove earlier conversational context. Requests use `store: false`; this is not a claim of zero provider retention.

AI credentials and model configuration are stored as server environment values. API credits and project access must be available independently of the key. Exhausted credit errors are shown distinctly from temporary rate limits, with an explicit option to continue using local guided assistance. Adding credits to the configured project does not require rebuilding the application; refresh or retry the AI request afterward. Secret values are never committed or embedded in the browser build.

For any non-loopback server deployment with an AI key, set `APP_ACCESS_PASSWORD` or deploy behind the confirmed owner-private Sites identity boundary. The password is entered in the assistant panel and retained only in memory. The API has input limits, same-origin checks, request timeouts, and an instance-local 20-request/minute rate limit. A shared public production service should replace the password with authenticated user access and use a durable rate limit. Do not expose the API key or trust client-supplied identity headers on an unprotected origin.

`pnpm build` builds a standard server-backed Next.js application for a Node/Next-compatible host. `pnpm build:site` separately builds the same Next.js frontend as a static export, excludes Next route modules via the export configuration, and bundles the shared API handler and frontend assets into a Worker ES module for private Sites hosting. The Worker reads the same secret names from its runtime environment. The app has no live carrier rating integrations, OCR service, or automated policy changes. These need credentials and additional integrations.

## Source notes

Partner membership: https://www.centexis.com/#carriers

Product categories are general screening heuristics, linked to each partner's public product site in `lib/insurance.ts`. Category matches are shown in alphabetical directory order, with no suitability score or implied price ranking. Not every product a carrier offers is mapped. A licensed agent must review policy forms, exclusions, endorsements, underwriting, and final quotes.

General review background: [Texas Department of Insurance home insurance shopping guide](https://www.tdi.texas.gov/Consumer/home-insurance-shopping-guide.html) and [commercial general liability guide](https://www.tdi.texas.gov/pubs/pc/pcgenliab.html). These inform general review questions, not a determination of a particular insured's coverage. Guided mode uses explicit extracted labels and conservative rules; AI mode can interpret broader wording, subject to the same evidence and verification requirements.

For production use with real insured information, configure organizational authentication, the intended retention policy, provider terms, and any needed carrier/rater access. The current application is a working review and comparison tool, not an agency management system or a binding authority.
