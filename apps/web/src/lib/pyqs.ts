/** Branches whose students see the PYQs section (past papers are only uploaded for these). */
export const PYQ_BRANCH_CODES: readonly string[] = ["IT", "AIDS", "CS"];

export function branchHasPyqs(branchCode: string | null | undefined): boolean {
  return Boolean(branchCode && PYQ_BRANCH_CODES.includes(branchCode));
}
