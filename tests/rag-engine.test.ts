import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeLineItemAlert, rollupProjectRag } from "../src/lib/rag-engine";

describe("Nirmaan RAG & Line-Item Alert Engine", () => {
  const ref = new Date("2026-04-15T00:00:00Z");

  it("marks completed line items as Line Item Completed", () => {
    const res = computeLineItemAlert("Completed", "2025-10-01", "2026-03-31", ref);
    assert.equal(res.alertText, "Line Item Completed");
    assert.equal(res.severity, "completed");
  });

  it("flags Not Started item past start date by >1 day as RED", () => {
    const res = computeLineItemAlert("Not Started", "2026-04-01", "2026-06-30", ref);
    assert.equal(res.alertText, "RED - Alert - Line Item Didn't Start On Time");
    assert.equal(res.severity, "red");
  });

  it("flags Not Started item 1 day late as AMBER", () => {
    const res = computeLineItemAlert("Not Started", "2026-04-14", "2026-06-30", ref);
    assert.equal(res.alertText, "AMBER - Line Item Didn't Start On Time");
    assert.equal(res.severity, "amber");
  });

  it("flags In Progress item past end date as RED", () => {
    const res = computeLineItemAlert("In Progress", "2026-01-01", "2026-04-10", ref);
    assert.equal(res.alertText, "RED - Line Item Didn't End On Time");
    assert.equal(res.severity, "red");
  });

  it("flags In Progress item ending today as AMBER", () => {
    const res = computeLineItemAlert("In Progress", "2026-01-01", "2026-04-15", ref);
    assert.equal(res.alertText, "AMBER - Line Item Ending Today");
    assert.equal(res.severity, "amber");
  });

  it("flags In Progress item ending in <=7 days as About to Close", () => {
    const res = computeLineItemAlert("In Progress", "2026-01-01", "2026-04-20", ref);
    assert.equal(res.alertText, "Alert - Line Item About to Close");
    assert.equal(res.severity, "info");
  });

  it("rolls up project RAG accurately", () => {
    assert.equal(
      rollupProjectRag(
        [
          { executionStatus: "Completed", startDate: "2025-06-01", endDate: "2025-12-31" },
          { executionStatus: "Completed", startDate: "2025-07-01", endDate: "2026-01-31" },
        ],
        ref
      ),
      "Completed"
    );
    assert.equal(
      rollupProjectRag(
        [
          { executionStatus: "Completed", startDate: "2025-06-01", endDate: "2025-12-31" },
          { executionStatus: "In Progress", startDate: "2026-01-01", endDate: "2026-04-01" },
        ],
        ref
      ),
      "Red"
    );
  });
});
