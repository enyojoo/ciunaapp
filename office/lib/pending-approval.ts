/** With the second-approval setting on, money changes are parked for another person instead of being applied. */
export const PENDING_EVENT = "office:pending-approval"
export const PENDING_TEXT = "Sent for approval. It takes effect when a second person approves it."
export const isPendingApproval = (data: unknown) => (data as { pendingApproval?: unknown } | null)?.pendingApproval === true
