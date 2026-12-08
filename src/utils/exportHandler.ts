import type { Response } from "express";
import { json2csv } from "json-2-csv";
import type { PayloadRequest, Where } from "mzinga/types";
import qs from "qs";
import type { ExportCollectionsPluginConfig } from "../types";

export const EXPORT_FORMATS = ["csv", "json"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const DEFAULT_MAX_DOCS = 10000;
const PAGE_SIZE = 100;

type ExportQuery = {
  search?: string;
  sort?: string;
  type?: string;
  where?: Where;
};

const sendError = (res: Response, status: number, message: string) => {
  res.status(status).json({ errors: [{ message }] });
};

/**
 * Builds the `where` clause from the list view query: the `where` the admin
 * list sends, plus a `like` filter on the searchable fields for `search`.
 */
export const buildWhere = (
  query: ExportQuery,
  searchableFields: string[]
): Where => {
  const where: Where =
    query.where && typeof query.where === "object" ? { ...query.where } : {};
  if (typeof query.search === "string" && query.search && searchableFields.length) {
    const searchClause: Where = {
      or: searchableFields.map((field) => ({ [field]: { like: query.search } })),
    };
    return Object.keys(where).length ? { and: [where, searchClause] } : searchClause;
  }
  return where;
};

/**
 * `GET /api/<collection>/export?type=csv|json`: returns the documents of the
 * current collection as a file. Only signed-in users can export, and the
 * collection's access control applies (read access, field access and the
 * filters returned by read access), exactly as for a normal list request.
 */
export const createExportHandler =
  (pluginConfig: ExportCollectionsPluginConfig = {}) =>
  async (req: PayloadRequest, res: Response): Promise<void> => {
    if (!req.user) {
      sendError(res, 401, "You must be logged in to export.");
      return;
    }
    const collectionConfig = req.collection?.config;
    if (!collectionConfig) {
      sendError(res, 404, "Not found.");
      return;
    }
    const query = (qs.parse(req.query as Record<string, string>, {
      depth: 10,
      ignoreQueryPrefix: true,
    }) || {}) as ExportQuery;
    const format = query.type as ExportFormat;
    if (!EXPORT_FORMATS.includes(format)) {
      sendError(res, 400, "The export type must be 'csv' or 'json'.");
      return;
    }

    const { useAsTitle, listSearchableFields = [] } = collectionConfig.admin || {};
    const searchableFields = [...listSearchableFields];
    if (useAsTitle && !searchableFields.includes(useAsTitle)) {
      searchableFields.push(useAsTitle);
    }
    const where = buildWhere(query, searchableFields);
    const maxDocs = pluginConfig.maxDocs ?? DEFAULT_MAX_DOCS;

    let results: Record<string, unknown>[] = [];
    let truncated = false;
    try {
      let page: number | null | undefined = 1;
      while (page) {
        const items = await req.payload.find({
          collection: collectionConfig.slug,
          limit: PAGE_SIZE,
          overrideAccess: false,
          page,
          req,
          sort: typeof query.sort === "string" ? query.sort : undefined,
          where,
        });
        results = results.concat(items.docs || []);
        if (results.length >= maxDocs) {
          truncated = Boolean(items.hasNextPage) || results.length > maxDocs;
          results = results.slice(0, maxDocs);
          break;
        }
        page = items.nextPage;
      }
    } catch (err) {
      const status = typeof err?.status === "number" ? err.status : 500;
      if (status >= 500) {
        req.payload.logger?.error?.(
          `Export of '${collectionConfig.slug}' failed: ${err?.message || err}`
        );
      }
      sendError(
        res,
        status,
        status === 403 ? "You are not allowed to export this collection." : "The export failed."
      );
      return;
    }

    const body =
      format === "json"
        ? JSON.stringify(results, pluginConfig.jsonReplacer)
        : await json2csv(results, {
            // Cells starting with = + - @ are formulas in spreadsheet apps.
            preventCsvInjection: true,
            ...pluginConfig.csvOptions,
          });
    const fileName = `exports-${collectionConfig.slug}-${Date.now()}.${format}`.replace(
      /[^\w.-]/g,
      "_"
    );
    res.setHeader(
      "Content-Type",
      format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (truncated) {
      res.setHeader("X-Export-Truncated", String(maxDocs));
    }
    res.status(200).send(body);
  };
