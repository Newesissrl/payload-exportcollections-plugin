/**
 * @jest-environment node
 */
import { buildWhere, createExportHandler, DEFAULT_MAX_DOCS } from "../../src/utils/exportHandler";

type MockRes = {
  statusCode?: number;
  body?: any;
  headers: Record<string, string>;
  status: jest.Mock;
  json: jest.Mock;
  send: jest.Mock;
  setHeader: jest.Mock;
};

const mockRes = (): MockRes => {
  const res: any = { headers: {} };
  res.status = jest.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((body) => {
    res.body = body;
    return res;
  });
  res.send = jest.fn((body) => {
    res.body = body;
    return res;
  });
  res.setHeader = jest.fn((name, value) => {
    res.headers[name.toLowerCase()] = value;
  });
  return res;
};

const pages = (docs: any[], pageSize = 100) => {
  return jest.fn(async ({ page }) => {
    const start = (page - 1) * pageSize;
    const slice = docs.slice(start, start + pageSize);
    const hasNextPage = start + pageSize < docs.length;
    return { docs: slice, hasNextPage, nextPage: hasNextPage ? page + 1 : null };
  });
};

const mockReq = (overrides: any = {}) => ({
  user: { id: "u1", collection: "users" },
  collection: {
    config: {
      slug: "stories",
      admin: { useAsTitle: "title", listSearchableFields: ["summary"] },
    },
  },
  query: { type: "json" },
  payload: { find: pages([{ id: "1", title: "A" }]), logger: { error: jest.fn() } },
  ...overrides,
});

describe("export handler", () => {
  it("refuses anonymous callers", async () => {
    const req = mockReq({ user: null });
    const res = mockRes();
    await createExportHandler()(req as any, res as any);
    expect(res.statusCode).toBe(401);
    expect(req.payload.find).not.toHaveBeenCalled();
  });

  it("exports only the collection in the URL, with the caller's access", async () => {
    const req = mockReq({ query: { type: "json", slug: "users", id: "../../etc" } });
    const res = mockRes();
    await createExportHandler()(req as any, res as any);
    expect(res.statusCode).toBe(200);
    expect(req.payload.find).toHaveBeenCalledWith(
      expect.objectContaining({ collection: "stories", overrideAccess: false, req })
    );
    expect(JSON.parse(res.body)).toEqual([{ id: "1", title: "A" }]);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(res.headers["content-disposition"]).toMatch(/^attachment; filename="exports-stories-\d+\.json"$/);
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("rejects unknown export types", async () => {
    const req = mockReq({ query: { type: "../../x" } });
    const res = mockRes();
    await createExportHandler()(req as any, res as any);
    expect(res.statusCode).toBe(400);
    expect(req.payload.find).not.toHaveBeenCalled();
  });

  it("returns 403 when the caller can't read the collection", async () => {
    const forbidden: any = new Error("You are not allowed to perform this action.");
    forbidden.status = 403;
    const req = mockReq({
      payload: { find: jest.fn().mockRejectedValue(forbidden), logger: { error: jest.fn() } },
    });
    const res = mockRes();
    await createExportHandler()(req as any, res as any);
    expect(res.statusCode).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain("perform this action");
  });

  it("hides internal error details", async () => {
    const req = mockReq({
      payload: { find: jest.fn().mockRejectedValue(new Error("db password=secret")), logger: { error: jest.fn() } },
    });
    const res = mockRes();
    await createExportHandler()(req as any, res as any);
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("secret");
  });

  it("neutralises spreadsheet formulas in CSV by default", async () => {
    const req = mockReq({
      query: { type: "csv" },
      payload: { find: pages([{ id: "1", title: "=HYPERLINK(\"http://x\")" }]), logger: {} },
    });
    const res = mockRes();
    await createExportHandler()(req as any, res as any);
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.body).not.toContain("=HYPERLINK");
  });

  it("reads every page and stops at maxDocs", async () => {
    const docs = Array.from({ length: 250 }, (_, i) => ({ id: String(i) }));
    const req = mockReq({ payload: { find: pages(docs), logger: {} } });
    const res = mockRes();
    await createExportHandler({ maxDocs: 150 })(req as any, res as any);
    expect(JSON.parse(res.body)).toHaveLength(150);
    expect(res.headers["x-export-truncated"]).toBe("150");

    const all = mockRes();
    await createExportHandler()(mockReq({ payload: { find: pages(docs), logger: {} } }) as any, all as any);
    expect(JSON.parse(all.body)).toHaveLength(250);
    expect(all.headers["x-export-truncated"]).toBeUndefined();
    expect(DEFAULT_MAX_DOCS).toBe(10000);
  });

  it("doesn't change the collection's searchable fields", async () => {
    const req = mockReq({ query: { type: "json", search: "abc" } });
    await createExportHandler()(req as any, mockRes() as any);
    await createExportHandler()(req as any, mockRes() as any);
    expect(req.collection.config.admin.listSearchableFields).toEqual(["summary"]);
  });
});

describe("buildWhere", () => {
  it("combines the list filter and the search", () => {
    expect(buildWhere({ where: { status: { equals: "x" } } as any, search: "a" }, ["title"])).toEqual({
      and: [{ status: { equals: "x" } }, { or: [{ title: { like: "a" } }] }],
    });
    expect(buildWhere({ search: "a" }, ["title", "summary"])).toEqual({
      or: [{ title: { like: "a" } }, { summary: { like: "a" } }],
    });
    expect(buildWhere({}, ["title"])).toEqual({});
  });
});
