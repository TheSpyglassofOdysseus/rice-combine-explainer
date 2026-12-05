# Rice Combine Explainer

A procedural 3D rice combine harvester built in three.js, plus an interactive viewer used to make a rice-harvesting explainer video.

![Combine in the paddy](docs/hero.png)

The machine is a crawler-type, full-feed rice combine. Its layout follows reference footage of a combine working a paddy in northern Thailand: open operator seat with a sun canopy, dark steel header, white body, and rubber tracks. It carries no brand names or badges.

The 3D model and viewer were generated with [Claude](https://claude.ai) (Anthropic), directed by Dave.

## What's here

| Path | What it is |
| --- | --- |
| `src/combine.js` | The model. `buildCombine(THREE, opts)` builds the machine from primitives and returns the scene graph, materials, animation clips and label anchors. It has no imports, so it runs in the browser or in Node. |
| `src/viewer.tpl.html` | The explainer viewer template: paddy field, harvesting simulation, cutaway, labels, guided tour. |
| `dist/Rice_Combine_Harvester.glb` | The exported model (about 26k triangles, 3 animation clips). Opens in Blender or any glTF viewer. |
| `dist/Rice_Combine_Explainer.html` | The built viewer: a single self-contained page that loads three.js from jsDelivr. |
| `tools/build.py` | Inlines `src/combine.js` into the viewer template and writes `dist/Rice_Combine_Explainer.html`. |
| `tools/export.mjs` | Builds the model in Node and exports the GLB. |
| `tools/screenshot.py` | Headless Playwright screenshots of the viewer, used to check changes. |

## Build

```bash
npm install
npm run build      # rebuild dist/ (viewer HTML + GLB)
npm run validate   # run the Khronos glTF validator on the GLB
```

Open `dist/Rice_Combine_Explainer.html` in a browser to use the viewer.

## The model (GLB)

Every working part is a separately named node, so it can be animated or hidden in Blender:

`Reel`, `CropDivider_L/R`, `Knife` / `CutterBar`, `HeaderAuger`, `FeederHouse` / `FeederChain`, `ThreshingDrum`, `Concave`, `CleaningFan`, `Sieve`, `GrainCrossAuger`, `GrainElevator`, `GrainTank` / `GrainFill`, `UnloadAuger` (`UnloadBoomPivot` → `UnloadBoomLift`), `StrawChopper` / `ChopperRotor`, `Track_L/R`, `OperatorStation`, `Canopy`, `Operator` (seated figure for scale; delete it if you don't want it).

Animation clips:

- **Working**: reel, augers, threshing drum, fan, chopper and knife running, with the sieve shaking.
- **TrackDrive_1mps**: track wheels turning at 1 m/s ground speed.
- **Unload**: unloading auger swings out to the right, lifts, then returns to its rest post.

Recolouring: body and accent paint are the `Paint_Body` / `Paint_Accent` materials. The outer skin panels use `Shell_*` copies of them, which the viewer fades for the cutaway. `buildCombine` also accepts `bodyColor`, `accentColor`, `headerColor`, `canopyColor` and `operator: false`.

Units are metres, with +X forward, +Y up and +Z to the machine's left. The machine is about 5.2 m long and 2.9 m tall.

## The viewer

![Threshing cutaway](docs/threshing-cutaway.png)

- **Guided tour** (10 captioned steps): gathering, cutting, conveying, threshing, cleaning, storing, unloading, straw handling, tracks, and the whole machine harvesting.
- **Harvest**: the combine works the paddy in 4 back-and-forth passes and turns on the headland at each end. During a turn, the inside track slows and the outside one speeds up.
- **Grain tank**: it starts empty and fills to exactly 100% over two passes; each cut clump adds a share of the tank. It then unloads on the bare headland: the truck backs in, fills, and leaves without driving over standing crop. If the tank fills on a pass heading away from the near headland, the truck drives up behind over rows already harvested.
- **Cutaway**: the skin panels fade so grain can be seen moving from the cutter bar through the drum and elevator into the tank, while chopped straw drops out the back.
- **Cameras**: Hero, Front, Left, Right, Rear, Top, Chase and Tank (keys `1`–`8`). Chase and Tank turn with the machine.
- **Recording**: press `H` to hide all UI. The slow-motion slider and the caption toggle help with clean takes.

Keyboard: `Space` harvest · `C` cutaway · `L` labels · `T` tour · `U` unload · `H` hide UI.

![Tank cutaway](docs/tank-cutaway.png)

## Licence

Released into the public domain under [CC0 1.0](LICENSE). Use, modify and redistribute the model, viewer and code for any purpose, commercial or not, with no attribution required.
