# Centex Client Database

A standalone staff workspace for personal and commercial insurance. Create a client, add a policy or renewal, and keep its quotes, supporting files, and activity together.

## Local development

Use Node.js 22.13 or later and pnpm.

```powershell
pnpm install
pnpm dev
```

Open [the local workspace](http://127.0.0.1:3000) to go directly to Clients. The `dev` and `start` scripts bind to this computer, and the database and uploaded files persist in the ignored `.centex-client-db-dev/` directory. Anyone with access to the local app can open those records. For shared staff access, the hosted workspace uses AuthKit, D1, and R2. To run an optimized local build, use `pnpm build` followed by `pnpm start`.

On Windows, double-click **Open Centex Database.cmd** after installing the project dependencies. It opens the browser when the database is ready.

```powershell
pnpm typecheck
pnpm test
pnpm build:site
```

## Staff workflow

- Search active or archived clients. Each client has policy and renewal records and a staff-attributed activity log.
- Attach original quotes and supporting files to a policy or renewal. Text extraction supports searchable PDF (up to 50 pages), DOCX, TXT, CSV, and Markdown files up to 10 MB. Image-only scans are saved for download and manual review. DOCX and plain-text references identify text sections.
- Review extracted figures against their source and enter the verified premium, term length, and fees. The workspace annualizes total term cost. Savings require a current baseline and a quote that staff have confirmed as comparable after checking coverage terms.
- Browse the carrier directory by name or line of business. [Centex carrier directory](https://www.centexis.com/#carriers)

## Private verification and rollout

1. Configure the Centex organization in WorkOS, enable invite-only AuthKit, and invite the two approved staff test accounts to that organization. Set the sign-in endpoint to `/api/auth/login` on the site origin and allow the callback `https://centex-coverage-copilot-jeremy.centex-ins-s-3492.chatgpt.site/api/auth/callback`. [WorkOS invite-only signup](https://workos.com/docs/authkit/invite-only-signup)
2. On the existing Site set `SITE_ORIGIN` to `https://centex-coverage-copilot-jeremy.centex-ins-s-3492.chatgpt.site` without a trailing slash. Set `WORKOS_CLIENT_ID`, `WORKOS_ORGANIZATION_ID`, and `WORKOS_API_KEY` using the Site’s server-side environment settings.
3. Deploy while the Site is private. The hosting manifest declares D1 as `DB` and private R2 as `CLIENT_FILES`. The release bundle includes `drizzle/0000_client_workspace.sql` under `.openai/drizzle`. Verify the migration and keep R2 public access disabled. [D1 data security](https://developers.cloudflare.com/d1/reference/data-security/) · [R2 data security](https://developers.cloudflare.com/r2/reference/data-security/)
4. Test with both invited accounts across separate browser sessions using fictional clients. Confirm profile edits, uploads and downloads, quote comparison, and the activity log. Sign out and verify that records and downloads require sign-in. Revoke a test membership and verify the same saved session loses access. Verify that mismatched client, policy, quote, and file IDs are rejected. Archive fictional test profiles before staff launch.
5. After the hosted checks pass, make the sign-in page reachable at the existing URL without a ChatGPT login. Recheck that the sign-in page loads and that client APIs and downloads still require active Centex staff membership.

The D1 migration starts with an empty directory. If staff still have files open in the old browser-only workspace, upload the originals to the corresponding new client and policy.

The existing site can serve the offline response using the separately packaged Worker built by `node scripts/build-site.mjs --offline`.
