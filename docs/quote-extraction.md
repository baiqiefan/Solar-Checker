# Phase 6 quotation extraction handoff

The current Quote Checker accepts manual entry. The disabled file chooser in `QuoteUpload.tsx` lists supported future formats. Phase 4 reads and transmits no file contents. The report receives homeowner-confirmed values through `QuoteValues` in `src/lib/quoteForm.ts`.

## Using calculator estimates with a review

The quote workflow matches the submitted location, bill, kWh, daytime usage, DC system size and quotation price. Numeric formats such as `20,000` and `20000.00` match. A quote with a battery needs a battery-aware engine before the report can present an independent estimate. Changes to installer claims alone do not alter the modeled household or system.

The results dashboard and the quotation report reuse one input-bound provider result in memory. A fresh tab session or reload requests the provider again when needed. A saved manual review stores only entered fields and linked calculator details in session storage. When Phase 5 introduces more engine inputs, extend the match in `src/lib/quoteSession.ts` to cover those inputs before enabling their comparison.

## Proposed extraction response

For Phase 6, return candidates keyed by the existing manual field names. Keep extraction output separate from a confirmed quotation. This frontend-local proposal leaves Dev A’s calculation contract intact.

```ts
interface ExtractedQuoteField {
  field: keyof QuoteValues
  value: string
  page?: number
  unit?: string
}

interface QuoteExtractionDraft {
  fields: ExtractedQuoteField[]
  warnings: string[]
}
```

A missing field has no candidate. A printed zero is a value. The page number, when available, is one-based and allows the homeowner to cross-check the document. Return multiple candidates or a warning when a value or unit is ambiguous. The review screen must let the user edit or clear each candidate before applying the confirmed values to the manual form.

## Proposed fields

| Group | Manual field keys | Expected values |
| --- | --- | --- |
| Installer | `installerName`, `reference`, `quoteDate` | Company name, quotation reference and issue date in YYYY-MM-DD format |
| Equipment | `systemKwp`, `panelCount`, `panelWp`, `panelBrand`, `inverter`, `batteryIncluded`, `batteryKwh` | DC array capacity in kWp, panel quantity and Wp per panel, equipment identifiers, battery inclusion and kWh |
| Costs | `totalRm`, `panelCostRm`, `inverterCostRm`, `labourCostRm`, `batteryCostRm`, `otherFeesRm`, `taxesIncluded` | Total and explicitly quoted components in RM, inclusion of tax and additional installation charges |
| Claims | `monthlySavingsRm`, `annualSavingsRm`, `paybackYears`, `annualGenerationKwh` | Claims as quoted, in RM per month, RM per year, years and kWh per year |
| Warranty and care | `productWarrantyYears`, `performanceWarrantyYears`, `inverterWarrantyYears`, `workmanshipWarrantyYears`, `maintenanceIncluded`, `annualMaintenanceRm` | Warranty durations in years, maintenance inclusion and annual RM |

Tri-state answers use `yes`, `no` or `unknown`. Keep the document’s quoted total separate from individual line items and distinguish DC panel capacity from AC inverter rating. Partial itemization stays partial. Send confirmed manual values through `validateQuote` and the existing report workflow, including its independent-result matching checks.

When implementing the service, keep API credentials server-side. Limit extraction to the quotation fields above. Handle file bytes transiently and keep documents, names, reference numbers and document text out of URLs, logs and persistent document storage.
