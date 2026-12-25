# Mind your Farm: how the 3D files are made

These scripts build everything in `public/farm`. You only need them to change a model; the game itself just loads the results.

All sources are CC0 (public domain): free for any use, no credit required. Thanks anyway to:

| What | From |
| --- | --- |
| Wood, stone, plaster, roof, soil and grass photos; trees, plants, barrels, crates, buckets and other props; the sky | [Poly Haven](https://polyhaven.com) |
| Hen (`chicken-animated`) and rooster (`rooster-animated`) | Čestmír Dammer (CDmir), [OpenGameArt](https://opengameart.org/content/chicken-animated) |
| Cow and horse (`realtime-ranchers-3d-model-pack`) | Lyndon Daniels, [OpenGameArt](https://opengameart.org/content/realtime-ranchers-3d-model-pack) |
| Truck (`mac-truck`), repainted and given a timber bed | [OpenGameArt](https://opengameart.org/content/mac-truck) |
| Sheep body (`3d-goat-animation-for-game`) | tomek, OpenGameArt |
| Fox and sheepdog body (`wolf-1`) | Micket, OpenGameArt |
| Pig (`pig`) | AnyRPG, OpenGameArt |
| Doe, stag, rabbit, butterfly (`deer-female`, `old-deer-male`, `rabbit-0`, `butterfly-animated`) | CDmir, OpenGameArt |
| Raven (`raven-0`) | Teh_Bucket, OpenGameArt |
| Sounds: animals (`baby-animals-sounds-pack`, `sheep-baa`, `crow-caw`), dog growl | Technopeasant, AntumDeluge, zeroisnotnull, qubodup |
| Sounds: truck and tractor, workshops, hammering, splashes, coins | GGBotNet, rubberduck, bart, ezwa, coin sound packs by Enci23 and syncopika |
| Sound: order bell (`correct-bell`) | Fupi, OpenGameArt |
| Sounds: birds and morning (`ambient-bird-sounds`, `amb-morning-sounds-perfect-loop`) | isaiah658, Kresiek The Furry |
| Music (`gone-fishin`) | You're Perfect Studio, used under its CC0 option |

The hen and rooster calls and the rain are synthesised in `sounds.py`. The windmill bakery, dairy, weaving mill, silo, tractor and goods are our own designs, built in `factories.py`.

The robots, conveyor belts, sprinklers, cages, solar panels and wind turbines are our own designs, built in code in `src/games/farm/tech.ts`.

The barn, houses, store, well, hen house, wind pump and fences are our own designs, built in `buildings.py` and covered with the Poly Haven photos.

## Rebuilding

Needs Python 3.13 with `bpy numpy pillow` (Blender as a Python package) and `@gltf-transform/cli`.

1. `export FARM_WORK=/some/empty/folder`, with subfolders `ph out work work/tx pv oga gt` (install `@gltf-transform/cli` in `gt`).
2. `python download.py <models> <textures>` fetches from Poly Haven; the names are the ones used in the scripts. Unpack the OpenGameArt files into `oga/` (`ch/x`, `rooster_x`, `cow_x`, `horse_x`, `Mac.blend`).
3. `leaves.py`, `tufts.py` and `trunks.py` turn the heavy scanned plants into light ones.
4. `animals.py hen|rooster|horse`, `critters.py sheep|fox|dog|pig|cow` (rename `cow2.glb` to `cow.glb`), `wild.py doe|stag|rabbit|raven|butterfly`, `buildings.py`, `factories.py` (both use `kit.py`), `nature.py trees|props|truck` write `out/*.glb`.
5. `ground.py` writes the ground, leaf and sky pictures; `pack.sh` compresses the models into `public/farm`.
6. `map.py` renders the picture map of the road to market (`work/map.png`), writes the road itself to `work/route.json` (copied into `src/games/farm/route.ts`), and with `truck` draws the little truck from 24 sides (joined 6 x 4 into `truck-map.webp`). `preview` makes a quick half-size version.
7. `sounds.py` (needs `ffmpeg`) trims the recordings into `public/farm/snd`.
8. `villages/` draws the eight village pictures behind the stage map from the game's own models, in a browser: start the dev server, then `node scripts/farm-assets/villages/render.cjs http://localhost:5173 <folder> 2000` (needs Playwright). Convert the PNGs to webp (quality 74) as `public/farm/village-1..8.webp`; `village.json` holds the road and stop positions for `src/games/farm/villages.ts`. A new stage gets its little scene in `SCENES`.

`cover.webp` is a screenshot of the game. New files must also be added to `offlineFiles` in `src/games/farm/manifest.ts`.
