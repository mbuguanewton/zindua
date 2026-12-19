# zindua: what Kenya is building

A minimal, hand-picked catalog of apps and products made by developers in Kenya. Visitors browse a
Dribbble-style grid (or an Arc-alternatives-style list), filter by category, M-Pesa and open source,
upvote anonymously, and submit their own products for review.

- **Next.js 16** (App Router) + **Tailwind v4**, Geist type, light/dark.
- **Content:** [`@n3wtou/mnml-cms`](https://mnml-cms.vercel.app), defined in `mnml.config.ts` (products, makers,
  site copy). The editor is at `/admin`.
- **Database:** one Postgres: the CMS `entries` table, plus `votes` and `submissions` (`src/db/schema.ts`).
  Neon over HTTP in production, any Postgres locally.

## Run it locally

```sh
cp .env.example .env.local   # set DATABASE_URL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET, VOTE_SALT
npm install
npm run db:push              # create the tables
npm run db:seed              # ~24 well-known Kenyan products (safe to re-run)
npm run dev                  # http://localhost:3000, editor at /admin
```

## Where the data comes from

| Step | Command | What it does |
| --- | --- | --- |
| Seed | `npm run db:seed` | Adds a starter list (`scripts/seed.ts`), pulling logo, cover and description from each product's own homepage. Sites that don't respond are saved as drafts. |
| Discover | `npm run discover` | Finds candidates on TechCabal + TechMoran RSS, Hacker News "Show HN", Y Combinator and GitHub (devs located in Kenya, M-Pesa/Kenya repos) and saves them as **draft products** (Found via: discover). Anything already in Products is skipped, rejected drafts included. Set `GITHUB_TOKEN` for a fuller run. |
| Submissions | `/submit` | Public form → a **draft** product in the admin. Rate-limited, honeypot, duplicate-site check. |
| Enrich | `npm run enrich [slug]` | Fills missing logos, covers and descriptions from each product's website (drafts too, skipping rejected ones). Never overwrites edits. |

Publishing is always a person's call: nothing from discover or submit goes live until it's published in the admin.
To review a discovered draft, give it a category (and a website if it has none), then **publish** it to list it, or
tick **Internal → Rejected** to keep it out. Don't delete rejected drafts: they're what stops discover from
suggesting them again.

## Agents (MCP)

The CMS serves an MCP server at `/api/mnml/mcp`. Create a token under **Agent access** in `/admin` (pick its
scopes; `read` + `draft` keeps publishing in human hands), then connect, e.g. Claude Code:

```sh
claude mcp add --transport http mnml http://localhost:3000/api/mnml/mcp --header "Authorization: Bearer <token>"
```

## Votes

Anonymous, one per browser (an httpOnly cookie id), stored as salted hashes together with a hashed IP for
rate limiting (60 votes per hour per network). No accounts.

## Scripts

`npm test` (Vite+), `npm run lint`, `npm run db:push`, `npm run db:seed`, `npm run discover`, `npm run enrich`.
