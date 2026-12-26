/**
 * Which words on which page support each line of a saved answer.
 *
 * Editorial, like the answers themselves. tests/sample_claims.test.mjs checks
 * that the lines join back into the exact published answer and that every
 * quote is literal text on a page the answer cites. A line without a quote is
 * the editor's own remark and gets no thread.
 */
export interface Claim { text: string; file?: string; page?: number; quote?: string }

const web = "web-foundations.pdf", identity = "identity-security.pdf", data = "data-reliability.pdf";
const spec = "equipment-specification.pdf", guide = "equipment-maintenance.pdf", record = "equipment-inspection.pdf";
const line = (text: string, file?: string, page?: number, quote?: string): Claim => ({ text, file, page, quote });

export const CLAIMS: Record<string, Claim[]> = {
  "What should I learn before HTTPS?": [
    line("Start with HTTP, then TLS, then HTTPS.", web, 1, "Learn this sequence: HTTP, then TLS, then HTTPS."),
    line("TLS is the direct prerequisite;", web, 2, "TLS is a prerequisite for HTTPS."),
    line("HTTP is the foundational prerequisite two steps away.", web, 3, "This makes HTTP a foundational prerequisite two steps before HTTPS."),
    line("HTTPS protects HTTP traffic in transit,", web, 3, "HTTPS protects traffic between browser and server against passive reading and modification in transit."),
    line("but it does not replace document authorization.", web, 3, "It does not repair application authorization bugs"),
  ],
  "Does logging in make every PDF private?": [
    line("A login verifies identity.", identity, 1, "Authentication establishes the identity of a caller using credentials or an existing session."),
    line("The server must separately authorize each document operation using ownership or sharing rules.", identity, 3, "Document access control enforces ownership or sharing rules on every operation involving a document."),
    line("Apply the same scope to PDF previews, vector retrieval, and graph queries;", identity, 3, "Protect vector searches and graph traversals with the same document scope used for PDF previews."),
    line("hiding a button is insufficient.", identity, 2, "even if the interface hides buttons."),
  ],
  "Why can retrying an upload create duplicates?": [
    line("An earlier write may have succeeded before the caller saw a failure.", data, 3, "If an earlier write may already have succeeded, deterministic identifiers help make the next attempt safe."),
    line("Retrying safely requires idempotency,", data, 1, "idempotency is a prerequisite for safe retries."),
    line("such as deterministic chunk IDs and upserts.", data, 2, "Deterministic chunk identifiers and upserts can prevent a repeated ingestion attempt from creating duplicate vectors."),
    line("Bound the retry count", data, 3, "Safe retries repeat a transiently failed operation under a bounded attempt budget."),
    line("and stop on permanent input errors.", data, 3, "stop retrying permanent input errors."),
  ],
  "What is PMP-104's pressure rating, and how often should its seal be inspected?": [
    line("The specification gives PMP-104 a rated pressure of 12 bar", spec, 1, "The fictional pump PMP-104 has a rated pressure of 12 bar."),
    line("and a normal operating range of 6 to 10 bar.", spec, 1, "Its normal operating pressure range is 6 to 10 bar."),
    line("The separate maintenance guide specifies a seal inspection every 30 days.", guide, 1, "inspect the mechanical seal every 30 days."),
    line("The pressure rating is not an inspection interval or operating setpoint;", spec, 1, "Rated pressure is a specification limit, not a recommended operating setpoint."),
    line("both documents are needed to answer this question."),
  ],
  "Was the recorded pressure within PMP-104's operating range, and what did the scanned record say about the seal?": [
    line("The scanned inspection record reports 8.2 bar", record, 1, "The recorded pressure was 8.2 bar."),
    line("and no visible seal leakage at the time of inspection.", record, 1, "The mechanical seal had no visible leakage at the time of inspection."),
    line("The specification gives a normal operating range of 6 to 10 bar, so that pressure was within the stated range.", spec, 1, "Its normal operating pressure range is 6 to 10 bar."),
    line("This does not prove that the equipment was healthy or safe:", record, 1, "does not certify the equipment as safe."),
    line("the same record notes elevated vibration without an established cause.", record, 1, "The operator recorded elevated vibration. No cause was established."),
  ],
  "What does PRS-204 monitor, and what is its calibration review interval?": [
    line("PRS-204 monitors pressure on pump PMP-104, according to the specification.", spec, 2, "The pressure sensor PRS-204 monitors pump PMP-104."),
    line("The maintenance guide gives a calibration review interval of 90 days.", guide, 2, "the calibration review interval is 90 days."),
    line("The illustrative 9 bar alarm threshold and the 90-day review interval are different quantities;", spec, 2, "The illustrative high-pressure alarm threshold is 9 bar."),
    line("an alarm alone does not establish a fault cause.", spec, 2, "An alarm is a reason to review the inspection record, not proof that the pump or sensor has failed."),
  ],
  "What is PMP-104's motor power in kW?": [
    line("There is insufficient evidence to answer."),
    line("The specification explicitly omits motor power,", spec, 1, "This educational specification does not state the motor power, motor speed, or electrical supply."),
    line("and the inspection record contains no motor power measurement.", record, 1, "The record contains no motor power measurement"),
    line("A pressure rating cannot establish motor power.", spec, 1, "Those properties cannot be inferred from the pressure rating."),
    line("This saved refusal illustrates the expected boundary; it is not a live test of the evidence gate."),
  ],
};
