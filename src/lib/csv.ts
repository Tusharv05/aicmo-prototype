export interface ParsedLeadRow {
  email: string;
  name: string;
  company: string;
  title: string;
  notes: string;
}

export interface CsvImportResult {
  toInsert: ParsedLeadRow[];
  skippedDuplicates: number;
  invalidRows: number;
  totalRows: number;
}

export class CsvImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvImportError";
  }
}

export const MAX_LEADS_PER_IMPORT = 50;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        fields.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  fields.push(current.trim());
  return fields;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mapHeaderToField(
  header: string
): keyof ParsedLeadRow | null {
  const norm = normalizeHeader(header);
  if (["email", "emailaddress", "workemail", "mail"].includes(norm)) return "email";
  if (["name", "fullname", "contactname", "leadname"].includes(norm)) return "name";
  if (["company", "companyname", "org", "organization", "account"].includes(norm)) return "company";
  if (["title", "jobtitle", "role", "position"].includes(norm)) return "title";
  if (["notes", "note", "context", "comment", "comments"].includes(norm)) return "notes";
  return null;
}

export function parseLeadsCsv(
  rawText: string,
  existingEmails: Set<string> = new Set()
): CsvImportResult {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    throw new CsvImportError("Paste at least one lead row (email, name, company, title, notes).");
  }

  const firstCells = parseCsvLine(rawLines[0]);
  const mappedHeaders = firstCells.map(mapHeaderToField);
  const hasHeader = mappedHeaders.includes("email") && !EMAIL_RE.test(firstCells[0] ?? "");

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;

  if (dataLines.length === 0) {
    throw new CsvImportError("CSV contains a header row but no lead rows.");
  }

  if (dataLines.length > MAX_LEADS_PER_IMPORT) {
    throw new CsvImportError(
      `Import limit exceeded: ${dataLines.length} rows provided, maximum is ${MAX_LEADS_PER_IMPORT} contacts per import in v1.`
    );
  }

  const columnOrder: Array<keyof ParsedLeadRow | null> = hasHeader
    ? mappedHeaders
    : ["email", "name", "company", "title", "notes"];

  const seenEmails = new Set<string>(
    Array.from(existingEmails).map((e) => e.trim().toLowerCase())
  );

  const toInsert: ParsedLeadRow[] = [];
  let skippedDuplicates = 0;
  let invalidRows = 0;

  for (const line of dataLines) {
    const cells = parseCsvLine(line);
    const row: ParsedLeadRow = {
      email: "",
      name: "",
      company: "",
      title: "",
      notes: "",
    };

    for (let i = 0; i < columnOrder.length; i++) {
      const field = columnOrder[i];
      if (field && cells[i] !== undefined) {
        row[field] = cells[i].trim();
      }
    }

    const normalizedEmail = row.email.toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      invalidRows++;
      continue;
    }

    if (seenEmails.has(normalizedEmail)) {
      skippedDuplicates++;
      continue;
    }

    seenEmails.add(normalizedEmail);
    toInsert.push({
      ...row,
      email: normalizedEmail,
    });
  }

  return {
    toInsert,
    skippedDuplicates,
    invalidRows,
    totalRows: dataLines.length,
  };
}
