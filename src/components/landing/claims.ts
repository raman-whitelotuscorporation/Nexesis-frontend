/**
 * Product claims the marketing page makes. Each can be switched off in one place.
 *
 * writeApproval: write/destructive actions on connected tools wait for the user's explicit confirmation.
 *   Source: the existing FAQ ("write and destructive operations require your confirmation before they are
 *   executed"). NOTE: the frontend has no approve/deny UI, so the Security demo is an illustration (it is
 *   labelled "Illustrative flow"). Product/engineering should confirm the behaviour is real. Set to false to
 *   hide the Write/Destructive scenarios and fall back to the read-only, OAuth-scoped wording.
 */
export const CLAIMS = {
  writeApproval: true,
} as const;
