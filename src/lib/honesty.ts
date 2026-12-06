type Verifiable = { verified: boolean; checkedAt: string };

// The data honesty label: only a verified number claims a check date.
export const verifiedLabel = (
  { verified, checkedAt }: Verifiable,
  formatDate: (iso: string) => string,
) =>
  verified
    ? `conferido em ${formatDate(checkedAt)}`
    : "estimativa · ainda não conferida";

// Destination costs are estimates even when checked, so the label says so.
export const estimateLabel = (
  { verified, checkedAt }: Verifiable,
  formatDate: (iso: string) => string,
) =>
  verified
    ? `estimativa · conferido em ${formatDate(checkedAt)}`
    : "estimativa · ainda não conferida";
