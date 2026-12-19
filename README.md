# Replicator Command v1.32 — playtest candidate

A mobile-first, physical-board companion for the solo Replicator faction in Space Empires 4X. This is a fan-maintained assistant, not the board game itself. It retains the existing navy/green palette and local campaign storage.

## Start
Extract the ZIP and open `index.html`. For PWA installation and service-worker caching, serve over localhost or HTTPS. Resume a browser's previous campaign if local storage is available. For old v1.21 or v1.3 campaigns, verify Hull, RP and CP totals against your board and reconcile previously earned encounter boxes without awarding RP again. The old v1.3 logic could incorrectly mark ordinary ship boxes after advanced encounters or award only one Titan box; historical totals are retained and must be reconciled manually.

## Play
- A round comprises three physical player turns and the Economic Phase. No turn number is tracked within the round. When a new player turn begins, tap the pending-research banner to activate research and specialist improvements.
- Live Hull Spaces includes ordinary hulls (revealed or unrevealed), explorers (2 each) and flagship (3). Converting ordinary hulls never changes this total; losing a ship or colonizing does. Use the three +/- controls for corrections; Hull adjustment changes ordinary hulls, not named special ships.
- Prepare enemy fleet: enter the local unrevealed hull count, face-up units only if any, and relevant threat toggles. The app rolls the specialist tables, allocates hulls in order, then builds the highest research types that fit. It retains the fleet until you record the battle result or cancel. Enter lost ships by type; research is awarded from encounters, not destruction (unless a specific rule requires a destruction).
- Movement and missions use current board facts, not a digital hex map. Compare combined reachable combat hulls, apply the diagrams and verify physical routes. Register missions, complete them when resolved, and use the Colony command to confirm colonization.
- Use Research & salvage for Space Wrecks, minerals, colony bombardment encounters, Alien Tech card CP and explorer returns. Record a single physical event once.
- Finish the round through Economy; verify production, select the correct colony for depletion if required, and confirm growth. If the human pays for initiative, select that in the review.

## Rules and validation
Authoritative supplied references: Master Rule Book v1.3 (October 2021) and Master Scenario Book Vol. 1 (January 2022), section 7. The uploaded scenario book takes precedence over later GMT rules where they differ (notably normal difficulty). The supplied original GMT Replicator Production Sheet (2018) is authoritative for all ship values and all 22 encounter boxes. These have been cross-checked in v1.31. Ordinary and advanced ship rows are independent, Titans fill two boxes, and only the specific listed encounter categories are eligible. See AUDIT.md.

`node test-all.js` runs the regression suite. `node test-browser.js` is an optional browser integration test requiring Playwright and Chromium; use CHROME_PATH to point to an installed executable. The execution environment's Chromium binary is unavailable, so this browser test was not completed. This is not a fully certified mobile release.

The app does not manage the physical map, individual combat rolls, ship movement, or hidden information. It is a decision and bookkeeping companion.

## v1.32 update
The Movement Assistant shows only the current Move technology, with a colour-coded hex strip and exact movement allowance for each of the three player turns. It updates when the campaign renders, including after a technology increase or save restoration. No player-turn tracking is added.
