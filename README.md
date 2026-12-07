Replicator Command
A mobile-first solo-play assistant for the Standard Replicator
scenario (7.13R) in Space Empires 4X.
Replicator Command supports a player running the Replicators as an
automated opponent. It helps organise the Replicator campaign, generate
movement priorities, manage campaign resources and colonies, record
fleets, and keep an auditable history of events and dice rolls.
The physical board remains the source of truth for map positions and
counter placement. The player moves the physical pieces and resolves
space combat, bombardment and colonisation. Replicator Command provides
decision support and campaign bookkeeping; it is not a digital
implementation of the full board game.
> **Unofficial fan-made project.** Replicator Command is not affiliated
> with, endorsed by, or an official product of GMT Games or the
> designers of *Space Empires 4X*. The board game and its rules remain
> necessary to play.
Contents
Features
How a campaign works
Colony management
What remains player-managed
Starting, resuming and saving a
campaign
Run locally
Deploy with GitHub Pages
Install as a Progressive Web
App
Project structure
Testing and validation
AI-assisted development
Limitations and notes
Features
Campaign setup and state
Scenario setup with difficulty selection and starting options.
Campaign dashboard showing the current turn and key Replicator
resources.
Tracking for Command Points (CP), Hull Points, Research Points (RP),
technology and other campaign conditions.
Fleet register, special-mission register and campaign notes.
Campaign event history.
Replicator decision support
Movement-order generation based on the selected movement situation
and the information entered by the player.
Prompts for exploration, Fleet movement, non-Fleet ships and Hulls,
and special missions.
Guidance for Replicator Hull conversion before combat, including the
relevant die rolls.
Economic Phase controls to process the end of a turn and advance the
campaign.
The app does not determine physical routes or inspect the board. The
player supplies the relevant situation and applies the resulting
instructions to the physical game.
Colony register
The Replicator Homeworld is recorded as the permanent Full Homeworld
Colony.
Newly added Replicator Colonies begin on the Colony Start side.
Colony growth is handled in the sequence Start → 1 Colony → 3
Colony → Full at Economic Phase ends, after player confirmation.
Blockaded Replicator Colonies continue to grow.
From Economic Phase 10 onward, the depletion procedure prompts the
player to identify the physically closest eligible Colony. Full
non-Homeworld Colonies receive priority; the Homeworld is protected.
The player updates the register when a Colony is destroyed or
otherwise needs to be removed.
Logs and records
Event log for important campaign actions.
Dice-roll history showing the turn, purpose, die type, result and
timestamp.
Dice-roll history can be exported as a CSV file.
How a campaign works
A typical turn follows the board game's procedures:
Review the campaign state. Check resources, technology,
exploration status, Fleets, Colonies and outstanding prompts.
Work through movement. Select the relevant movement situation
and generate Replicator instructions. Apply the instructions to the
physical board and complete the movement procedure in accordance
with the rulebook.
Resolve encounters on the table. The player manages physical
movement, combat, bombardment and colonisation. Use the app's Hull
Conversion function where required before combat.
Process the Economic Phase. Use the Economy control to review
and process the end-of-turn actions. Confirm Colony growth or
depletion when prompted.
Continue to the next turn. The app updates the campaign state
and saves the campaign in the browser.
The app is an assistant, not an autonomous opponent that observes the
board. Accurate decisions depend on the player entering the correct
situation and applying the physical game rules.
Colony management
Colony tracking is designed around the Replicator Colony procedure:
Start a new Replicator Colony in the register when the physical game
establishes it.
A new Colony starts at Colony Start, not at Full.
At the end of each Economic Phase, confirm the growth prompt and
update the Colony's stage.
A blockade does not prevent Replicator Colony growth.
During Economic Phase 10 and later, follow the depletion prompt and
select the eligible Colony that is physically closest according to
the board state. The app can prioritise eligible Full Colonies in
its register, but it cannot calculate physical distance.
Keep the register aligned with the physical board if Colonies are
bombarded, destroyed, or re-established.
The Homeworld is treated separately and is not eligible for depletion.
What remains player-managed
Replicator Command deliberately does not maintain a digital map or
track individual ship and planet coordinates. The player remains
responsible for:
Moving physical counters and resolving the three movement
rounds/order as required by the game.
Determining routes, adjacency, distance and which Colony is
physically closest.
Resolving space combat, firing, damage, screening and retreat.
Resolving planetary bombardment and colonisation on the physical
board.
Placing and moving Fleet, ship, Hull, Colony and other markers.
Ensuring the information entered into the app reflects the actual
board state.
The guided battle, bombardment and colonisation interfaces are not part
of this version. Battle Setup → Resolve Hull Conversion is retained
as a separate pre-combat aid.
Starting, resuming and saving a campaign
Every app startup presents a campaign choice:
Resume saved game loads the campaign saved in the current
browser.
Start a new game takes the player to scenario setup. The new
campaign replaces the existing local save when the new campaign is
started.
Campaign state, event history and dice history are stored in the
browser's `localStorage`. The app does not currently provide online
accounts, cloud saves or automatic synchronisation between devices.
Important: a save made while running the app from a local file
(`file://`) is separate from a save made at its GitHub Pages address.
Different browsers, devices, browser profiles and website addresses have
separate browser storage. Moving the app to GitHub Pages does not
automatically move an existing local campaign.
For a campaign you want to keep, use the same browser and the same app
address each time. Avoid clearing that site's browser data. Keep a
separate record of important campaign information if you cannot risk
losing the save.
Run locally
Download or clone this repository.
Keep the application files together in the same directory.
Open `index.html` in a modern desktop browser.
The app can be used as a local file, but browser behaviour for `file://`
pages varies. For service-worker caching and PWA installation, run the
app from `localhost` or deploy it to an HTTPS host such as GitHub Pages.
No build step or package installation is required to run the
application.
Deploy with GitHub Pages
Replicator Command is a static client-side application and can be hosted
using GitHub Pages.
Create a GitHub repository for the project.
Upload the contents of the application folder to the
repository's top level. In particular, `index.html`, `app.js`,
`styles.css`, `combat-engine.js`, `colony-engine.js`,
`manifest.webmanifest` and `sw.js` should be in the repository root.
In the repository, open Settings → Pages.
Under Build and deployment, choose Deploy from a branch.
Select the `main` branch and the `/(root)` folder, then save.
Wait for GitHub Pages to publish the site. The published address is
shown in the Pages settings.
After deployment, open the published HTTPS address and test the startup
screen, campaign setup, movement-order generation, colony registration,
dice log and resume behaviour.
Every browser/device using the published address has its own local
campaign save. GitHub Pages hosts the application files; it does not
store or synchronise campaign data.
Install as a Progressive Web App
The project includes a web app manifest and a service worker for
Progressive Web App (PWA) support.
When hosted over HTTPS (or served from `localhost`), a compatible
browser may offer an Install app or Add to Home Screen option.
The exact wording and installation experience depend on the browser and
operating system.
The service worker caches application assets to support repeat loading
and offline use after the app has been successfully loaded and cached. A
first visit requires a network connection. When publishing an update,
the service worker cache version should be updated as part of the
release process so clients can obtain the new assets.
Project structure
---
File                                Purpose
---
`index.html`                        Application structure, screens,
controls and dialogs
`styles.css`                        Responsive, mobile-first interface
styling
`app.js`                            Campaign state, interface
behaviour, movement prompts,
economy, saving and logs
`colony-engine.js`                  Colony register, growth, depletion
and related colony rules logic
`combat-engine.js`                  Combat-related rules logic used by
the project and its automated tests
`manifest.webmanifest`              PWA name, display settings and
application metadata
`sw.js`                             Service worker and application
asset caching
`test-combat-engine.js`             Combat-engine regression tests
`test-colony-engine.js`             Colony-engine regression tests
`test-app-smoke.js`                 Application structure and wiring
checks
`test-all.js`                       Runs the automated test suite
`simulate-campaign.js`              Campaign integration simulation
`simulated-campaign-results.json`   Output from the campaign simulation
`validation-results.txt`            Recorded validation output for this
release
Testing and validation
The automated regression suite can be run with Node.js:
``` bash
node test-all.js
```
The v1.2 release validation recorded:
45 combat-engine tests passed.
40 Colony-engine tests passed.
Application and PWA wiring smoke checks passed.
A 12-turn campaign integration simulation completed.
JavaScript syntax checks passed.
Startup-choice wiring checks confirmed the explicit Resume / New
Game screen and use of the existing campaign save key.
Automated tests help detect logic and wiring regressions, but they are
not a substitute for testing in the target browser and on the devices
used to play. The development browser environment used for this release
blocked interactive local-page navigation, so a complete automated
browser click-through was not available.
AI-assisted development
Replicator Command was developed with assistance from OpenAI ChatGPT,
powered by GPT-6.
GPT-6 was used as an AI development assistant to help with application
code, interface changes, rules-logic implementation, debugging, test
development and documentation. The project was developed iteratively:
the human project owner supplied the gameplay requirements, reviewed the
behaviour, identified defects and directed revisions.
The application is therefore an AI-assisted software project, not a
product generated and verified autonomously by an AI model. The human
project owner remains responsible for reviewing the implementation and
checking its behaviour against the board game's rulebooks.
Limitations and notes
This is a solo-play aid for the Standard Replicator scenario
(7.13R), not a complete digital adaptation of Space Empires 4X.
The physical board and official game rulebooks remain authoritative.
The app relies on accurate information entered by the player; it
cannot see or validate the physical board.
Campaign saves are browser-local and are not synchronised or backed
up to a server.
Dice rolls are generated by the browser's JavaScript random-number
function. They are intended for casual board-game use, not
security-sensitive or independently certified randomness.
Rules interpretations and automated tests should be checked against
the current rulebook and any applicable errata.
---
Replicator Command v1.2  
An unofficial, AI-assisted solo-play companion for Space Empires 4X.
