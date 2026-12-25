# Mind your Farm: how the 3D files are made

These scripts build everything in `public/farm`. You only need them to change a model; the game itself just loads the results.

All sources are CC0 (public domain): free for any use, no credit required. Thanks anyway to:

| What | From |
| --- | --- |
| Wood, stone, plaster, roof, soil and grass photos; trees, plants, barrels, crates, buckets and other props; the sky | [Poly Haven](https://polyhaven.com) |
| Hen (`chicken-animated`) and rooster (`rooster-animated`) | Čestmír Dammer (CDmir), [OpenGameArt](https://opengameart.org/content/chicken-animated) |
| Cow and horse (`realtime-ranchers-3d-model-pack`) | Lyndon Daniels, [OpenGameArt](https://opengameart.org/content/realtime-ranchers-3d-model-pack) |
| Truck (`mac-truck`), repainted and given a timber bed | [OpenGameArt](https://opengameart.org/content/mac-truck) |

The barn, houses, store, well, hen house, wind pump and fences are our own designs, built in `buildings.py` and covered with the Poly Haven photos.

## Rebuilding

Needs Python 3.13 with `bpy numpy pillow` (Blender as a Python package) and `@gltf-transform/cli`.

1. `export FARM_WORK=/some/empty/folder`, with subfolders `ph out work work/tx pv oga gt` (install `@gltf-transform/cli` in `gt`).
2. `python download.py <models> <textures>` fetches from Poly Haven; the names are the ones used in the scripts. Unpack the OpenGameArt files into `oga/` (`ch/x`, `rooster_x`, `cow_x`, `horse_x`, `Mac.blend`).
3. `leaves.py`, `tufts.py` and `trunks.py` turn the heavy scanned plants into light ones.
4. `animals.py hen|rooster|cow|horse`, `buildings.py`, `nature.py trees|props|truck` write `out/*.glb`.
5. `ground.py` writes the ground, leaf and sky pictures; `pack.sh` compresses the models into `public/farm`.

`cover.webp` is a screenshot of the game. New files must also be added to `offlineFiles` in `src/games/farm/manifest.ts`.
