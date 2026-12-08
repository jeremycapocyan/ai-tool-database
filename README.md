# Centex Coverage Copilot

A branded staff workspace for personal and commercial insurance. Create a client, add a policy or renewal, and keep its quotes, supporting files, conversations, and activity together.

## Local development

Use Node.js 22.13 or later and pnpm. Run the demo with fictional clients only.

```powershell
pnpm install
$env:CENTEX_DEMO = '1'
pnpm dev
```

Open [the local workspace](http://127.0.0.1:3000) and choose either demo staff account. Both accounts share an ignored SQLite database and local file directory. The demo uses guided answers. The hosted workspace uses AuthKit, D1, and R2.

```powershell
pnpm typecheck
pnpm test
pnpm build:site
```

## Staff workflow

- Search active or archived clients. Each client has policy and renewal records, saved conversations, and a staff-attributed activity log.
- Attach original quotes and supporting files to a policy or renewal. Text extraction supports searchable PDF (up to 50 pages), DOCX, TXT, CSV, and Markdown files up to 10 MB. Image-only scans are saved for download and manual review. DOCX and plain-text references identify text sections.
- Review extracted figures against their source and enter the verified premium, term length, and fees. The workspace annualizes total term cost. Savings require a current baseline and a quote that staff have confirmed as comparable after checking coverage terms.
- Select a client for general insurance questions and a policy or renewal for document and quote review. The assistant can explain coverage, recommend follow-up questions, and suggest Centex markets based on mapped coverage categories. Final pricing and appetite depend on carrier terms. [Centex carrier directory](https://www.centexis.com/#carriers)
- Document text is shared with OpenAI only when staff opt in within the conversation. The checkbox resets when a conversation is opened. When conversational AI is unavailable, the assistant saves a guided answer. Live answers require a valid hosted API key and available API credits.

## Private verification and rollout

1. Configure the Centex organization in WorkOS, enable invite-only AuthKit, and invite the two approved staff test accounts to that organization. Set the sign-in endpoint to `/api/auth/login` on the site origin and allow the callback `https://centex-coverage-copilot-jeremy.centex-ins-s-3492.chatgpt.site/api/auth/callback`. [WorkOS invite-only signup](https://workos.com/docs/authkit/invite-only-signup)
2. On the existing Site set `SITE_ORIGIN` to `https://centex-coverage-copilot-jeremy.centex-ins-s-3492.chatgpt.site` without a trailing slash. Set `WORKOS_CLIENT_ID`, `WORKOS_ORGANIZATION_ID`, and `WORKOS_API_KEY` using the Site’s server-side environment settings. Keep `OPENAI_API_KEY` and the optional `OPENAI_MODEL` server-side as well.
3. Deploy while the Site is private. The hosting manifest declares D1 as `DB` and private R2 as `CLIENT_FILES`. The release bundle includes `drizzle/0000_client_workspace.sql` under `.openai/drizzle`. Verify the migration and keep R2 public access disabled. [D1 data security](https://developers.cloudflare.com/d1/reference/data-security/) · [R2 data security](https://developers.cloudflare.com/r2/reference/data-security/)
4. Test with both invited accounts across separate browser sessions using fictional clients. Confirm profile edits, uploads and downloads, quote comparison, saved chats, document-sharing opt-in, and the activity log. Sign out and verify that records and downloads require sign-in. Revoke a test membership and verify the same saved session loses access. Verify that mismatched client, policy, quote, file, and conversation IDs are rejected. Archive fictional test profiles before staff launch.
5. After the hosted checks pass, make the sign-in page reachable at the existing URL without a ChatGPT login. Recheck that the sign-in page loads and that client APIs and downloads still require active Centex staff membership.

The D1 migration starts with an empty directory. If staff still have files open in the old browser-only workspace, upload the originals to the corresponding new client and policy.
