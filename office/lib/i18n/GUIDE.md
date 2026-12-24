# Office translations

English and Russian. API: `t`, `tn`, `intlLocale` from `@/lib/i18n` (read that file first).

- Wrap every piece of text a staff member can see or hear: headings, buttons, labels, placeholders, `title`, `aria-label`, `alt`, empty states, toasts, confirm text, table headers, status/role names, validation messages.
- `t("Save changes")`; with values `t("Refund {amount}", { amount })`; counts `tn(n, "{n} order", "{n} orders")` with the Russian entry `"{n} orders": ["{n} заказ", "{n} заказа", "{n} заказов"]`. Never build a sentence by joining pieces.
- One English word with two meanings: `t("Open##state")`.
- Text in module-level constants stays English there and is wrapped where it is rendered: `t(item.label)`. Never call `t` at module level.
- Dates and numbers: replace fixed or missing locales with `intlLocale()` / `intlLocale("en-GB")` (keep the English locale the code used).
- Never translate: values sent to the API or stored (including rejection reasons, notes and announcements that customers or merchants receive), ids, enum values used in comparisons, query params, `data-testid`, CSS, CSV column keys, brand names (Ciuna), data from the database, server error messages.
- The English the user sees must not change.
- Russian entries go in your area's file in `ru/`, keyed by the exact English string. Plain, natural admin-panel Russian; address the reader as "вы"; no calques.

Glossary (use these): Dashboard Дашборд; Queues Очереди; Merchants Продавцы; Users Пользователи; Customers Клиенты; Transfers Переводы; Orders Заказы; Payouts Выплаты; Reviews Отзывы; Rates and fees Курсы и комиссии; Compliance Комплаенс; Audit log Журнал действий; Support Поддержка; Regions Регионы; Hub services Сервисы; Payment methods Способы оплаты; Roles Роли; KYC KYC; KYB KYB; Application Заявка; Approve Одобрить; Reject Отклонить; Suspend Приостановить; Refund Возврат / Вернуть деньги; Pending Ожидает; In review На проверке; Completed Завершён; Failed Ошибка; Cancelled Отменён; Save Сохранить; Cancel Отмена; Search Поиск; Settings Настройки; Expert Эксперт; Booking Запись; Vendor Поставщик; Listing Объявление; Dispute Спор.
