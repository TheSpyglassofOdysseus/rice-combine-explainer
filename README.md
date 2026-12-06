# Rice Combine Explainer

A procedural 3D rice combine harvester built in three.js, plus an interactive viewer used to make a rice-harvesting explainer video.

## Share your experience

**[Tell us what you are building](https://github.com/TheSpyglassofOdysseus/rice-combine-explainer/discussions/1)** — questions, criticism, screenshots and unexpected uses are welcome. You do not need to contribute code. [Browse all discussions](https://github.com/TheSpyglassofOdysseus/rice-combine-explainer/discussions) or [report a bug](https://github.com/TheSpyglassofOdysseus/rice-combine-explainer/issues/new/choose). Please omit credentials, private data and sensitive infrastructure details.

**Live viewer:** https://thespyglassofodysseus.github.io/rice-combine-explainer/

**Download the model:** [Rice_Combine_Harvester.glb](https://github.com/TheSpyglassofOdysseus/rice-combine-explainer/raw/main/dist/Rice_Combine_Harvester.glb)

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
| `index.html` | The same page, at the repo root so GitHub Pages serves it as the live viewer. |
| `tools/build.py` | Inlines `src/combine.js` into the viewer template and writes `dist/Rice_Combine_Explainer.html` and `index.html`. |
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
- **Harvest**: the route follows the reference footage. A strip of standing rice has harvested stubble on both sides, and the combine works around it: up one edge, across the headland, back down the other edge, always turning left. That keeps the standing crop on its left and harvested ground on its right. It drives straight over the low grass bunds that divide the paddy, and drops the straw in a neat row behind it. During the arcs of each turn, the inside track slows and the outside one speeds up.
- **Grain tank**: it starts empty and fills to exactly 100% over two passes, because each clump that's cut adds its share of the tank. Then the truck comes up behind the combine on the stubble, the auger swings out to the right, and the tank empties. Passes 3 and 4 fill it again.
- **Cutaway**: the skin panels fade so grain can be seen moving from the cutter bar through the drum and elevator into the tank, while chopped straw drops out the back.
- **Cameras**: Hero, Front, Left, Right, Rear, Top, Chase and Tank (keys `1`–`8`). Chase and Tank turn with the machine.
- **Record** (`R`): saves the 3D view straight to a video file (H.264 MP4 in Chrome and Edge, WebM elsewhere), with none of the controls in it. **16:9 frame** records at 1920×1080 whatever the window shape, and **Burn in labels & captions** draws the part labels and tour captions into the video. Saving works from the live viewer, a local copy of the HTML file, and the Claude artifact view, where you confirm the save.
- **Hide UI** (`H`) hides the controls for screen capture. The slow-motion slider and the caption toggle help with clean takes.

Keyboard: `Space` harvest · `C` cutaway · `L` labels · `T` tour · `U` unload · `R` record · `H` hide UI.

![Tank cutaway](docs/tank-cutaway.png)

## Licence

Released into the public domain under [CC0 1.0](LICENSE). Use, modify and redistribute the model, viewer and code for any purpose, commercial or not, with no attribution required.
