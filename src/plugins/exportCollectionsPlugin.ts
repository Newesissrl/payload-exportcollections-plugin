import type { Config } from "mzinga/config";
import { ExportListButtons } from "../components/ExportListButtons";
import type { ExportCollectionsPluginConfig } from "../types";
import { createExportHandler } from "../utils/exportHandler";

export const EXPORT_ENDPOINT_PATH = "/export";

export const exportCollectionsPlugin = (
  pluginConfig?: ExportCollectionsPluginConfig
) => {
  return (incomingConfig: Config): Config => {
    const disabledCollections = pluginConfig?.disabledCollections || [];
    const componentPlacement =
      pluginConfig?.componentPlacement || "BeforeListTable";
    const handler = createExportHandler(pluginConfig);
    const config: Config = {
      ...incomingConfig,
      collections: (incomingConfig.collections || []).map((collection) => {
        if (disabledCollections.includes(collection.slug)) {
          return collection;
        }
        return {
          ...collection,
          admin: {
            ...collection.admin,
            components: {
              ...collection.admin?.components,
              [componentPlacement]: [ExportListButtons],
            },
          },
          endpoints: (collection.endpoints || []).concat([
            {
              method: "get",
              path: EXPORT_ENDPOINT_PATH,
              handler,
            },
          ]),
        };
      }),
    };
    return config;
  };
};
