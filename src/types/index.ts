import type { Json2CsvOptions } from "json-2-csv";

/** @deprecated Kept for compatibility; no longer used by the plugin. */
export type LoadResult = {
  result: boolean;
  cause?: string;
  data?: any[];
  strData?: string;
};

export type ExportCollectionsPluginConfig = {
  disabledCollections?: string[];
  /**
   * @deprecated Ignored since 1.2.0: exports are returned in the response and
   * never written to disk.
   */
  rootDir?: string;
  jsonReplacer?: (key: string, value: any) => any;
  /** `preventCsvInjection` is on unless set to false here. */
  csvOptions?: Json2CsvOptions;
  /** Maximum number of documents in one export (default 10000). */
  maxDocs?: number;
  componentPlacement?:
    | "AfterList"
    | "AfterListTable"
    | "BeforeList"
    | "BeforeListTable";
};

export type JsonToCsvParserOptions = {
  delimiter?: string;
};
