import { array, loadJson, object, readText, slug, string, trusted, url } from "#yuweb";
import { fileURLToPath } from "node:url";

const local = (path: string) => fileURLToPath(new URL("../" + path, import.meta.url));

// Only hand-authored HTML and SVG in this repository are passed through verbatim.
export async function fragment(path: string) {
  return trusted(await readText(local(path)));
}

const field = string({ minLength: 1 });
export const speakers = () =>
  loadJson(
    local("content/speakers.json"),
    array(object({ photo: slug(), name: field, role: field, note: field }), { minLength: 1 }),
  );
export const guestPost = () =>
  loadJson(
    local("content/expo.json"),
    object({
      title: field,
      category: field,
      url: url(),
    }),
  );

export const stories = [
  {
    slug: "finding-font",
    title: "Finding Font",
    kind: "Typography",
    cover: "font",
    description: "How I chose Recursive for my website, with a live experiment in letter spacing and weight.",
  },
  {
    slug: "tedx-colombo-2025",
    title: "TEDx Colombo 2025",
    kind: "Field notes",
    cover: "colombo",
    description:
      "Seven talks from Colombo, from filmmaking and urban wetlands to technology, racing and meditation.",
  },
] as const;
export type Story = (typeof stories)[number];
export const pathFor = (story: Story) => `/${story.slug}/`;
