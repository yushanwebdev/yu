// The portable source is also the input to the YU kit's print and native exporters.
import kit from "../src/shared/design-system/tokens.json" with { type: "json" };

export function foundations(brand = kit) {
  const graphite: Record<string, string> = brand.palette.graphite;
  const light = brand.themes["graphite-metal"];
  const dark = brand.themes["graphite-dark"];
  const colour = (name: string) => {
    if (!Object.hasOwn(graphite, name)) {
      throw new Error("Unknown Graphite colour " + name);
    }
    return graphite[name];
  };
  const properties: Array<string> = [];
  function add(name: string, value: number | string) {
    properties.push(`--yu-${name}:${value};`);
  }
  for (const role of ["ink", "canvas", "accent", "onAccent", "focus"] as const) {
    const day = colour(light[role]);
    const night = colour(dark[role]);
    add(role, day === night ? day : `light-dark(${day},${night})`);
  }
  brand.space.forEach((px, i) => add("space-" + (i + 1), px + "px"));
  for (const role of ["display", "title", "action", "body", "label"] as const) {
    const type = brand.type[role];
    add(role + "-family", type.family);
    add(role + "-weight", type.weight);
  }
  add("body-size", brand.type.body.size + "px");
  add("body-leading", brand.type.body.leading);
  add("label-size", brand.type.label.size + "px");
  add("label-tracking", brand.type.label.tracking + "em");
  add("tap", brand.motion.tap + "ms");
  add("turn", brand.motion.turn + "ms");
  add("ease", brand.motion.ease);
  return ":root{" + properties.join("") + "}\n";
}
