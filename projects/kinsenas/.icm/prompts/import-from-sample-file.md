# Import a new file format, from a sample file

> **Usage notes (not part of the prompt)**
> - Save the sample file in `projects/kinsenas/src/import-samples/` (git ignores that folder), or attach it to the message. Then copy only the text inside the `text` fence and send it as one message, with this workspace open as the project root.
> - Change the two lines marked `<-- edit`: the file name, and what the file is (for example "GCash transaction history export" or "BDO savings statement CSV").
> - **Privacy:** a bank export holds your real transactions. If you can, use a copy with only 10 to 20 rows, and change any names, account numbers and reference numbers first. The amounts and dates can stay real.
> - **PDF statements** work when the PDF has real text, meaning you can select and copy words in it. A scanned or photographed statement is only an image, and the run stops on it. If your bank or e-wallet also offers a CSV or Excel export, use that instead: it is more reliable than reading a PDF layout.
> - **Password-protected PDFs** (many bank and e-wallet statements are): the app will ask for the password when you import. Do not put the password in the prompt or in any file.
> - The current import accepts only the Kinsenas CSV (`date,type,amount,account,destination_account,category,budget_bucket,payee,note`). This prompt keeps that format working and adds yours next to it.
> - It does not authorize committing or pushing. Ask for that after you have checked the result.

## Copy/paste prompt

```text
MODE: AUTONOMOUS ONE-PASS
PROJECT: kinsenas
GATE AUTHORIZATION: I authorize this task directly, without the requirements and architecture gates. Record this sentence in the handoff. It does not authorize merging, deploying, committing, pushing, or setting any gate.
SAMPLE FILE: projects/kinsenas/src/import-samples/my-statement.pdf   <-- edit (or "the attached file")
WHAT IT IS: <bank or e-wallet name> transaction export             <-- edit
TASK: Make the Import dialog accept files in the same format as the sample file, keeping the existing Kinsenas CSV import working.

CONTEXT:
- Read AGENTS.md, then projects/kinsenas/CONTEXT.md and .icm/workflow-state.md. Write a handoff in .icm/handoffs/ with write scope projects/kinsenas/src/ and projects/kinsenas/.icm/.
- Import code: src/lib/domain/csv.ts (parseCsvTable, parseCsvImport, commitCsvImport), the import dialog in src/components/dialogs.tsx, tests in src/tests/csv.test.ts.
- The sample file holds personal financial data. Never copy its real rows into code, tests, commits, handoffs or reports. Write test fixtures by hand, with the same shape and made-up values.

STEPS:
1. Study the sample: file type (CSV, TSV, XLSX, PDF), encoding, delimiter, header rows and any preamble or summary lines above or below the table, column names, date format, number format (thousands separators, currency signs, parentheses or minus for debits, separate debit and credit columns), and which rows are not transactions (opening and closing balance, totals). Report what you found before coding. If the file is an image, or a PDF with no text layer (a scan), stop and tell me. If the PDF is password-protected and you cannot read it, stop and ask me to save an unprotected copy for you to study; never ask for the password itself.
   For a text PDF: read it with pdfjs-dist in the browser, never on a server, so the statement does not leave the device. That also works in the Android app (static export, no server). Rebuild the table from the text items' x and y positions: group items into lines by y, assign them to columns by the header's x ranges, and join a description that wraps onto the next line with its transaction. Handle repeated page headers and footers, a running balance column, and transactions that continue onto the next page. When pdf.js reports a password, ask the user for it in the dialog, and keep it only in memory for that import. Set up the pdf.js worker so it works with Next.js 16 Turbopack and with the static export (read the guides in src/node_modules/next/dist/docs/ first). Load pdfjs-dist only when a PDF is picked, so the rest of the app stays small. Pin the exact version.
2. Design the mapping into ParsedRow: date (to YYYY-MM-DD), type (income for money in, expense for money out; transfers only if the file marks them clearly), amount (positive, two decimals), payee, and note (keep the reference number and the raw description). The file has no Kinsenas account, so the dialog asks which account to import into. Category and bucket are left empty, or filled from the existing payee suggestions (src/lib/domain/search.ts payeeSuggestions) when the payee was used before.
3. Detect the format from the header row and parse it with its own pure function. Leave the Kinsenas CSV path unchanged. Unknown headers keep today's error message, plus a line naming the formats it accepts.
4. Import dialog: show the detected format, the account picker, and a preview table (date, type, amount, payee) with row-level errors before anything is saved. Skip rows that already exist (same account, date, amount and payee) and say how many were skipped.
5. Tests: for a PDF, test the table rebuild as a pure function over hand-made text items (string, x, y, page). Do not commit a PDF made from the real statement. Otherwise, a hand-written fixture for the new format covering the date and number formats, debit and credit rows, balance and total rows that must be skipped, a bad row with its error, and duplicate skipping. Keep every existing CSV test passing.

CHECKS: npm test, npm run build and npm run lint in projects/kinsenas/src through _tools/run_check.py (lint may only show the 7 react-hooks errors that are already there), then _tools/check_scope.py on the handoff.

FINAL RESPONSE: what the sample's format is (for a PDF: the layout rules you rely on, and what would break them), the mapping you chose, files changed, checks with results, anything not done and why. Do not commit.
```
