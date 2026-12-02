import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { leads, products } from "@/db/schema";
import { CsvImportError, parseLeadsCsv } from "@/lib/csv";
import { generateId } from "@/lib/utils";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: productId } = await context.params;

  const existingProduct = await db
    .select()
    .from(products)
    .where(eq(products.id, productId));
  if (!existingProduct[0]) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as { csv?: string };
    const rawCsv = body.csv ?? "";

    const existingLeads = await db
      .select({ email: leads.email })
      .from(leads)
      .where(eq(leads.productId, productId));

    const existingEmails = new Set(
      existingLeads.map((l) => l.email.toLowerCase())
    );

    const parsed = parseLeadsCsv(rawCsv, existingEmails);
    const now = new Date();

    const inserted = [];
    for (const row of parsed.toInsert) {
      const record = {
        id: generateId("lead"),
        productId,
        email: row.email,
        name: row.name,
        company: row.company,
        title: row.title,
        notes: row.notes,
        stage: "new" as const,
        createdAt: now,
        updatedAt: now,
      };
      await db.insert(leads).values(record);
      inserted.push(record);
    }

    return NextResponse.json(
      {
        imported: inserted.length,
        skippedDuplicates: parsed.skippedDuplicates,
        invalidRows: parsed.invalidRows,
        totalRows: parsed.totalRows,
        leads: inserted,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof CsvImportError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to import leads.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
