# Localisation

Russian is the first language, French the stress test for length. Every string exists in `ru` and `en` before a region ships, then `fr`, `es`, `zh`, `pt` and each region's language. Cards: `MobileRussian`, `MobileLongText`.

## Rules
- **Write natively.** Russian copy is written by a native speaker, not translated from English. Buttons are verbs (Продолжить, Оплатить), tabs say what they hold.
- **Whole strings only.** No sentences built from fragments. Use keys with placeholders; use plural forms (Russian has three: 1 заказ, 2 заказа, 5 заказов).
- **Money, dates and numbers** come from `Intl` through `Amount` and the date helpers, never hand-formatted. `ru`, `kk`, `uz`, `fr`: number, narrow no-break space, comma decimals, symbol after. `en`: symbol first.
- **Length budget.** Allow +30% (Russian) and +40% (French) on any label. Amounts never wrap; buttons wrap to two lines before truncating; tab labels are written to fit eight characters.
- **Names and addresses** accept any script and are never transliterated or truncated mid-character.
- **Time** shows the zone on cut-offs and bookings (МСК, UTC+3).
- **No provider names, no emoji, no exclamation marks on money states** in any language.

## Core glossary (en → ru)
| English | Русский | Notes |
| --- | --- | --- |
| Home | Главная | tab |
| Activity | Активность | tab |
| Inbox | Сообщения | tab; chats and notifications |
| Account | Профиль | tab, not «Ещё» |
| Food | Еда | line |
| Mart | Маркет | line |
| Send | Перевод | the line; the button is «Отправить» |
| Experts | Эксперты | line |
| Recipient | Получатель | |
| Fee | Комиссия | |
| Rate | Курс | |
| Pickup | Самовывоз | |
| Delivery request | Доставка по запросу | the arranged delivery |
| Order | Заказ | |
| Review | Отзыв | |
| Verified / Not verified | Подтверждён / Не подтверждён | |
| Limits | Лимиты | |
| Support | Поддержка | |
| Invite friends | Пригласить друзей | |
| Region and language | Регион и язык | |
| Continue / Pay / Cancel | Продолжить / Оплатить / Отменить | |

## French tab labels
Accueil, Activité, Messages, Compte.

## Process
1. Source strings live in `packages/shared/src/locales/en`. 2. Russian is written alongside, never after. 3. `npm run locales:check` and `locales:keys` run in CI. 4. A native reviewer signs off each region before launch. 5. Screens are captured in `ru` and `fr` with the same states as `en`.
