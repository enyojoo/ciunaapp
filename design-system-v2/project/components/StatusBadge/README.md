# StatusBadge
One vocabulary across the app, Seller and Office.

| Tone | Words | Tokens |
| --- | --- | --- |
| Green | Completed, Paid, Live, Verified, Delivered | `success-surface` + `success-text` |
| Amber | Pending, Preparing, In review, Awaiting, Ready | `warning-surface` + `warning-text` |
| Red | Failed, Rejected, Overdue | `destructive-surface` + `destructive-text` |
| Neutral | Draft, Paused, Cancelled, Refunded | `neutral-surface` + `neutral-text` |

Orange is never a status (today's app shows every pending order as an orange pill). A badge always carries a word and an icon. In dense rows use `plain` (coloured text, no pill) under the amount.
