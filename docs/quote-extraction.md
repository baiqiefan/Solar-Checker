# Phase 6 quotation extraction handoff

The current Quote Checker accepts manual entry. The disabled file chooser in `QuoteUpload.tsx` lists supported future formats. Phase 4 reads and transmits no file contents. The report receives homeowner-confirmed values through `QuoteValues` in `src/lib/quoteForm.ts`.

## Using calculator estimates with a review

The report compares claims with the submitted calculation for the same location, coordinates, roof tilt and bearing, twelve monthly kWh readings, occupancy, night-time air conditioning, supply phase, inverter rating, rebate choice, reference bill, DC capacity and installation price. Equivalent numeric formats match. An edited claim changes the comparison without changing the model. A changed model input requires recalculation. Confirm that the quote excludes battery storage and associated battery costs before using an independent comparison. Use the same pre-rebate installation price in the quote and calculator when modeling a rebate.

The results dashboard and the quotation report reuse one input-bound provider result in memory. A fresh tab session or reload requests the provider again when needed. A saved manual review stores only entered fields and linked calculator details in session storage. Older manual reviews can be reopened and completed with the roof and household measurements required by the engine. Service failures keep the manual review available.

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
