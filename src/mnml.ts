import "server-only";
import { revalidatePath } from "next/cache";
import { createCms, drizzleStorage, vercelBlobMedia } from "@n3wtou/mnml-cms/next";
import config from "../mnml.config";
import { getDb } from "@/db";

const storage = drizzleStorage(getDb);

/** Updates a product row (and any pending draft) for a bulk admin action, then revalidates the catalog. */
async function patchProduct(
  slug: string,
  update: (data: Record<string, unknown>) => Record<string, unknown>,
  options?: { forceDraft?: boolean },
) {
  const row = await storage.readRow("products", slug);
  if (!row) throw new Error("Product not found.");
  const status = options?.forceDraft ? "draft" : row.status;
  const next = update((row.data ?? {}) as Record<string, unknown>);
  await storage.upsert("products", slug, next, status);

  const pending = await storage.readRow("pending:products", slug);
  if (pending) {
    if (options?.forceDraft) await storage.remove("pending:products", slug);
    else await storage.upsert("pending:products", slug, update((pending.data ?? {}) as Record<string, unknown>), pending.status);
  }
  revalidatePath("/", "layout");
}

const setRejected = (data: Record<string, unknown>, rejected: boolean) => ({
  ...data,
  internal: {
    ...((data.internal as Record<string, unknown> | undefined) ?? {}),
    rejected,
  },
});

export const cms = createCms(config, {
  database: getDb,
  auth: { password: process.env.ADMIN_PASSWORD, secret: process.env.ADMIN_SESSION_SECRET },
  // Vercel Blob when a token is set; otherwise `next dev` stores uploads in ./.mnml-uploads.
  media: process.env.BLOB_READ_WRITE_TOKEN ? vercelBlobMedia() : undefined,
  brand: {
    name: "zindua",
    logo: { src: "/zindua-logo.svg", dark: "/zindua-logo-white.svg", alt: "zindua", wordmark: true },
  },
  // MCP server at /api/mnml/mcp. Editors create and revoke agent tokens under "Agent access" in /admin.
  mcp: { adminTokens: true },
  listActions: {
    products: [
      {
        name: "reject",
        label: "Reject",
        danger: true,
        confirm: "Mark selected products as rejected? Published ones will be unpublished and kept as rejected drafts so discovery skips them.",
        run: ({ slug }) => patchProduct(slug, (d) => setRejected(d, true), { forceDraft: true }),
      },
      {
        name: "unreject",
        label: "Unreject",
        run: ({ slug }) => patchProduct(slug, (d) => setRejected(d, false)),
      },
      {
        name: "feature",
        label: "Feature",
        run: ({ slug }) => patchProduct(slug, (d) => ({ ...d, featured: true })),
      },
      {
        name: "unfeature",
        label: "Unfeature",
        run: ({ slug }) => patchProduct(slug, (d) => ({ ...d, featured: false })),
      },
    ],
  },
});
