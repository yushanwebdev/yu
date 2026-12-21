import { dynamicPage } from "#yuweb";
import { stories } from "../content/collection.ts";
import type { Story } from "../content/collection.ts";
import { article } from "../layouts/article.ts";

export default dynamicPage<Story>({
  modules: ["theme", "reader", "margins"],
  entries: () => stories.map((story) => ({ params: { slug: story.slug }, data: story })),
  render: article,
});
