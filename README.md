# 🎯 Baseplate Arena

A fast browser FPS (in the style of Roblox Rivals) built with three.js and Supabase. It needs no install and runs straight from GitHub Pages.

## ✨ New in 2.0
- **A brand-new main menu (Fortnite style):** your character stands on a stage in the middle, with tabs along the top (Play, Loadout, Locker, Armory, Battle Pass, Missions, Career), your party and Battle Pass on the left, and the selected mode with a big yellow **PLAY** button at the bottom right. Click the mode card to open **Select Mode**: pick vs Bots or Online, the mode, Build or No Build, difficulty, players and map (every map shows a preview picture). The old shooting range is now the **Firing Range** button, and Esc brings you back.
- **Real pictures instead of emojis:** guns, outfits, hats and emotes are rendered from the actual 3D models in the Loadout, Armory, Locker, Battle Pass, the hotbar and the kill feed.
- **New Armory:** stat bars (damage, fire rate, range, control, mobility, magazine) that show what the next upgrade adds; tabs for Upgrade, Optic, Attachments and Camo; and a **scope view** that shows exactly what each sight looks like (iron sights, red dot, holographic, 2×, 4×, 8×) before you buy it.
- **TRY IT:** test any gun with any attachments in a practice match against moving targets that never shoot back, even before you buy it.
- **Cleaner sights in game:** red dot, holographic and 2× now show a crisp sight frame and reticle when you aim (no more messy model clipping), and the 4× and 8× scopes have proper crosshairs.
- **Fortnite-style dances with music:** dances loop until you move and each one has its own beat. Six new dances: **Groove** (free for everyone), Hype, Wiggle, Running Man, Disco Point and Twist, plus better Party Dance and Floss. Emote on the main menu with the EMOTE button or X.
- **Medals and streaks (CoD style):** Elimination, Headshot, Double/Triple/Multi Kill, First Blood, Revenge, Longshot, Comeback, Killing Spree, Rampage and Unstoppable, each with points and a sound.
- **3 new modes:** 🎯 **Sniper Showdown** (snipers + knives only), 🚩 **Hardpoint** (hold the moving zone) and 🏷️ **Kill Confirmed** (grab dog tags to score or deny). These are vs bots for now.
- **2 new maps:** 🚢 **Shipping Docks** (container lanes, a crane and an office) and 🛕 **Sunset Temple** (three lanes around a raised temple).
- **Balance:** bots are much easier on Easy and Normal (worse aim, softer hits, they fire in bursts). A **sniper headshot always kills**, and a body shot never one-shots, even at ★5.
- **Admin → Reset:** "Reset MY account" (Quick Tools) and "Reset account" on any player wipes their Arena progress (coins, level, guns, skins, Battle Pass, stats) back to a brand-new player. Their login and admin rights stay.

### 2.2
- **🛒 Item Shop + SETS:** a set is an animated gun skin plus the matching animated avatar, bought together. 9 sets: Toxic (3500), Cyber (4000), Inferno (4500), Frost Emperor (5000), Void (5500), Golden Dragon (6000), **Neon Strike** (3500), **Solar Flare** (4000) and **Shadow Reaper** (5000). Open it with the new **SHOP** tab or the featured-set card on the menu. Buy it, then **WEAR IT** to put on the outfit and the skin together.
- **Classic Holo is back to the v1.6 look:** the black 3D frame on the gun with a small **red dot** in the middle (the green ring is gone).
- **New firing range with 3 zones** (from where you spawn): **LEFT** = moving targets that slide back and forth, **RIGHT** = jumping targets, **FRONT** = the **⚡ Reaction Drill**: shoot the green cube, 3 big cubes pop up, and you shoot them as fast as you can. All targets are bigger, and FIRING RANGE always puts you at the spawn facing the drill. You play 5 rounds; it shows your times and average and saves your best.

### 2.1
- **Premium Battle Pass now costs 🪙 3000.**
- **6 animated gun skins** (they move in game): Plasma Flow (free track, tier 37), Prism (rainbow), Digital Rain, Thunderstorm, Inferno and Nebula (premium).
- **4 new Battle Pass avatars:** Astronaut, Pharaoh, Mecha Unit and Neon Phantom (pulsing neon).
- **Classic Holo** sight is back: the original holo sight built onto the gun, free for everyone (Armory → Optic).

## Modes
- **💀 Free For All**: 5 minutes, and the most kills wins (or first to 30).
- **🤝 Team Deathmatch**: Red vs Blue, first team to 40 kills.
- **🔄 Gun Game**: every kill gives you a new weapon, 25 in a row, and the last one is the knife. The first to 25 kills wins. If you get knifed, you go back a weapon.
- **⚔️ Duels**: 1v1 or 2v2 rounds with no respawning. First to win 5 rounds takes it.

## 🪂 Battle Royale (Solo and Duos)
**New in 1.4 (Fortnite-style):**
- **A 5-slot hotbar.** Slot 1 is your ⛏️ pickaxe, which you can't drop. Slots 2–5 hold anything: any guns, 4 medkits, grenades, whatever you want. Medkits and grenades stack.
- **🎒 Inventory screen (I):** drag items to put them in any order, or drop them. G drops the item you're holding.
- **🎁 Golden chests** in houses, towers and warehouses. Hold **F** to open one: you get a high-rarity gun, an item and materials.
- **🔨 Building (Q):** walls, floors, ramps and roofs in wood, stone or metal, each tougher than the last. Press R to switch material. Farm materials with the pickaxe from trees, rocks, houses and crates. Bullets and explosions break builds, and bots build cover too. Every mode has a **Build / No Build** switch (Battle Royale defaults to Build, other modes to No Build). In normal modes with Build on, everyone starts with 400 wood, 250 stone and 150 metal, refilled when you respawn.
- **🌀 Overdrive Grenade:** toss it at your feet to launch into the air and get 6 seconds of speed, fire rate and reload boost.
- **A HUGE island** (radius 890) split into **4 biomes**, each with its own buildings, towns and nature. Press **N** for the full map; the minimap follows you.
  - ❄️ **Frozen North:** log cabins with snowy roofs, the big Polar Lodge, snowy mountains you can climb, pine trees, ice rocks and snowmen.
  - 🌲 **Deep Forest:** wooden cabins, the Lumber Mill, lookout towers (Timber Hollow, Ranger Outpost) and very thick woods.
  - 🏜️ **Sunscorch Desert:** flat-roofed adobe houses, cacti, red mesas, and **Sunbaked Ruins**, a stepped pyramid with a treasure room inside and a chest on top.
  - 🌾 **Green Valley:** brick houses, red barns at Hilltop Farm and Windy Mills, hay bales and Harbor.
  - 🏙️ **Crater City** in the middle has 3-storey towers with loot on every floor.
- **Bigger buildings:** lots of 2- and 3-storey houses with stairs, loot on every floor and a chest on each upper floor. The island has about 175 chests in total.
- **Break everything with the pickaxe ⛏️:** walls, roofs, trees, rocks, cacti, crates and snowmen all break. Land on a roof, smash through it, drop in and loot the house before anyone else. Rockets and grenades break things too. This works in Build *and* No Build. In Build mode, every swing also gives you materials.
- **Fixed in 1.5:** you no longer get stuck inside your own builds. Red Dot, Holo and 2× now have see-through optics with proper reticles, the 4× has its own scope view, and there are new mouse sensitivity options.

- **10, 16 or 20 players.** Real players come first and bots fill the rest. Online you can be up to 20 real players.
- **Drop in:** everyone glides down onto the island. Steer with WASD, look where you want to land, and hold Shift to dive.
- **Loot:** you land with only your melee weapon. Guns come in **Common, Rare, Epic and Legendary**. Better rarity means a higher upgrade level and better scopes and attachments. There's also 🛡️ armor, medkits and grenades. Press **F** to pick things up.
- **The storm** shrinks in 6 phases, so stay inside the white circle on the minimap. It hurts more each phase, and armor doesn't help against it.
- **No respawns.** Everything you carry drops when you die. You get a placement (#5 of 16), and you can spectate. In Duos you watch your teammate.
- **Rewards:** the higher you place, the more XP you earn. A Victory Royale gives +100 bonus coins.

## Ways to play
- **Vs bots**: choose Easy, Normal, Hard or Insane bots. Harder bots give more XP (×0.5 up to ×2).
- **Quick Play**: matchmaking for each mode, with bots filling any empty spots.
- **Parties**: private or public, with a code to share. Pick teams, vote on the map, and invite friends.

## Starting out
You start with the **Assault Rifle, Handgun, Knife and Frag Grenade**, plus 250 coins. Every other gun, scope, attachment, camo, hat and outfit is bought with coins, which you earn by playing.

## Guns
- **Primary**: AR, SMG, Shotgun, Sniper, Burst Rifle, DMR, LMG (spins up), RPG.
- **Secondary**: Pistol, Revolver, Uzi.
- **Melee**: Knife, Katana, Bat. Backstabs do double damage.
- **Utility**: Frag, Flashbang, Smoke, Medkit.

In the **🔧 Armory** you can customise every gun:
- **Optics**: Red Dot, Holographic, and 2×, 4× and 8× scopes. The 4× and 8× use a real scope overlay.
- **Barrels**: Compensator, Suppressor, Long Barrel.
- **Magazines**: extended or fast.
- **Underbarrel**: Grip or Laser.
- **Camos**, from Forest up to Galaxy.
- **Upgrades** to ★5: more damage, less recoil and faster reloads.

## Controls
| | |
|---|---|
| WASD | move |
| Mouse | aim |
| Left click | shoot |
| Right click | aim down sights |
| Shift | sprint |
| Ctrl (or C) | **dash** in the direction you're moving (1.4 s cooldown, shown under your health) |
| Space | jump |
| R | reload |
| 1–4, Q, wheel | switch weapon |
| E | throw utility |
| Tab | scoreboard |
| T | chat |
| X | emotes (in the lobby) |
| P | switch between first and third person |
| F | pick up loot (hold F to open chests) |
| Q | build mode (1-4 piece, R material, click to place) |
| G | drop the item you're holding |
| I | inventory (drag to reorder) |
| N | full map (Battle Royale) |
| O | settings in a match (mouse sensitivity, scope sensitivity, invert Y, FOV) |
| B | fullscreen. This also stops Ctrl+W from closing the tab while you dash |

## Maps
Warehouse, Desert Town, Neon Arena and Skyline.

## ⭐ Battle Pass
**Season 1: Four Kingdoms** has 40 tiers. Every match (and every mission) gives Battle Pass XP; each tier takes 500.
- **Free track** (for everyone with an account): the Salute, Brrr! and Jumping Jacks emotes, a Snow Beanie and Cowboy Hat, the Explorer outfit, gun skins and coins.
- **Premium track** (🪙 3000 coins, once per season): 10 emotes (Chicken Dance, Air Guitar, Floss, Backflip, Crown Rise and more), 7 outfits (Forest Ranger, Lumberjack, Sand Raider, Yeti, Magma Walker, **Frost King** at tier 40), hats like the animated Flame Crown, gun skins (Glacier, Molten, Aurora, Dragon Scale, Void…) and lots of coins.
- Click any reward to **preview it in 3D** on your character or gun. Press **Claim** to collect everything you've reached. The red badge on the button shows how many rewards are waiting.
- Battle Pass items can't be bought in the shop; in the Locker and Armory they show ⭐ with the tier they come from.
- **New season:** change `BATTLE_PASS` in `js/config.js` (bump `season`, pick new rewards), then run `supabase/arena.sql` again. Everyone starts the new season at tier 1.
- **Admin:** 🛠️ Admin → "Battle Pass: premium + all tiers".

## Looks
- **Outfits**: 11 avatar bodies, including Soldier, Ninja, Secret Agent, Mech Suit, Royal Guard and Golden Legend. In team modes your shirt shows your team colour.
- **Hats**, **name colours** and **emotes**.
- **Try before you buy:** the Locker has a 3D preview of your character. Click any outfit, hat, name colour or emote to see it on you. The Armory shows a 3D model of your gun with its scope, attachments and camo.

## Language
The game comes in English and Türkçe. Switch on the start screen or in ⚙️ Settings.

## Settings
🖱️ **Mouse sensitivity** has separate sliders for **Look**, **Aiming** (right click) and **Scopes** (4×/8×), each with a number box, plus **Invert Y** and a reset button. During a match, the ⚙️ button opens Settings without leaving.

## Progress
Progress is saved to your account: XP and levels, credits, unlocks, loadouts, upgrades, daily and weekly missions, leaderboards (XP, kills, headshots, wins) and match history.
