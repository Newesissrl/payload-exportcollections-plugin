import type { Config, Plugin } from "mzinga/config";
import { exportCollectionsPlugin } from "../../src";

describe("exportCollectionsPlugin", () => {
  let plugin: Plugin;
  beforeEach(() => {
    plugin = exportCollectionsPlugin();
  });
  it("config with empty config should not throw exception", () => {
    expect(async () => await plugin({} as Config)).not.toThrow();
  });
  it("adds only the export endpoint", async () => {
    const config = await plugin({
      collections: [{ slug: "stories", fields: [] }, { slug: "users", fields: [] }],
    } as Config);
    for (const collection of config.collections) {
      const paths = (collection.endpoints || []).map((e) => e.path);
      expect(paths).toEqual(["/export"]);
    }
  });
  it("skips disabled collections", async () => {
    const config = await exportCollectionsPlugin({ disabledCollections: ["users"] })({
      collections: [{ slug: "stories", fields: [] }, { slug: "users", fields: [] }],
    } as Config);
    expect(config.collections.find((c) => c.slug === "users").endpoints).toBeUndefined();
  });
});
