/**
 * @trading/ingest — offline data ingestion (scaffold).
 *
 * Phase 1 responsibility (see PLAN.md §2.2): pull licensed historical
 * market-by-order data (Databento DBN), validate it, normalize it to the
 * `@trading/shared` `MboEvent` shape, and write it to object storage as
 * Parquet partitioned by `symbol/date/session`. A catalog row is recorded in
 * Postgres for each ingested symbol-day.
 *
 * This entrypoint is intentionally a stub: the data-licensing question is a
 * gating item (PLAN.md §8) and must be resolved before real ingestion is wired.
 */

interface IngestJob {
  symbol: string;
  /** ISO yyyy-mm-dd trading date. */
  date: string;
  /** Path to the source DBN file. */
  source: string;
}

export function describeJob(job: IngestJob): string {
  return `ingest ${job.symbol} ${job.date} from ${job.source}`;
}

function main(): void {
  console.log('[ingest] scaffold — no data source wired yet.');
  console.log('[ingest] next steps:');
  console.log('[ingest]   1. resolve Databento replay-redistribution license');
  console.log('[ingest]   2. implement DBN reader -> MboEvent normalizer');
  console.log('[ingest]   3. write Parquet partitions to R2 + catalog rows');
}

main();
