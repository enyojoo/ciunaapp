# MobileMartOrder
What a Mart order looks like after paying. Mart is Food's sibling (same checkout: Pickup or a Delivery request, the same `MobileFulfilment` fields and `MobileOrderDelivery` states, chat with the seller), but the shopper's questions differ: Food asks "when will it be hot", Mart asks "is the store on it, what exactly is in my bag, when can I collect it, can I buy it again".

1. **Packing.** Hero names the store and sets the expectation ("Usually ready within 2 hours"). Right under it: the store row (chat icon) and **Your items** with photo, name, a quiet line (sold by weight, baked today), quantity and line price. How you get it is one row; progress is collapsed to the current step; the order reference is last. Pinned action: Chat with the seller.
2. **Ready for pickup.** The code and the "collect until" day lead. A Mart order can wait longer than a meal, so the hero says until when. Items collapse to one row. Not collected in time is amber, never red.
3. **Delivered.** A quiet success, then **Buy again** (adds the same items to the cart at current prices), rate the seller, receipt, and **Report a problem** (attaches the order).
4. **Chat.** The thread lives on the order and the order is pinned at the top. Quick replies: Is it fresh? Can I collect later? Please add an item. Text only in this phase.

**Same as Food:** Pickup (4-digit code, hours, point) and Delivery request (address, window, note; the carrier is paid directly), cancel only until the seller accepts (`MobileOrderHelp`), reviews, receipts.
**Not in this phase, on purpose:** item substitutions, partial refunds when an item is out of stock, variants, and own delivery by area. A store that cannot fill an item talks to the shopper in chat, and the shopper can cancel until the order is accepted or report a problem after.

**As built.** One order page for Food, Mart and Experts, dynamic by line: status hero, the seller row with chat, what was bought (items, or the booking and its session for Experts), how you get it (pickup code, delivery request, or the session link), progress, review, receipt, support. Only the content of each block changes by line, never the order. Not built yet: Buy again, the collapsed items row on the ready screen, and chat quick replies.
