# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Competition judges in a high school video game design event. They watch the game on one laptop during a 7-minute presentation (3 minutes of setup, then 3 minutes of Q&A after), and may click through it themselves. They have never seen it before and must understand it with no instructions. Students who play a full season are a secondary audience.

## Product Purpose
Full Court: Road to State is a high school basketball team management sim. The player recruits and develops athletes, manages practice, money, grades and morale, handles off-the-court challenges, and coaches games live, aiming for the state championship. Success means a judge who doesn't know the topic can tell what the game is about from playing it, and the game scores well on the competition rubric (concept, implementation, user experience).

## Positioning
Every strategic choice changes real odds in a tested simulation (counters, plays, practice, morale, grades), and each game is played out on court as animated pixel basketball, so a judge can see strategy turn into results.

## Operating Context
- Presented on one charged laptop, with no projector or speakers in prelims. Internet may fail, so it must run offline from `index.html` (file://).
- Judges can't scan QR codes or click links.
- One season: tryouts, 10 games, a 4-round playoff, 7 possible endings, and a Legacy Score.

## Capabilities and Constraints
- Plain HTML/CSS/JS, no dependencies. Logic files are DOM-free and tested with `node tests/sim.test.js`.
- Screens: title, new season, tryouts, hub (Overview, Agenda, Roster, Free Agents, Playbook, Practice, Team, Facilities, Schedule, How to Play), event cards, practice report, pregame, live match, postgame, ending.
- Every asset must be original or openly licensed and credited in-game and in the README.

## Brand Commitments
- Name: "Full Court: Road to State".
- Player sprites: Pixel Baller by Eric Lamb (CC BY 4.0, credit required).
- The user earlier asked for a synthwave, retro pink-and-blue neon feel, and later called glowy, gradient-heavy screens "AI slop".

## Evidence on Hand
- Pixel Baller sheets in `assets/pixelballer/`; OFL fonts in `assets/fonts/`.
- All schools, players and sponsors are fictional. Don't invent real testimonials, awards or claims.

## Product Principles
1. Understandable without instructions in the first minute.
2. Every choice shows its trade-off before you commit.
3. Strategy you can see: the court shows what the numbers decided.
4. Works offline, on one laptop, every time.

## Accessibility & Inclusion
Keep keyboard play, text size, high contrast, reduced motion, colour-blind-safe cues (shape or word with every colour), and screen-reader announcements. Add more where it helps: a dyslexia-friendly reading option, larger hit targets, and clear focus.
