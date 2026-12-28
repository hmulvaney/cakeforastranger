# A Cake for a Stranger

[Open the bakery](https://cake-for-a-stranger.hannahmulvaney788.chatgpt.site/?v=7)

Decorate a pixel cake for someone celebrating a small win. The live app runs on a Cloudflare Worker with D1 through ChatGPT Sites. The project has no runtime package dependencies or service keys. The build also generates an offline edition with the same art and controls.

## Play

A visitor receives a randomly selected win from another player. They can choose frosting, place toppings, type two short lines in piped icing and add a separate 160-character note at checkout. A visitor can leave a win of their own at checkout or separately. The next round is immediately available. If the queue is empty, a surprise cake can be left for a future guest. A thank-you slice is optional.

My cakes shows recent deliveries, waiting wins, sent cakes and returned slices. Anonymous players need the same browser cookie. Signed-in players use their Site identity when supplied by the platform. The selection of country or U.S. state is optional. Other players see the selected label, never an account identifier. The app does not request a device location.

## Editing a cake

Choose a round, heart, star or square cake. Each frosting changes the studio palette. Pick a topping and tap the cake to place it. Tap a placed topping to select it, then drag it or tap an empty spot to move it. Use the arrows to reach overlapping decorations. Swap, resize, copy and delete affect just the selection. Undo and redo also work for individual edits.

With the cake focused, use the arrow keys and Enter to place a topping. Use [ and ] to cycle through toppings, arrows to nudge, Shift plus arrows for larger steps, Delete to remove and Escape to finish editing.

## Build and verify

Use Node 24. Run `node build.js` and `node --test test.js`. The tests exercise the Worker against in-memory SQLite, the controls with a simulated DOM and a three-player client/server exchange. They do not require internet access. The offline build is outputs/Cake-Studio.html. It supports win and cake codes between people with copies of the game. Those codes are readable by anyone who has them. Local practice wins are labelled.

## Fonts

Caveat Bold is bundled with its [SIL Open Font License](bakery/fonts/Caveat-OFL.txt) for icing. The interface uses OpenAI Sans when available and otherwise falls back to Arial or the system sans-serif. To use your own licensed OpenAI Sans files, place `OpenAISans-Regular.woff2`, `OpenAISans-Semibold.woff2` and `OpenAISans-Bold.woff2` in `bakery/fonts/` before building. These optional files are ignored by Git.

## Hosted edition

Copy `.openai/hosting.example.json` to `.openai/hosting.json` and set `project_id` to your own ChatGPT Sites project ID before deploying. The real manifest is ignored by Git. The GitHub repository is a source snapshot. Pushing to GitHub does not publish to the live bakery. The build produces dist/server/index.js. The Site provisions DB via its D1 binding and applies the ordered migrations under drizzle when deployed. Never serve the Worker as a static HTML file. The Worker serves the page and the /bakery endpoint from the same HTTPS origin. It expects the hosting platform to control the authenticated user header. There is no user data or deployment credential in the archive.

A random prompt is held for 12 minutes and can be reassigned after that. The server checks the holder again on delivery. A single gift goes to one visitor. A player cannot claim their own gift or win. Single-use delivery identifiers tie a successful send to the optional new win in one transactional batch. Players can have up to five open wins and ten unclaimed surprises. Rate limits are per identity. Received cakes can be reported and hidden. A waiting win can be withdrawn.

## Release checks

Before broad distribution, verify two distinct guest sessions in the hosted environment, sign-in behavior, image saving, flagging, placement on touch devices and the public URL. The current text and contact filters are basic. They are not comprehensive moderation. Reports are hidden in D1 with hidden=2, withdrawals with hidden=1. Establish human review and data retention practices before a high-traffic launch. The game stores the submitted text, optional location choice, design, internal identities and timestamps. Visible history is limited to the latest 100 orders. Hidden records remain stored pending review.
