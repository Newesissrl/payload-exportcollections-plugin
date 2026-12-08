import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";

import React, { act } from "react";
//this below to avoid vscode auto-organize import to remove 'React' dependency
type _react = typeof React;

import { ExportListButtons } from "../../src/components/ExportListButtons";

describe("ExportListButtons", () => {
  it("should render", async () => {
    await act(async () => render(<ExportListButtons collection={{ slug: "stories" }} />));
    expect(screen.getByTestId("export-list-json")).toBeDefined();
    expect(screen.getByTestId("export-list-csv")).toBeDefined();
  });
  it("downloads the export returned by the export endpoint", async () => {
    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'attachment; filename="exports-stories-1.csv"' },
      blob: async () => new Blob(["id\n1"]),
    });
    URL.createObjectURL = jest.fn(() => "blob:x");
    URL.revokeObjectURL = jest.fn();
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await act(async () => render(<ExportListButtons collection={{ slug: "stories" }} />));
    await act(async () => fireEvent.click(screen.getByTestId("export-list-csv")));
    const [url, init] = (window.fetch as jest.Mock).mock.calls[0];
    expect(url).toMatch(/^http:\/\/localhost:3033\/api\/stories\/export\?.*type=csv/);
    expect(init).toEqual(expect.objectContaining({ credentials: "include" }));
    expect(click).toHaveBeenCalled();
  });
});

describe("ExportListButtons errors", () => {
  it("shows an error when the export is refused", async () => {
    window.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 });
    await act(async () => render(<ExportListButtons collection={{ slug: "stories" }} />));
    await act(async () => fireEvent.click(screen.getByTestId("export-list-json")));
    expect(screen.getByRole("alert")).toBeDefined();
  });
});
