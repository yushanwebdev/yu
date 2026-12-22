import {
  array,
  listFiles,
  loadJson,
  literal,
  number,
  object,
  readText,
  slug,
  string,
  trusted,
  url,
} from "#yuweb";
import { fileURLToPath } from "node:url";

const local = (path: string) => fileURLToPath(new URL("../../" + path, import.meta.url));

// Only hand-authored HTML and SVG in this repository are passed through verbatim.
export async function fragment(path: string) {
  return trusted(await readText(local(path)));
}

const field = string({ minLength: 1 });
export const speakers = () =>
  loadJson(
    local("src/content/articles/tedx-colombo-2025/speakers.json"),
    array(object({ photo: slug(), name: field, role: field, note: field }), { minLength: 1 }),
  );
export const guestPost = () =>
  loadJson(
    local("src/content/articles/expo/metadata.json"),
    object({
      title: field,
      category: field,
      url: url(),
    }),
  );

const metadata = object({
  order: number({ integer: true, min: 1 }),
  title: field,
  kind: field,
  cover: literal("font", "colombo"),
  description: field,
});

const directory = "src/content/articles";
const entries = await listFiles(local(directory), { recursive: true, extension: ".html" });
export const stories = (
  await Promise.all(
    entries
      .filter((path) => /^[^/]+\/index\.html$/.test(path))
      .map(async (path) => {
        const id = slug()(path.split("/")[0]);
        const data = await loadJson(local(directory + "/" + id + "/metadata.json"), metadata);
        return { slug: id, ...data };
      }),
  )
).sort((a, b) => a.order - b.order);
export type Story = (typeof stories)[number];
export const pathFor = (story: Story) => `/${story.slug}/`;
export const articleFragment = (story: Story, file = "index.html") =>
  fragment(directory + "/" + story.slug + "/" + file);
export function nextStory(story: Story) {
  return stories[(stories.indexOf(story) + 1) % stories.length];
}
