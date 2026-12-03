# Design: 16-bit cartridge menus

The game's screens look like the menus of a 90s console sports game. The animated court (a high-school gym: block wall, high windows, rafters; Pixel Baller sprites) is the "game"; every other screen is its cartridge menu. Tokens live at the top of `css/style.css`.

## World
- **Ground:** a painted cinder-block gym wall tile on deep navy `--night`, the same wall as the court backdrop.
- **Match layout:** your team (on the floor, play-by-play) on the left; the court in the middle with pause, speed, skip and timeout under it; coaching (decisions, plays, tactics) on the right.
- **Windows:** the one container. Navy fill `--panel`, a 2px `--outline`, a 2px inset bevel (light top-left `--bevel-hi`, dark bottom-right `--bevel-lo`), and notched pixel corners (`--notch` clip-path). A window's `h2` becomes its title bar: a dark strip with gold pixel lettering.
- **Signature move:** a blinking gold pixel-arrow cursor (`UI.cursor()`) marks whatever is selected or focused. It appears on title menu items, tabs, event and halftime choices, and selected options.

## Colour jobs
- Gold `--gold`: the main action, the selected tab and option, and window titles.
- Pink `--pink`: your team's data (scores, ratings, wins). Cyan `--blue`: the opponent's.
- Good and bad use blue `--good` and amber `--bad`, always with a word or icon.
- High contrast swaps to black, white and yellow.

## Type
- **Press Start 2P:** titles, tabs, buttons, labels and figures, at multiples of 4px (`--px-*`).
- **Pixelify Sans:** reading text (`--fs-*`). Ligatures are off, because its "fi" reads as "A".
- **Reading font: Plain** (Settings) swaps reading text to the system sans for readers who need it.

## Components
- **Buttons:** bevelled. They press in on click (the bevel inverts and the button drops 2px). Gold is the main action, navy is secondary, and 44px is the minimum height. Focus rings sit inside the notch.
- **Tables:** stat screens. A window with a dark header band of pixel labels, gold group rows, and right-aligned figures.
- **Icons:** Kenney 1-Bit Pack, masked from an embedded data URL (`assets/icons.css`), so they work from file:// and take the text colour. Use `UI.icon(name)`. Don't use emoji or Unicode symbols as icons.
- **Court lettering:** callouts, banners and the school sign use Press Start 2P too.

## Don'ts
No gradients on surfaces or text, no glows, no glass. No rounded corners: the only corner shape is the notch. No eyebrow labels above headings.
