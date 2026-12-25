# MobileLargeText
The same screens at about 160% text (rendered by reflowing at 244 logical points; a true 200% check is done on devices). Rules: layouts reflow instead of scaling down; the primary action stays pinned and visible; option rows and fields grow in height; chips wrap; amounts shrink one step before they wrap; row title and value never overlap. Test in `guides/96-accessibility.md`.

**As built.** At large text or on very narrow screens, two-column card grids become one column, row badges drop under the title, prices and choices wrap, the send amount moves to its own line and the header keeps icons only. Checked in a narrow web render; not yet on a device.
