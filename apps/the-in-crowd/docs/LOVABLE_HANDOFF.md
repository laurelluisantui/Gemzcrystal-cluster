# Lovable handoff

**Verified (Dec 17, 2026, via the connected Lovable account, read-only):** the account owns the workspaces "Laurel's Lovable" and "Subflora Technologies". The tools available here can create **new** Lovable projects and send build messages. None of them imports an existing GitHub repository or subfolder. Lovable's GitHub integration links a Lovable-created project to a **new** repo it manages.

So this monorepo folder cannot be imported as-is, and nothing in Lovable was created or changed.

## Options (each needs your approval)
1. **Lovable-owned repo plus reviewed sync (recommended).** Create a new Lovable project and connect it to a new GitHub repo. Copy `apps/the-in-crowd/` to that repo's root in one reviewed PR. Afterwards, sync by PR in either direction.
2. **Prompt-driven rebuild.** Create a Lovable project and give it this README, `references/01-approved-dashboard.png` and `docs/*` as knowledge. Cheaper to start, but the code will diverge.
3. **Keep it here.** Host the Vite build elsewhere and use Lovable only for design exploration.

## Lovable-ready facts
- Stack: Vite 5, React 18, TypeScript, Tailwind 3. Lovable's default stack also uses shadcn/ui, which you can add later.
- Root `apps/the-in-crowd` (it becomes the repo root after the copy). Build `npm run build`, output `dist`.
- Env: `VITE_DATA_SOURCE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEFAULT_TIMEZONE`. Server secrets go in Supabase, not Lovable.
- Path alias `@/` → `src/`, same as Lovable's convention.
