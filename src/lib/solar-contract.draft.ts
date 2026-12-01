/**
 * Proposal for Dev A and Dev B to review together. Keep this draft out of
 * application and engine imports until both developers agree on the contract.
 * Review the usage period, required quotation fields, and estimate outputs.
 */
export interface DraftSolarInput {
  monthlyUsageKwh: number
  quotedSystemSizeKwp: number
  quotedPriceMyr: number
}

export interface DraftSolarOutput {
  estimatedAnnualGenerationKwh: number
}
