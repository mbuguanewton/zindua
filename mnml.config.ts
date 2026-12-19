// Content model for the catalog. Plain data: safe to import from the site, the admin and scripts.
import { collection, config, fields, singleton } from "@n3wtou/mnml-cms";

export const CATEGORIES = [
  "Fintech",
  "Agritech",
  "Mobility",
  "Health",
  "Commerce",
  "Edtech",
  "Proptech",
  "Media",
  "Dev tools",
  "AI",
  "Productivity",
  "Marketing",
] as const;

export const PLATFORMS = ["Web", "iOS", "Android", "WhatsApp", "USSD", "API", "Desktop", "CLI"] as const;

export const PRICING = ["Free", "Freemium", "Paid", "Open source"] as const;

export default config({
  settings: singleton({
    label: "Site",
    preview: "/",
    fields: {
      headline: fields.text("Headline", { default: "What Kenya is building." }),
      intro: fields.textarea("Intro", {
        default:
          "A hand-picked catalog of apps and products made by developers in Kenya. Find something new, upvote what you love, and submit what you are shipping.",
      }),
      disclaimer: fields.textarea("Disclaimer", {
        default:
          "Zindua is an independent project built just for fun to showcase what's being built in Kenya. We are not affiliated with or associated with any of the companies or products listed.",
        help: "Shown in the site footer.",
      }),
    },
  }),

  products: collection({
    label: "Products",
    titleField: "name",
    basePath: "/p",
    preview: true,
    columns: ["name", "category", "city", "mpesa", "featured"],
    filters: ["category", "pricing", "mpesa", "featured", "launched"],
    fields: {
      name: fields.text("Name", { required: true }),
      tagline: fields.text("Tagline", { required: true, help: "One line, under 80 characters." }),
      website: fields.url("Website", { required: true }),
      logo: fields.image("Logo", { help: "Square. Falls back to the site icon." }),
      cover: fields.image("Cover", { help: "The shot shown on the card, 4:3 works best." }),
      screenshots: fields.array("Screenshots", { image: fields.image("Image", { required: true }) }, { max: 8 }),
      description: fields.textarea("Description"),
      category: fields.select("Category", CATEGORIES, { required: true }),
      platforms: fields.tags("Platforms", { help: PLATFORMS.join(", ") }),
      pricing: fields.select("Pricing", PRICING),
      city: fields.text("City", { default: "Nairobi" }),
      launched: fields.date("Launched"),
      mpesa: fields.boolean("Takes M-Pesa"),
      repo: fields.url("Source code"),
      playStore: fields.url("Google Play"),
      appStore: fields.url("App Store"),
      makers: fields.references("Makers", "makers"),
      featured: fields.boolean("Featured", { help: "Shows in the homepage Featured spotlight and sorts first in Top." }),
      // Editorial bookkeeping, never shown on the site. Found via "discover" = a draft from scripts/discover.ts:
      // publish it to list it, or tick Rejected.
      internal: fields.group("Internal", {
        source: fields.select("Found via", ["editor", "submission", "seed", "discover"], { default: "editor" }),
        sourceUrl: fields.url("Source link"),
        submitter: fields.text("Submitted by", { help: "Name / email from the submit form. Private." }),
        screenshotsLink: fields.url("Screenshots link", {
          help: "Drive / Mega / Dropbox link from the submitter. Download, add to Screenshots, then clear this.",
        }),
        notes: fields.textarea("Notes"),
        rejected: fields.boolean("Rejected", {
          help: "Not a fit. Keep it as a draft so discover doesn't suggest it again.",
        }),
      }),
    },
  }),

  makers: collection({
    label: "Makers",
    titleField: "name",
    basePath: "/makers",
    columns: ["name", "role", "city"],
    fields: {
      name: fields.text("Name", { required: true }),
      role: fields.text("Role"),
      photo: fields.image("Photo"),
      city: fields.text("City", { default: "Nairobi" }),
      bio: fields.textarea("Bio"),
      website: fields.url("Website"),
      github: fields.url("GitHub"),
      x: fields.url("X / Twitter"),
      linkedin: fields.url("LinkedIn"),
    },
  }),
});
