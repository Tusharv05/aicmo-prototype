import { describe, expect, it } from "vitest";
import { CsvImportError, MAX_LEADS_PER_IMPORT, parseLeadsCsv } from "@/lib/csv";

describe("CSV lead parsing", () => {
  it("parses flexible headers and quoted values", () => {
    const csv = `email_address,full_name,organization,job_title,context
alice@acme.io,"Alice, Jr.",Acme Inc,VP Finance,"Uses Stripe, NetSuite"
bob@beta.io,Bob Lee,Beta Labs,Controller,Manual close`;

    const result = parseLeadsCsv(csv);
    expect(result.toInsert).toHaveLength(2);
    expect(result.toInsert[0]).toEqual({
      email: "alice@acme.io",
      name: "Alice, Jr.",
      company: "Acme Inc",
      title: "VP Finance",
      notes: "Uses Stripe, NetSuite",
    });
    expect(result.skippedDuplicates).toBe(0);
  });

  it("skips duplicate emails within the batch and against existing leads", () => {
    const csv = `email,name,company,title,notes
existing@acme.io,Existing User,Acme,CFO,
dup@beta.io,First Dup,Beta,VP,
DUP@beta.io,Second Dup,Beta,VP,
fresh@gamma.io,Fresh Lead,Gamma,Controller,`;

    const result = parseLeadsCsv(csv, new Set(["existing@acme.io"]));
    expect(result.toInsert).toHaveLength(2);
    expect(result.toInsert.map((r) => r.email)).toEqual([
      "dup@beta.io",
      "fresh@gamma.io",
    ]);
    expect(result.skippedDuplicates).toBe(2);
  });

  it("rejects imports over 50 leads with a clear error message", () => {
    const lines = ["email,name,company,title,notes"];
    for (let i = 1; i <= MAX_LEADS_PER_IMPORT + 1; i++) {
      lines.push(`user${i}@example.com,User ${i},Co ${i},Lead,Note`);
    }
    expect(() => parseLeadsCsv(lines.join("\n"))).toThrow(CsvImportError);
    expect(() => parseLeadsCsv(lines.join("\n"))).toThrow(/maximum is 50/i);
  });
});
