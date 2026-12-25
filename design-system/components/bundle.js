/* @ds-bundle: {"format":4,"namespace":"Ciuna","components":[{"name":"Icon"},{"name":"Logo"},{"name":"Button"},{"name":"Chip"},{"name":"SocialButton"},{"name":"StatusBadge"},{"name":"Amount"},{"name":"Avatar"},{"name":"Flag"},{"name":"Field"},{"name":"Group"},{"name":"ListRow"},{"name":"SectionHeader"},{"name":"ServiceTile"},{"name":"Segmented"},{"name":"Stepper"},{"name":"CurrencyPill"},{"name":"RateLine"},{"name":"PaymentMethodRow"},{"name":"OrderTimeline"},{"name":"StatTile"},{"name":"ProductCard"},{"name":"ExpertTile"},{"name":"ExpertService"},{"name":"StoreCard"},{"name":"ExpertCard"},{"name":"Media"},{"name":"Skeleton"},{"name":"EmptyState"},{"name":"Toast"},{"name":"RegionChip"},{"name":"LocationPill"},{"name":"Phone"},{"name":"Browser"},{"name":"Rail"},{"name":"Header"},{"name":"TabBar"},{"name":"StickyBar"},{"name":"Sheet"},{"name":"HeroCard"},{"name":"Keypad"},{"name":"Table"},{"name":"Drawer"}]} */
(function () {
  var React = window.React, h = React.createElement;
  var cx = function () { return Array.prototype.filter.call(arguments, Boolean).join(' '); };

  /* ---------- Icons (24px, 1.75 stroke, rounded) ---------- */
  var P = {
    home: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z',
    activity: 'M5 4h14v16l-3-2-2 2-2-2-2 2-2-2-3 2zM8.5 9h7M8.5 13h5',
    inbox: 'M4 13l2-7h12l2 7v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.5l1 2h5l1-2H20',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    x: 'M6 6l12 12M18 6 6 18',
    chevron: 'M9 5l7 7-7 7',
    back: 'M15 5l-7 7 7 7',
    down: 'M5 9l7 7 7-7',
    swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
    send: 'M4 12 20 4l-5 16-3.5-6.5z',
    food: 'M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 21V3c-2 1-3.5 4-3.5 8H17',
    bag: 'M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1',
    expert: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0M17 5.5l1.2 1.2L20.5 4',
    cart: 'M3 4h2.5l2 11h10l2-8H7M9.5 20h.01M17 20h.01',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.2a6.5 6.5 0 0 1 3 5.8',
    pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
    verified: 'M12 3l2.4 1.8 3-.2.9 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.9-3-.2L12 21l-2.4-1.8-3 .2-.9-2.9L3.3 14.7l1-2.8-1-2.8 2.4-1.8.9-2.9 3 .2zM8.5 12.2l2.4 2.4 4.6-4.8',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z',
    card: 'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h3',
    phone: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
    laptop: 'M5 5h14v10H5zM2 19h20',
    share: 'M15 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0M8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
    translate: 'M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6',
    gift: 'M4 11h16v9H4zM3 8h18v3H3zM12 8v12M12 8c-1-3-5-3.5-5-1s3 1 5 1zM12 8c1-3 5-3.5 5-1s-3 1-5 1z',
    chat: 'M4 5h16v11H9l-5 4z',
    support: 'M4 13v-1a8 8 0 0 1 16 0v1M4 13h3v5H5a1 1 0 0 1-1-1zM20 13h-3v5h2a1 1 0 0 0 1-1zM17 18c0 1.5-2 2.5-5 2.5',
    filter: 'M4 6h16M7 12h10M10 18h4',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z',
    camera: 'M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    box: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9',
    chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
    store: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M10 20v-5h4v5',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    dots: 'M5 12h.01M12 12h.01M19 12h.01',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    copy: 'M9 9h10v11H9zM5 15V4h10',
    upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7zM7 18a1.5 1.5 0 1 0 0-.01zM17 18a1.5 1.5 0 1 0 0-.01z',
    wallet: 'M4 7h14a2 2 0 0 1 2 2v9H6a2 2 0 0 1-2-2zM4 7V6a2 2 0 0 1 2-2h10M16 13.5h.01',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-4M14 18v2',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
    bolt: 'M13 3 5 13h6l-1 8 8-10h-6z',
    flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    ride: 'M3 17.5v-3.2a2 2 0 0 1 1.5-1.9l1.3-.4 1.6-2.7a2 2 0 0 1 1.7-1h5.3a2 2 0 0 1 1.6.8l2.2 2.9 1.4.4a2 2 0 0 1 1.4 1.9v3.2h-2M15 17.5H9M5 17.5H3M7 19.3a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 19.3a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM6 12h12M9 8.3V4h6v4.3',
    rental: 'M4 11 12 4.5l8 6.5v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM12 13.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8zM12 13.2v4M12 15.6h1.8',
    parcel: 'M3.5 9.5h11v9.8h-11zM7.3 9.5v3h3.4v-3M9 6.5v-3h7.5l4 4V17H17.5M16.5 3.5v4h4',
    umbrella: 'M12 3.5v1M3.5 12.5a8.5 8 0 0 1 17 0c-1.4-1.3-4.2-1.3-5.6 0-1.5-1.3-4.3-1.3-5.8 0-1.4-1.3-4.2-1.3-5.6 0zM12 11.6v6.9a2 2 0 0 0 4 0',
    mobile: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2',
    mountains: 'M2.5 19.5 9 8.5l3.7 6.2M10.8 19.5l4.9-7.6 5.8 7.6zM2.5 19.5h8.3M17.3 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7.2 11.6l1.8 1.2 1.6-1.4',
    giftpack: 'M4 13.5h16V20a.5.5 0 0 1-.5.5h-15A.5.5 0 0 1 4 20zM6.5 8h11v5.5h-11zM12 8v12.5M12 8C11 4.9 7.7 4 7.7 6.2 7.7 7.7 10 8 12 8zM12 8c1-3.1 4.3-4 4.3-1.8C16.3 7.7 14 8 12 8z'
  };
  function Icon(p) {
    var s = p.size || 24;
    return h('svg', { className: cx('cn-icon', p.className), width: s, height: s, viewBox: '0 0 24 24', fill: p.fill ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: p.stroke || 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: p.style }, h('path', { d: P[p.name] || P.info }));
  }

  /* ---------- Logo (real Ciuna mark and wordmark) ---------- */
  function Logo(p) {
    var hgt = p.height || 28, mark = p.mark;
    if (mark) return h('svg', { width: hgt, height: hgt * 1121 / 1074, viewBox: '0 0 1074 1121', 'aria-label': 'Ciuna' }, [[256, 302.5], [818, 302.5], [256, 864.5], [818, 864.5]].map(function (c, i) { return h('circle', { key: i, cx: c[0], cy: c[1], r: 256, fill: p.color || 'var(--brand)' }); }));
    return h('svg', { width: hgt * 4217 / 1167, height: hgt, viewBox: '0 0 4217 1167', fill: 'none', role: 'img', 'aria-label': 'Ciuna', style: { color: p.ink || 'var(--ink)', display: 'block' } },
      [[256, 302.5], [818, 302.5], [256, 864.5], [818, 864.5]].map(function (c, i) { return h('circle', { key: i, cx: c[0], cy: c[1], r: 256, fill: p.color || 'var(--brand)' }); }),
      h('path', { d: LOGO_D, fill: 'currentColor' }));
  }
  var LOGO_D = 'M1636 942.5C1570 942.5 1513.33 930.833 1466 907.5C1418.67 884.167 1380 853.833 1350 816.5C1320.67 779.167 1299 738.5 1285 694.5C1271 650.5 1264 608.167 1264 567.5V545.5C1264 500.167 1271 455.5 1285 411.5C1299.67 367.5 1322 327.5 1352 291.5C1382 255.5 1420 226.833 1466 205.5C1512.67 183.5 1567.67 172.5 1631 172.5C1697 172.5 1754.33 184.5 1803 208.5C1852.33 231.833 1891.67 265.167 1921 308.5C1950.33 351.167 1968 401.167 1974 458.5H1831C1825.67 425.167 1813.67 397.167 1795 374.5C1777 351.167 1754 333.833 1726 322.5C1698 310.5 1666.33 304.5 1631 304.5C1595 304.5 1563 310.833 1535 323.5C1507 335.5 1483.67 352.833 1465 375.5C1446.33 398.167 1432 424.833 1422 455.5C1412.67 486.167 1408 520.167 1408 557.5C1408 593.5 1412.67 626.833 1422 657.5C1432 688.167 1446.67 715.167 1466 738.5C1485.33 761.167 1509 778.833 1537 791.5C1565.67 804.167 1598.67 810.5 1636 810.5C1690.67 810.5 1736.67 797.167 1774 770.5C1812 743.167 1835 705.167 1843 656.5H1986C1979.33 708.5 1961.67 756.167 1933 799.5C1904.33 842.833 1865 877.5 1815 903.5C1765 929.5 1705.33 942.5 1636 942.5ZM2120.83 923.5V380.5H2259.83V923.5H2120.83ZM2044.83 484.5V380.5H2259.83V484.5H2044.83ZM2171.83 315.5C2144.49 315.5 2124.16 308.5 2110.83 294.5C2098.16 279.833 2091.83 261.833 2091.83 240.5C2091.83 217.833 2098.16 199.5 2110.83 185.5C2124.16 171.5 2144.49 164.5 2171.83 164.5C2199.16 164.5 2219.16 171.5 2231.83 185.5C2244.49 199.5 2250.83 217.833 2250.83 240.5C2250.83 261.833 2244.49 279.833 2231.83 294.5C2219.16 308.5 2199.16 315.5 2171.83 315.5ZM2605.02 940.5C2542.36 940.5 2493.69 919.833 2459.02 878.5C2425.02 837.167 2408.02 775.833 2408.02 694.5V379.5H2547.02V706.5C2547.02 739.833 2556.36 766.5 2575.02 786.5C2593.69 805.833 2619.02 815.5 2651.02 815.5C2683.02 815.5 2709.02 805.167 2729.02 784.5C2749.69 763.833 2760.02 735.833 2760.02 700.5V379.5H2899.02V923.5H2789.02V692.5H2800.02C2800.02 747.167 2793.02 792.833 2779.02 829.5C2765.02 866.167 2744.02 893.833 2716.02 912.5C2688.02 931.167 2653.02 940.5 2611.02 940.5H2605.02ZM3058.7 923.5V380.5H3168.7V613.5H3158.7C3158.7 558.167 3166.03 512.167 3180.7 475.5C3195.36 438.167 3217.03 410.167 3245.7 391.5C3275.03 372.833 3311.36 363.5 3354.7 363.5H3360.7C3425.36 363.5 3474.36 384.5 3507.7 426.5C3541.03 467.833 3557.7 529.833 3557.7 612.5V923.5H3418.7V600.5C3418.7 567.167 3409.03 540.167 3389.7 519.5C3371.03 498.833 3345.03 488.5 3311.7 488.5C3277.7 488.5 3250.03 499.167 3228.7 520.5C3208.03 541.167 3197.7 569.167 3197.7 604.5V923.5H3058.7ZM4036.13 923.5V762.5H4013.13V583.5C4013.13 552.167 4005.47 528.833 3990.13 513.5C3974.8 498.167 3951.13 490.5 3919.13 490.5C3902.47 490.5 3882.47 490.833 3859.13 491.5C3835.8 492.167 3812.13 493.167 3788.13 494.5C3764.8 495.167 3743.8 496.167 3725.13 497.5V379.5C3740.47 378.167 3757.8 376.833 3777.13 375.5C3796.47 374.167 3816.13 373.5 3836.13 373.5C3856.8 372.833 3876.13 372.5 3894.13 372.5C3950.13 372.5 3996.47 379.833 4033.13 394.5C4070.47 409.167 4098.47 432.167 4117.13 463.5C4136.47 494.833 4146.13 535.833 4146.13 586.5V923.5H4036.13ZM3861.13 937.5C3821.8 937.5 3787.13 930.5 3757.13 916.5C3727.8 902.5 3704.8 882.5 3688.13 856.5C3672.13 830.5 3664.13 799.167 3664.13 762.5C3664.13 722.5 3673.8 689.833 3693.13 664.5C3713.13 639.167 3740.8 620.167 3776.13 607.5C3812.13 594.833 3854.13 588.5 3902.13 588.5H4028.13V671.5H3900.13C3868.13 671.5 3843.47 679.5 3826.13 695.5C3809.47 710.833 3801.13 730.833 3801.13 755.5C3801.13 780.167 3809.47 800.167 3826.13 815.5C3843.47 830.833 3868.13 838.5 3900.13 838.5C3919.47 838.5 3937.13 835.167 3953.13 828.5C3969.8 821.167 3983.47 809.167 3994.13 792.5C4005.47 775.167 4011.8 751.833 4013.13 722.5L4047.13 761.5C4043.8 799.5 4034.47 831.5 4019.13 857.5C4004.47 883.5 3983.8 903.5 3957.13 917.5C3931.13 930.833 3899.13 937.5 3861.13 937.5Z';

  /* ---------- Actions ---------- */
  function Button(p) {
    var v = p.variant || 'primary', sz = p.size || 'md';
    return h('button', { type: 'button', disabled: p.disabled, onClick: p.onClick, className: cx('cn-btn', 'cn-btn-' + v, 'cn-btn-' + sz, p.block && 'cn-block', p.className), style: p.style },
      p.icon && h(Icon, { name: p.icon, size: sz === 'sm' ? 18 : 20 }), p.children, p.iconAfter && h(Icon, { name: p.iconAfter, size: 18 }));
  }
  function Chip(p) {
    return h('button', { type: 'button', className: cx('cn-chip', p.selected && 'is-selected', p.className), onClick: p.onClick }, p.icon && h(Icon, { name: p.icon, size: 16 }), p.flag && h(Flag, { code: p.flag, size: 18 }), p.children, p.count != null && h('span', { className: 'cn-chip-count' }, p.count));
  }
  var STATUS = {
    success: ['check', 'success'], warning: ['clock', 'warning'], destructive: ['x', 'destructive'], neutral: ['minus', 'neutral']
  };
  var STATUS_TONE = { completed: 'success', paid: 'success', live: 'success', verified: 'success', delivered: 'success', pending: 'warning', preparing: 'warning', 'in review': 'warning', awaiting: 'warning', processing: 'warning', ready: 'warning', failed: 'destructive', rejected: 'destructive', overdue: 'destructive', draft: 'neutral', paused: 'neutral', cancelled: 'neutral', refunded: 'neutral' };
  function StatusBadge(p) {
    var tone = p.tone || STATUS_TONE[String(p.children || p.label).toLowerCase()] || 'neutral';
    return h('span', { className: cx('cn-badge', 'cn-badge-' + tone, p.plain && 'is-plain') }, !p.plain && h(Icon, { name: STATUS[tone][0], size: 12, stroke: 2.5 }), p.children || p.label);
  }

  /* ---------- Money ---------- */
  var CUR = { RUB: { s: '₽', d: 2, side: 'after' }, USD: { s: '$', d: 2 }, EUR: { s: '€', d: 2 }, KZT: { s: '₸', d: 0, side: 'after' }, UZS: { s: 'soʻm', d: 0, side: 'after' }, NGN: { s: '₦', d: 2 }, GHS: { s: '₵', d: 2 }, CNY: { s: '¥', d: 2 }, AED: { s: 'AED', d: 2, sp: 1 } };
  function fmt(v, cur, o) {
    o = o || {}; var c = CUR[cur] || { s: cur, d: 2 }, neg = v < 0, a = Math.abs(v), loc = o.locale || 'en';
    var whole = Math.round(a * 100) % 100 === 0;
    var dec = o.cents === true ? c.d : (c.d === 0 || (whole && o.cents !== 'always') ? 0 : c.d);
    var ru = loc === 'ru' || loc === 'kk' || loc === 'uz' || loc === 'fr';
    var n = a.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ru ? ' ' : ',');
    if (ru && dec) n = n.replace('.', ',');
    var t = ru ? (n + ' ' + c.s) : (c.sp ? c.s + ' ' + n : c.s + n);
    return (neg ? '−' : '') + t;
  }
  function Amount(p) {
    var t = fmt(p.value, p.currency || 'RUB', p);
    return h('span', { className: cx('cn-amount', p.size && 'cn-amount-' + p.size, p.tone && 'cn-tone-' + p.tone, p.className) }, t);
  }

  /* ---------- Identity & media ---------- */
  var HUES = ['#FFE3D1', '#E3EDFF', '#E4F4E9', '#EFE7FF', '#FFE3EA', '#DCF3F0'];
  function SocialButton(p) {
    var g = p.provider === 'google';
    var mark = g
      ? h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { fill: '#4285F4', d: 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z' }), h('path', { fill: '#34A853', d: 'M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z' }), h('path', { fill: '#FBBC05', d: 'M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z' }), h('path', { fill: '#EA4335', d: 'M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z' }))
      : h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { fill: 'currentColor', d: 'M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z' }));
    return h('button', { type: 'button', className: cx('cn-social', g ? 'is-google' : 'is-apple', p.className) }, mark, p.children || (g ? 'Continue with Google' : 'Continue with Apple'));
  }
  function Avatar(p) {
    var n = p.name || '?', i = (n.charCodeAt(0) + n.length) % HUES.length, s = p.size || 40;
    var init = n.split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    return h('span', { className: cx('cn-avatar', p.square && 'is-square'), style: { width: s, height: s, fontSize: s * 0.38, background: HUES[i] } }, init, p.verified && h('span', { className: 'cn-avatar-v' }, h(Icon, { name: 'check', size: 10, stroke: 3 })));
  }
  var FLAGS = {
    RU: 'linear-gradient(#fff 33%,#2A52BE 33% 66%,#D52B1E 66%)', NG: 'linear-gradient(90deg,#128807 33%,#fff 33% 66%,#128807 66%)', GH: 'linear-gradient(#CE1126 33%,#FCD116 33% 66%,#006B3F 66%)',
    KZ: 'radial-gradient(circle at 50% 50%,#FEC50C 0 22%,transparent 23%),#00AFCA', UZ: 'linear-gradient(#1EB53A 0 30%,#fff 30% 36%,#CE1126 36% 40%,#fff 40% 46%,#0099B5 46% 100%)',
    CN: 'radial-gradient(circle at 25% 30%,#FFDE00 0 14%,transparent 15%),#DE2910', EU: 'radial-gradient(circle at 50% 50%,transparent 0 30%,#FFCC00 31% 38%,transparent 39%),#003399', US: 'linear-gradient(135deg,#3C3B6E 0 38%,transparent 38%),repeating-linear-gradient(#B22234 0 2px,#fff 2px 4px)',
    AE: 'linear-gradient(90deg,#CE1126 0 26%,transparent 26%),linear-gradient(#00732F 33%,#fff 33% 66%,#000 66%)', TR: 'radial-gradient(circle at 42% 50%,#fff 0 20%,transparent 21%),#E30A17'
  };
  function Flag(p) { var s = p.size || 24; return h('span', { className: 'cn-flag', style: { width: s, height: s, background: FLAGS[p.code] || 'var(--plate-quiet)' }, 'aria-label': p.code }); }
  function Media(p) {
    var line = p.line || 'food';
    return h('div', { className: cx('cn-media', p.className), style: Object.assign({ background: 'var(--line-' + line + ')', color: 'var(--line-' + line + '-text)', aspectRatio: p.ratio || '4/3' }, p.style) }, h(Icon, { name: p.icon || ({ food: 'food', mart: 'bag', send: 'send', experts: 'expert' }[line] || 'box'), size: p.glyph || 32, stroke: 1.5 }), p.children);
  }

  /* ---------- Forms ---------- */
  function Field(p) {
    return h('label', { className: cx('cn-field', p.error && 'has-error', p.className), style: p.style },
      p.label && h('span', { className: 'cn-field-label' }, p.label),
      h('span', { className: 'cn-field-box' }, p.flag ? h(Flag, { code: p.flag, size: 22 }) : p.icon && h(Icon, { name: p.icon, size: 20 }), p.prefix && h('span', { className: 'cn-field-affix' }, p.prefix),
        h('input', { className: 'cn-field-input', defaultValue: p.value, placeholder: p.placeholder, readOnly: p.readOnly, inputMode: p.inputMode }), p.suffix),
      p.error ? h('span', { className: 'cn-field-msg is-error' }, h(Icon, { name: 'info', size: 14 }), p.error) : p.hint && h('span', { className: 'cn-field-msg' }, p.hint));
  }
  function Segmented(p) {
    return h('div', { className: cx('cn-seg', p.className), role: 'tablist' }, p.items.map(function (it, i) { var on = it === p.value || it.value === p.value; return h('button', { key: i, type: 'button', className: cx('cn-seg-i', on && 'is-on'), role: 'tab', 'aria-selected': on }, it.label || it); }));
  }
  function Stepper(p) {
    var v = p.value == null ? 1 : p.value;
    return h('span', { className: cx('cn-stepper', p.small && 'is-small') }, h('button', { type: 'button', 'aria-label': 'Remove one' }, h(Icon, { name: v <= 1 ? 'x' : 'minus', size: 16 })), h('b', null, v), h('button', { type: 'button', 'aria-label': 'Add one' }, h(Icon, { name: 'plus', size: 16 })));
  }

  /* ---------- Lists ---------- */
  function Group(p) {
    return h('section', { className: cx('cn-group', p.className), style: p.style }, p.title && h('h3', { className: 'cn-group-title' }, p.title), h('div', { className: 'cn-group-box' }, p.children), p.footer && h('p', { className: 'cn-group-foot' }, p.footer));
  }
  function ListRow(p) {
    var lead = p.lead || (p.flag && h(Flag, { code: p.flag, size: 32 })) || (p.icon && h('span', { className: cx('cn-row-icon', p.line && 'line-' + p.line), style: p.line ? { background: 'var(--line-' + p.line + ')', color: 'var(--line-' + p.line + '-text)' } : null }, h(Icon, { name: p.icon, size: 20 })));
    return h('div', { className: cx('cn-row', p.onClick || p.chevron !== false ? 'is-tap' : '', p.className), style: p.style },
      lead, h('div', { className: 'cn-row-main' }, h('div', { className: cx('cn-row-title', p.danger && 'is-danger') }, p.title), p.meta && h('div', { className: 'cn-row-meta' }, p.meta)),
      (p.value || p.badge) && h('div', { className: 'cn-row-end' }, p.value && h('div', { className: 'cn-row-value' }, p.value), p.badge), p.trail, p.chevron !== false && !p.trail && !p.noChevron && h(Icon, { name: 'chevron', size: 18, className: 'cn-chev' }));
  }
  function SectionHeader(p) { return h('div', { className: 'cn-sh' }, h('h2', null, p.title), p.action && h('a', { href: '#' }, p.action)); }

  /* ---------- Home tile ---------- */
  function ServiceTile(p) {
    var line = p.line || 'food';
    return h('div', { className: cx('cn-tile', 'is-tap', p.soon && 'is-soon') },
      h('span', { className: 'cn-tile-art', style: { background: 'var(--line-' + line + ')', color: 'var(--line-' + line + '-text)' } }, h(Icon, { name: p.icon, size: 30, stroke: 1.6 })),
      h('div', { className: 'cn-tile-t' }, p.title), h('div', { className: 'cn-tile-s' }, p.sub), p.soon && h('span', { className: 'cn-tile-soon' }, p.soon));
  }

  /* ---------- Send ---------- */
  function CurrencyPill(p) { return h('button', { type: 'button', className: 'cn-curpill', style: p.style }, h(Flag, { code: p.flag, size: 22 }), h('b', null, p.code), !p.noChevron && h(Icon, { name: 'down', size: 16 })); }
  function RateLine(p) {
    return h('div', { className: 'cn-rate' }, h('span', { className: 'cn-rate-dot' }), h('span', null, p.children), p.hold && h('span', { className: 'cn-rate-hold' }, p.hold));
  }
  function PaymentMethodRow(p) {
    return h('div', { className: cx('cn-pay', p.selected && 'is-selected'), role: 'radio', 'aria-checked': !!p.selected }, p.flag ? h(Flag, { code: p.flag, size: 32 }) : p.logo ? h('span', { className: 'cn-pay-ic', style: { background: '#fff', overflow: 'hidden', padding: 0 } }, p.logo) : h('span', { className: 'cn-pay-ic' }, h(Icon, { name: p.icon || 'card', size: 22 })), h('div', { className: 'cn-row-main' }, h('div', { className: 'cn-row-title' }, p.title), p.meta && h('div', { className: 'cn-row-meta' }, p.meta)), p.fee && h('span', { className: 'cn-row-meta' }, p.fee), h('span', { className: 'cn-radio' }, p.selected && h(Icon, { name: 'check', size: 14, stroke: 3 })));
  }
  function OrderTimeline(p) {
    return h('ol', { className: cx('cn-tl', p.compact && 'is-compact') }, p.steps.map(function (s, i) { var st = s.state || 'todo'; return h('li', { key: i, className: 'is-' + st }, h('span', { className: 'cn-tl-dot' }, st === 'done' && h(Icon, { name: 'check', size: 12, stroke: 3 })), h('div', null, h('b', null, s.title), s.meta && h('small', null, s.meta))); }));
  }

  /* ---------- Cards ---------- */
  function StatTile(p) { return h('div', { className: cx('cn-stat', p.alert && 'is-alert') }, h('div', { className: 'cn-stat-l' }, p.label), h('div', { className: 'cn-stat-v' }, p.value), p.delta && h('div', { className: cx('cn-stat-d', p.down && 'is-down') }, p.delta)); }
  function ProductCard(p) {
    return h('article', { className: 'cn-pcard' }, h('div', { className: 'cn-pcard-m' }, h(Media, { line: p.line || 'mart', icon: p.icon, ratio: '4/3', className: 'is-fill' }), h('button', { type: 'button', className: cx('cn-fab', p.qty && 'is-on'), 'aria-label': 'Add' }, p.qty ? [h(Icon, { key: 'm', name: 'minus', size: 16, stroke: 2.6 }), h('b', { key: 'q', className: 'cn-qty' }, p.qty), h(Icon, { key: 'p', name: 'plus', size: 16, stroke: 2.6 })] : h(Icon, { name: 'plus', size: 16, stroke: 2.4 }))),
      h('div', { className: 'cn-pcard-p' }, h(Amount, { value: p.price, currency: p.currency || 'RUB', size: 'md' }), p.was && h('s', null, fmt(p.was, p.currency || 'RUB'))), h('div', { className: 'cn-pcard-t' }, p.title), h('div', { className: 'cn-pcard-v' }, h(Avatar, { name: p.vendor || '?', size: 20 }), h('span', null, p.vendor), p.verified !== false && h(Icon, { name: 'verified', size: 14, className: 'cn-ver' })));
  }
  function ExpertTile(p) {
    var n = p.name || '?', i = (n.charCodeAt(0) + n.length) % HUES.length;
    var init = n.split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    return h('article', { className: 'cn-pcard cn-xtile' }, h('div', { className: 'cn-pcard-m' }, h('div', { className: 'cn-xtile-m', style: { background: 'var(--line-experts)', color: 'var(--line-experts-text)' } }, init), h('button', { type: 'button', className: 'cn-fab is-heart', 'aria-label': 'Save' }, h(Icon, { name: 'heart', size: 16 }))),
      h('div', { className: 'cn-xtile-b' }, h('div', { className: 'cn-row-title' }, p.name, p.verified !== false && h(Icon, { name: 'verified', size: 14, className: 'cn-ver' })), h('div', { className: 'cn-row-meta cn-xtile-r' }, p.role), h('div', { className: 'cn-xtile-p' }, p.from)));
  }
  function ExpertService(p) {
    return h('article', { className: 'cn-pcard' }, h('div', { className: 'cn-pcard-m' }, h(Media, { line: 'experts', icon: p.icon || 'expert', ratio: '4/3', className: 'is-fill', glyph: 56 }), h('div', { className: 'cn-tags' }, p.minutes && h('span', null, h(Icon, { name: 'clock', size: 11 }), ' ', p.minutes + ' min'), p.where && h('span', null, p.where))),
      h('div', { className: 'cn-pcard-p' }, h(Amount, { value: p.price, currency: p.currency || 'RUB', size: 'md' })), h('div', { className: 'cn-pcard-t' }, p.title), h('div', { className: 'cn-pcard-v' }, h(Avatar, { name: p.expert || '?', size: 20 }), h('span', null, p.expert), p.verified !== false && h(Icon, { name: 'verified', size: 14, className: 'cn-ver' })),
      h('div', { style: { padding: '8px 12px 12px', marginTop: 'auto' } }, h('button', { type: 'button', className: 'cn-btn cn-btn-sm cn-block', style: { background: 'var(--primary-tint)', color: 'var(--primary-text)' } }, p.quote ? 'Ask price' : 'Book')));
  }
  function StoreCard(p) {
    var c = p.compact;
    return h('article', { className: cx('cn-scard', c && 'is-compact') }, h('div', { className: 'cn-scard-m' }, h(Media, { line: p.line || 'food', icon: p.icon, ratio: c ? '4/3' : '2/1', className: 'is-fill', glyph: c ? 28 : 32 }), p.promo && h('span', { className: 'cn-promo' }, p.promo), !c && h('span', { className: 'cn-scard-logo' }, h(Avatar, { name: p.name, size: 40, square: true })), c && h('button', { type: 'button', className: 'cn-fab is-heart', 'aria-label': 'Save' }, h(Icon, { name: 'heart', size: 16 })), p.eta && h('span', { className: 'cn-eta' }, p.eta)),
      h('div', { className: 'cn-scard-b' }, h('div', { className: 'cn-row-title' }, p.name, p.verified && h(Icon, { name: 'verified', size: 16, className: 'cn-ver' })), h('div', { className: 'cn-row-meta' }, h(Icon, { name: 'star', size: 12, fill: 1, style: { color: 'var(--warning)' } }), ' ', p.meta), p.sub && h('div', { className: 'cn-row-meta' }, p.sub)));
  }
  function ExpertCard(p) {
    return h('article', { className: 'cn-ecard' }, h(Avatar, { name: p.name, size: 56, verified: p.verified }), h('div', { className: 'cn-row-main' }, h('div', { className: 'cn-row-title' }, p.name), h('div', { className: 'cn-row-meta' }, p.role), h('div', { className: 'cn-row-meta' }, h(Icon, { name: 'star', size: 12, fill: 1, style: { color: 'var(--warning)' } }), ' ', p.meta)), p.next && h(StatusBadge, { tone: 'success', plain: true }, p.next));
  }
  function HeroCard(p) {
    return h('div', { className: cx('cn-hero', p.className), style: p.style }, p.eyebrow && h('div', { className: 'cn-hero-e' }, p.eyebrow), p.children);
  }

  /* ---------- Feedback ---------- */
  function Skeleton(p) { return h('span', { className: cx('cn-skel', p.round && 'is-round'), style: { width: p.w || '100%', height: p.h || 14 } }); }
  function EmptyState(p) {
    return h('div', { className: 'cn-empty' }, h('span', { className: 'cn-empty-art' }, h(Icon, { name: p.icon || 'box', size: 32, stroke: 1.5 })), h('h3', null, p.title), h('p', null, p.children), p.action && h(Button, { variant: 'secondary', size: 'sm' }, p.action));
  }
  function Toast(p) { return h('div', { className: cx('cn-toast', 'is-' + (p.tone || 'neutral')) }, h(Icon, { name: p.tone === 'danger' ? 'info' : 'check', size: 18, stroke: 2.2 }), h('span', null, p.children), p.action && h('b', null, p.action)); }
  function LocationPill(p) {
    return h('button', { type: 'button', className: 'cn-locpill', 'aria-label': 'Location: ' + (p.city || 'All areas') }, h(Icon, { name: 'pin', size: 16, stroke: 2.2 }), h('span', null, p.city || 'Location'), h(Icon, { name: 'down', size: 14, stroke: 2.4, className: 'cn-chev' }));
  }
  function CommunityPill(p) {
    return h('button', { type: 'button', className: 'cn-locpill', 'aria-label': 'Community: ' + (p.name || 'All communities') }, h(Icon, { name: 'users', size: 16, stroke: 2.2 }), h('span', null, p.name || 'Community'), h(Icon, { name: 'down', size: 14, stroke: 2.4, className: 'cn-chev' }));
  }
  function RegionChip(p) { return h('button', { type: 'button', className: 'cn-region' }, h(Flag, { code: p.flag, size: 18 }), h('span', null, p.children), h(Icon, { name: 'down', size: 14 })); }

  /* ---------- Chrome ---------- */
  function Phone(p) {
    if (p.web) return h('figure', { className: 'cn-phonewrap' }, h('div', { className: cx('cn-phone is-web', p.className), style: p.style }, h('div', { className: 'cn-bar' }, h('i'), h('i'), h('i'), h('span', { className: 'cn-url' }, h(Icon, { name: 'lock', size: 12 }), p.url || 'seller.ciuna.com')), p.children), p.caption && h('figcaption', null, p.caption));
    return h('figure', { className: 'cn-phonewrap' }, h('div', { className: cx('cn-phone', p.className), style: p.style },
      h('div', { className: 'cn-status' }, h('b', null, '9:41'), h('span', { className: 'cn-status-r' }, h('i'), h('i'), h('i'), h('em'))), p.children, h('div', { className: 'cn-homebar' })),
      p.caption && h('figcaption', null, p.caption));
  }
  function Browser(p) {
    return h('figure', { className: 'cn-phonewrap' }, h('div', { className: 'cn-browser', style: { width: p.width, height: p.height } }, h('div', { className: 'cn-bar' }, h('i'), h('i'), h('i'), h('span', { className: 'cn-url' }, h(Icon, { name: 'lock', size: 12 }), p.url || 'seller.ciuna.com')), h('div', { className: 'cn-browser-body' }, p.children)), p.caption && h('figcaption', null, p.caption));
  }
  function Rail(p) {
    return h('nav', { className: 'cn-rail' }, h(Logo, { mark: true, height: 26 }), (p.items || []).map(function (x, i) { return h('a', { key: i, href: '#', title: x[1], className: i === p.active ? 'is-on' : '' }, h(Icon, { name: x[0], size: 22 })); }));
  }
  function Header(p) {
    var inline = p.large && !p.back;
    return h('header', { className: cx('cn-header', p.large && 'is-large', p.overlay && 'is-overlay') },
      h('div', { className: 'cn-header-row', style: inline ? { minHeight: 56, marginTop: 4 } : null }, p.back ? h('button', { type: 'button', className: 'cn-iconbtn', 'aria-label': 'Back' }, h(Icon, { name: 'back', size: 22 })) : p.logo ? h(Logo, { height: 24 }) : null, inline && h('h1', { className: 'cn-large', style: { flex: 1, padding: 0 } }, p.title), !p.large && p.title && h('div', { className: 'cn-header-t' }, p.title), h('div', { className: 'cn-header-end' }, p.end)),
      p.large && !inline && h('h1', { className: 'cn-large' }, p.title), p.sub && h('p', { className: 'cn-header-sub' }, p.sub));
  }
  function TabBar(p) {
    var items = p.items || [['home', 'Home'], ['activity', 'Activity'], ['inbox', 'Inbox'], ['user', 'Account']];
    return h('nav', { className: 'cn-tabs' }, items.map(function (it, i) { var on = (p.active || 0) === i; return h('a', { key: i, href: '#', className: cx(on && 'is-on'), 'aria-current': on ? 'page' : undefined }, h('span', { className: 'cn-tab-ic' }, h(Icon, { name: it[0], size: 24, stroke: on ? 2 : 1.75 }), it[2] && h('i', { className: 'cn-dot' }, it[2])), h('span', null, it[1])); }));
  }
  function StickyBar(p) {
    return h('div', { className: cx('cn-sticky', p.floating && 'is-floating') }, p.note && h('div', { className: 'cn-sticky-note' }, p.note), h('div', { className: 'cn-sticky-row' }, p.lead, p.children));
  }
  function Sheet(p) {
    return h('div', { className: 'cn-sheetwrap' }, h('div', { className: 'cn-scrim' }), h('div', { className: 'cn-sheet', style: p.style }, h('span', { className: 'cn-grab' }), p.title && h('div', { className: 'cn-sheet-h' }, h('h2', null, p.title), h('button', { type: 'button', className: 'cn-iconbtn is-small', 'aria-label': 'Close' }, h(Icon, { name: 'x', size: 18 }))), h('div', { className: 'cn-sheet-b' }, p.children)));
  }
  function Keypad(p) {
    var k = ['1', '2', '3', '4', '5', '6', '7', '8', '9', p.bio ? 'bio' : '', '0', 'del'];
    return h('div', { className: 'cn-keypad' }, k.map(function (x, i) { return h('button', { key: i, type: 'button', disabled: !x, className: cx(x === 'del' || x === 'bio' ? 'is-fn' : '') }, x === 'del' ? h(Icon, { name: 'back', size: 22 }) : x === 'bio' ? h(Icon, { name: 'user', size: 22 }) : x); }));
  }
  function Table(p) {
    return h('div', { className: cx('cn-table', p.className) }, h('table', null, h('thead', null, h('tr', null, p.cols.map(function (c, i) { return h('th', { key: i, className: c.num ? 'is-num' : '' }, c.label); }))),
      h('tbody', null, p.rows.map(function (r, i) { return h('tr', { key: i, className: i === p.active ? 'is-active' : '' }, p.cols.map(function (c, j) { return h('td', { key: j, className: c.num ? 'is-num' : '' }, r[c.key]); })); }))));
  }

  /* A record opened from a table row: slides in from the right over the page, which stays dimmed behind it. */
  function Drawer(p) {
    return h(React.Fragment, null, h('div', { className: 'cn-scrim' }), h('aside', { className: cx('cn-drawer', p.className), style: p.style, role: 'dialog', 'aria-label': p.label || 'Details' },
      h('div', { className: 'cn-drawer-head' }, h('button', { className: 'cn-iconbtn', 'aria-label': 'Close' }, h(Icon, { name: 'x', size: 18 }))), p.children));
  }
  window.Ciuna = { iconNames: Object.keys(P), Icon: Icon, Logo: Logo, Button: Button, Chip: Chip, SocialButton: SocialButton, StatusBadge: StatusBadge, Amount: Amount, fmt: fmt, Avatar: Avatar, Flag: Flag, Field: Field, Group: Group, ListRow: ListRow, SectionHeader: SectionHeader, ServiceTile: ServiceTile, Segmented: Segmented, Stepper: Stepper, CurrencyPill: CurrencyPill, RateLine: RateLine, PaymentMethodRow: PaymentMethodRow, OrderTimeline: OrderTimeline, StatTile: StatTile, ProductCard: ProductCard, ExpertTile: ExpertTile, ExpertService: ExpertService, StoreCard: StoreCard, ExpertCard: ExpertCard, Media: Media, Skeleton: Skeleton, EmptyState: EmptyState, Toast: Toast, RegionChip: RegionChip, LocationPill: LocationPill, CommunityPill: CommunityPill, Phone: Phone, Browser: Browser, Rail: Rail, Header: Header, TabBar: TabBar, StickyBar: StickyBar, Sheet: Sheet, Drawer: Drawer, HeroCard: HeroCard, Keypad: Keypad, Table: Table };
})();
