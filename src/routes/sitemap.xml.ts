import { file, sitemap } from "#yuweb";
export default file({
  render: ({ site, routes }) =>
    site.origin
      ? sitemap({
          origin: site.origin,
          routes: routes.filter((route) => route.endsWith("/") && route !== "/design/"),
        })
      : null,
});
