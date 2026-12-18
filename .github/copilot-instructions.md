# Project Notes

- This is a Next.js App Router project deployed to Vercel.
- Keep all visitor-facing copy in Spanish and preserve the fictional Tluexia setting.
- News and comments are stored in Supabase; demo news is only a local preview when Supabase env vars are absent.
- Preserve the RLS rules: only app_metadata role `admin` can mutate news; authenticated users can insert their own comments.
- Never expose a Supabase service-role key to client code or `NEXT_PUBLIC_*` variables.
- Keep the newspaper/forum layout responsive and accessible.
- Run `npm run lint` and `npm run build` after changes.