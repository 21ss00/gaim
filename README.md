# Full Court: Road to State

A high school basketball management game. You're the new varsity coach. Recruit at tryouts, plan practices, manage money, grades and morale, handle off-the-court problems, and coach every game live. The goal is the state championship.

## How to run (offline)

Double-click `index.html`. It opens in Chrome, Edge or Firefox with **no internet, no install and no server**. Progress saves automatically on that device.

Developer check: `node tests/sim.test.js` runs the headless logic tests.

## Rules (also in the game under "How to Play")

- **Season**: tryouts, then 10 regular-season games. Win **6 or more** to make the playoffs. Then win 4 straight playoff games (Sectional, Regional, State Semifinal, State Final) to be champion. More wins earn a better seed and an easier path.
- **Each week**: (1) set a practice plan of 12 blocks, (2) pick 3 activities from the Coach's Agenda (18 choices: scrimmages, film study, fundraisers, team dinners, new plays, pep rallies, middle-school visits and more), (3) handle an off-the-court challenge if one comes up, (4) game day: scout, pick the lineup and tactics, then coach the game.
- **Players** have Shooting, Defense, Athleticism and IQ, plus a hidden-until-scouted **potential**, **energy**, **GPA** and sometimes a **personality trait** (Leader, Hothead, Grinder, Clutch, Scholar, Showboat).
- **Eligibility**: GPA under 2.0 means a player can't play. Heavy practice weeks lower grades. Study Hall raises them.
- **Morale**: affects shooting and practice growth. If it falls to 5 or lower, you're fired.
- **Budget**: home games and boosters bring money in. Facilities, scouting and some choices cost money. Two straight weeks below $0 and you're fired.
- **Counters**: each opponent has a style (Run & Gun, Big Lineup, Sharpshooters, Pressure D, Grind-It-Out, Balanced). A scouting report reveals it, and the matching tactic gives a real edge.
- **Read and adapt**: opponents have an offensive style (beaten by your defense or tempo) and a defense (beaten by your offensive focus). If your plan is working, their coach switches to a Plan B at a quarter break. A Scouting read panel shows their pace, defense, shot mix and turnovers over the last 10 trips, but never says whether you are countering them. Tested: a coach who adjusts from the read panel alone wins about 74% against a slightly better team, vs about 49% for one who never adjusts.
- **Live game**: change tempo, defense, offensive focus and rotation at any time. Call each play twice per quarter (Isolation, Three-point set, Post-up, Trap). 3 timeouts per game reset momentum and rest players. Halftime talk: fire up, calm down, or make tactical adjustments. Games play at a slower default pace (about 2 seconds per possession) so you can follow each play, with 0.5x to 4x speed.

- **Building your team**: Recruiting Points (RP) come from every game (+1, +2 more for a win, +1 more for a playoff win). Spend them on a weekly **free-agent list** (6 players with a story, a star rating, ratings and a price) or on **unlocking plays**. The **Roster** tab gives every player a card with attribute bars, season stats, starter or bench, jersey number, and release. The **Team** tab lets you rename the school and mascot, switch between the 6 uniforms, and pick a court floor (Classic Maple, Dark Walnut, Midnight Neon) and paint color, with a live court preview.
- **Playbook**: 11 plays, 7 on offense (Isolation, Motion Offense, Three-Point Set, Pick and Roll, Post-Up, Backdoor Cut, Corner Three) and 4 on defense (Trap, Pack the Paint, Deny the Star, Full-Court Press). Each changes the odds of the next possession in its own way (who shoots, make chance, turnovers, fouls, three-point rate), and some are stronger against certain styles. You start with 5 unlocked and bring up to 5 into each game.

**Outcomes (7)**: State Champions, State Runner-Up, Final Four, Playoff Exit, Missed the Playoffs, Fired over the budget, Fired after losing the locker room. Every season also gets a **Legacy Score** and a letter grade: wins, playoff wins, title, player growth, college scholarships (seniors rated 64+), team GPA and morale. The top 5 scores on the device are saved.

## Controls

| Where | Keys | Mouse / touch |
|---|---|---|
| Menus | Arrow keys to move, Enter to pick, Esc to go back | Click or tap |
| Hub tabs | 1 to 6 | Click a tab |
| Live game | Space pause, T timeout, 1 2 3 4 speed (0.5x to 4x), S skip to the end | Buttons and play calls beside the court |

## How the game covers the topic

| Requirement | In the game |
|---|---|
| Recruiting and developing athletes | Tryouts with noisy reads, paid scouting to see real ratings and potential, sign or cut players, weekly growth toward potential (faster for younger players and Grinders) |
| Managing practices and resources | 12-block weekly planner across 7 areas with a live forecast, intensity levels, budget, 4 facility upgrades, scouting reports |
| Keeping team morale up | Morale meter fed by wins, bonding, leaders, choices and broken promises. Low morale hurts shooting and growth and can get you fired |
| Handling unexpected challenges | 17 event cards: failing grades, injuries, flu, a booster with strings attached, a gym roof leak, transfers, angry parents, fights, a snow day and more |
| Strategic decisions on and off the field | Off the court: the events and resource choices above. On the court: tactics, counters, timeouts, halftime talks, rotation depth |
| Balancing competition, leadership, planning and long-term development | Hard practices win now but cost energy, grades and morale. Developing freshmen pays off in the playoffs. The Legacy Score rewards more than wins |

**Strategy measurably matters.** In the test suite, 60 seasons played with no strategy mostly miss the playoffs. 60 seasons where the coach scouts and counters every opponent reach the playoffs about 90% of the time and win state about 1 in 6 times. That's without timeouts, halftime talks or facility upgrades, which a human player also uses.

## Technical explanation

**Tools**: HTML5, CSS3 and plain JavaScript (ES2017). No game engine, no frameworks, no libraries. Node.js runs the tests. Player sprites come from the Pixel Baller pack (CC BY 4.0).

**Why**: a competition laptop may have no internet and no install rights. A browser game runs anywhere with nothing to install. Writing the engine ourselves (instead of using Unity or Godot) means every rule is our own code, and we can explain all of it.

**Architecture** (`js/`)

| File | Job |
|---|---|
| `core.js` | Seeded random number generator (mulberry32), player generation, teams, styles, constants |
| `sim.js` | Possession-by-possession game engine: shot selection weighted by ratings and focus, make chance from shooter vs defense, fatigue, momentum, home court, tactical counters, fouls, rebounds, injuries, auto-substitution by rotation depth |
| `season.js` | Season state machine: tryouts, practice growth model, grades, energy, money, results, seeding, playoffs, endings, Legacy Score |
| `events.js` | Event cards, each with conditions, setup and choices that change the game state |
| `ui.js`, `hub.js`, `gameday.js` | Screens, rendered from the state. One click handler routes every button |
| `match.js` | Animation loop. It turns each engine event into player movement, a ball pass, a shot arc and effects |
| `court.js` | Renderer: perspective projection, high-school gym backdrop, sprite animation, crowd, particles, callouts, title attract mode |
| `choreo.js` | Possession choreography: turns each engine result into a played-out possession (bring the ball up, passes, drive or pull-up, shot, rebound, steals into breakaways, dunks, free throws) |
| `team.js` / `teamui.js` | Recruiting Points, free agents, playbook unlocks and game plan, roster actions, team customization (logic / screens) |
| `activities.js` | The Coach's Agenda: 18 weekly activities, 3 picks per week |
| `audio.js` | Web Audio synthesizer for every sound effect and the title music |

**Complexity worth pointing out**
- The engine is separate from the display. The same `sim.js` runs the animated game, the instant "skip" and about 2,700 headless test games.
- The whole season comes from one seed. The RNG state is saved as one number, so saves are plain JSON and test runs repeat exactly.
- The live game is a state machine (play, quarter break, halftime talk, timeout, final) driven by `requestAnimationFrame`, with speed control.
- Balance was tuned with data, not guesses: the tests check that even matchups are close, that better teams win, that counters raise win rate (about 42% to 70% in one matchup), and that several endings happen.

**How well it works**: no crashes across the 120 full seasons the tests simulate. The full season loop was played through in Chrome.

**What we'd improve**: manual substitutions, multi-season careers with graduating seniors, more sports, controller support, and a smarter opponent AI that adjusts its own tactics.

## Graphics and audio

- **Style**: 16-bit cartridge menus over a painted cinder-block gym wall. The court sits in a high-school gym (block wall, high windows on the night, rafters, a pink and cyan school stripe). Hot pink means your team and cyan means the opponent, everywhere.
- **Fonts**: Press Start 2P for titles, tabs, buttons, figures and court lettering, and Pixelify Sans for reading text. Both are bundled so they work offline. A "Plain" reading font in Settings swaps reading text to the system sans.
- **Design system**: "16-bit cartridge menus", documented in `DESIGN.md`. Every screen outside the court is a 90s console sports game's menu: bevelled navy windows with notched pixel corners and title bars, gold for the action and the selection, a 2px dither backdrop, and a blinking gold arrow cursor that marks whatever is selected. Tokens are at the top of `css/style.css`.
- **Sprites**: players are the hand-pixeled **Pixel Baller** pack by Eric Lamb: 7 animations (dribble, jump shot, run, run-dribble, defense, pass, idle), 6 real uniforms and 3 skin tones. Your team color is one of the 6 uniforms. The game picks which animation each player shows from what the engine says is happening: the ball handler dribbles, the shooter rises into a jump shot, defenders slide, the passer passes. Players are drawn back-to-front by depth with nearest-neighbor scaling, so the pixels stay crisp. Roster portraits are crops of the same sheets.
- **Drawn in code**: the perspective court at real high school proportions (84 x 50 ft, 19 ft 9 in arc), hoops on stanchions, a 3D ball flight with an arc and shadow, bleachers of fans who jump when their team scores, a neon school sign, confetti and spark particles, chrome pop-up callouts (THREE!, STEAL!, REJECTED!, ON FIRE!), and an animated title court.
- **Possessions play out**: every possession is choreographed from the engine's result. Someone picks up the ball and dribbles it up the floor while all ten players run across. The offense swings it with 1 to 3 real passes while defenders stay with their man. Then comes a drive, pull-up, three, dunk or free throws, and a rebound or the ball dropping through the net. Steals turn into breakaways. The ball is always in a player's hands (dribbled by the sprite) or in flight. A camera pans to follow it on a zoomed-in court, so players are big. A possession takes about 8 seconds at 1x; use 2x/4x or Skip to go faster.
- **Readability on the court**: your players stand on a pink ring and opponents on a cyan square, and jersey numbers are drawn on each chest, so teams never depend on color alone.
- **Sound**: synthesized live with the Web Audio API (whistle, swish, rim, buzzer, crowd, UI clicks and an original title loop). There are no audio files.

## User experience and accessibility

- **Player journey**: Title screen, New Season (name your school, pick colors, boys or girls team, difficulty), Tryouts, then the weekly loop (Hub, Challenge, Practice Report, Game Day, Live Game, Postgame), then the Ending.
- **Learn by playing**: tooltips and hints on every choice show the trade-off before you commit. The practice planner shows a live forecast. The hub's "Needs Attention" panel flags problems. Rules are always one tab away.
- **Accessibility**: full keyboard play with visible focus, text size up to 130%, high-contrast mode, reduced-motion mode (also follows the OS setting), and volume and music controls. A color-blind-safe palette (blue and orange, never red against green), and every color cue also has a shape, symbol or word (our players are circles, opponents are squares; status tags say "Ready" or "Injured"). Screen-reader announcements cover scores and key moments, with an optional every-play mode. Touch targets are at least 44 px. Pause at any time.
- **Difficulty**: Rookie, Varsity and Legend.

## Sources and credits

- **Pixel Baller - Basketball Player Sprite Pack** by Eric Lamb (ericlambdev), ericlambdev.itch.io/pixel-baller. License: CC BY 4.0. Credit: "Pixel Baller by Eric Lamb (ericlambdev)". Copy of the license notice in `assets/pixelballer/LICENSE-pixel-baller.txt`.
- **Fonts** from Google Fonts, SIL Open Font License 1.1 (license texts in `assets/fonts/`): Press Start 2P (CodeMan38) and Pixelify Sans (Stefie Justprince).
- **Kenney, "1-Bit Pack"** (UI icons), kenney.nl/assets/1-bit-pack. License: CC0 1.0. Copy in `assets/icons/LICENSE-kenney-1bit.txt`.
- Everything else (code, court, sky, crowd, effects, logo, music and sound) was created for this project.
- Court dimensions: National Federation of State High School Associations (NFHS) basketball court diagram (court size, lane, three-point distance).
- All schools, players, sponsors and businesses are fictional. "Segoe UI" (body text) is a system font already on the device and is not distributed with the game.

## Presentation day checklist

- Works with no internet: open `index.html` straight from the laptop.
- Charge every device. Plan for no outlets.
- No projector in prelims: the laptop screen and the laptop's own speakers are the demo.
- Before judging, start a New Season so the demo begins at tryouts.
