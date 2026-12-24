# MobileLongText
A long-text check in French, the longest of our languages after Russian. Labels such as "Le destinataire reçoit" and "Arrive aujourd'hui, avant 18 h 00", "Demande de livraison" and "Coût à convenir avec le vendeur" must wrap, never clip. Rules: amounts never wrap and never shrink below `money-lg`; a button label wraps to two lines before it is truncated; tab labels fit up to eight characters and are written to fit; a row title wraps to two lines and the value stays on the right.

**Decided.** Tab labels use the natural word ("Mensagens" is nine characters) rather than an abbreviation; labels up to about ten characters fit four tabs at 320 pt and do not scale with large text.
