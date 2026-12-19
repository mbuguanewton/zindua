import { index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

// The CMS content table, re-exported through the package's public entry so drizzle-kit pushes it too.
export { entries } from "@n3wtou/mnml-cms/schema";

// One row per (product, voter). `voter` and `ip` are salted hashes, never raw values.
export const votes = pgTable(
  "votes",
  {
    product: text("product").notNull(),
    voter: text("voter").notNull(),
    ip: text("ip").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.product, t.voter] }), index("votes_ip_created").on(t.ip, t.createdAt)],
);

// Rate-limit log for the public submit form.
export const submissions = pgTable(
  "submissions",
  {
    ip: text("ip").notNull(),
    slug: text("slug").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("submissions_ip_created").on(t.ip, t.createdAt)],
);
