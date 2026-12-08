# payload-exportcollections-plugin

Extends `mzinga` with the ability to export all collection's data to CSV or JSON

## Install

`npm install @newesissrl/payload-exportcollections-plugin`

`mzinga` (`^1.0.5`), `react` and `react-i18next` are peer dependencies: the plugin uses the copies installed by the host application, so only one Mzinga instance is loaded.

## Get Started

### mzinga.config.ts

```js
import { exportCollectionsPlugin } from "@newesissrl/payload-exportcollections-plugin";

export default buildConfig({
    ....
    plugins: [exportCollectionsPlugin(config?)],
    i18n: {
      resources: {
        // to localize the buttons' labels
        en: {
          general: {
            "export-list-csv": "Export list (CSV)",
            "export-list-json": "Export list (JSON)",
          },
        },
        it: {
          general: {
            "export-list-csv": "Esporta lista (CSV)",
            "export-list-json": "Esporta lista (JSON)",
          },
        },
      },
    }
    ....
})
```

The plugin may expects a `config` object defined like this:

```js
export type ExportCollectionsPluginConfig = {
  disabledCollections?: string[];
  jsonReplacer?: (key: string, value: any) => any;
  csvOptions?: Json2CsvOptions;
  maxDocs?: number;
  componentPlacement?:
    | "AfterList"
    | "AfterListTable"
    | "BeforeList"
    | "BeforeListTable";
};
```

where:

- `disabledCollections` is a list of collections' slugs that you want to exclude from the plugin's enrichment.
- `maxDocs` is the maximum number of documents in one export (default `10000`). When a list has more, the export stops there and the response carries an `X-Export-Truncated` header.
- `componentPlacement` identify where to place the component
- `jsonReplacer` is a function useful to replace fields (and/or omit them in the final result). see [here](https://dillionmegida.com/p/second-argument-in-json-stringify/#function-replacers)
- `csvOptions` is the same implementation as per the core [json-2-csv](https://www.npmjs.com/package/json-2-csv) package. see [here](https://mrodrig.github.io/json-2-csv/)
  `preventCsvInjection` is on by default (values starting with a formula character are neutralised); set it to `false` in `csvOptions` to turn it off.
- `rootDir` is deprecated and ignored since 1.2.0.

### How exports work

Each enabled collection gets one endpoint, `GET /api/<collection>/export?type=csv|json`, which the list buttons call. It accepts the list view's `where`, `search` and `sort` parameters and returns the file in the response; nothing is written to disk.

- Only signed-in users can export.
- The export runs with the caller's permissions: the collection's read access, its read filters and field-level read access apply, exactly as for a normal list request.
- Only the collection in the URL is exported.

Up to 1.1.0 the plugin used `/save-exports` and `/download-exports` endpoints. They have been removed; update to 1.2.0 or later.

## Notes

If you followed the above guide and still cannot see the buttons, it may be needed to update your webpack config as per below:

```js
export default buildConfig({
  admin: {
    webpack: (config: any) => {
      return {
        ...config,
        resolve: {
          ...config.resolve,
          alias: {
            ...config.resolve.alias,
            payload: path.resolve("./node_modules/mzinga"), // this will fix the components usage of `useConfig` hook
          }
        }
      }
    }
  }
})
```
