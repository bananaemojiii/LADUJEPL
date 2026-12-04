---
tags: [laduje, partners, finance]
updated: 2026-12-03
---
# Partners and CFO model

Stored in the `partners` table (Railway Postgres), edited in `/admin/partnerzy.html`. All figures are **assumptions**, not deals.

| Partner | Revenue / mo | Chance | Months to sign | Effort | Fit | Model |
|---|---|---|---|---|---|---|
| GreenWay Polska | 1,500 zł | 35% | 2 | 2 | 5 | Station sponsoring + subscription commission (grows with traffic) |
| ORLEN Charge | 3,000 zł | 15% | 5 | 4 | 4 | Fixed monthly sponsoring |
| Enelion | 1,000 zł | 30% | 2 | 2 | 4 | Commission per wallbox lead/sale (grows with traffic) |
| Ekoenergetyka | 800 zł | 10% | 6 | 3 | 2 | B2B leads / sponsored content |
| AB S.A. | 200 zł | 5% | 3 | 5 | 1 | Margin on sales (needs stock) |
| G.R. Group | 200 zł | 5% | 3 | 5 | 1 | Margin on sales (needs stock) |

Revenue per month is at ~3,000 visits/month (≈100/day).

## CFO verdict
1. **GreenWay first** (~5,250 zł risk-adjusted over 12 months)
2. **Enelion next** (~3,000 zł, low effort) — add the wallbox button
3. **Orlen later** (~3,150 zł, slow procurement) — come back with 3 months of traffic data
4. Skip Ekoenergetyka (drivers aren't their buyers), AB S.A. and G.R. Group (phone chargers; suppliers, not payers)

Total ~12k zł/yr at 100 visits/day: **traffic growth matters most.**

## Monte Carlo race (tracker app)
2,000 simulated years. Each partner signs with its chance, at its month ±1–2, revenue ×0.6–1.4; traffic grows from 3,000 to ~7,500–70,000 visits/month; traffic-based deals scale with (visits/3000)^0.8.
One run: P10 0 zł · median ~24,000 zł · P90 ~78,000 zł · 33% of years with no partner at all.
Shown as 12 EV makes racing an oval (each car = one simulated year, worst → best); partners are billboards that light up when they sign in the leader's year.
