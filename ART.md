# Art direction: "the toy-maker's atlas"
Earth as a satellite sees it, but touchable: real geography and real biome colours, with hand-carved little trees, peaks and dunes standing on it.
People are lathe-turned, lacquered WOODEN TOYS (no skin, no hair, no country clothing). Habitats belong to the country; characters belong to no country.
This must be its own thing: do not imitate any other planet website (no clay planet with a volcano/pond/red-roof village layout, no pond valley, no mushrooms).

- Materials: MeshStandardMaterial roughness .55-.8, metalness 0. Wood = fine lathe rings (procedural bump/canvas), satin sheen. Terrain = matte, painterly. Never neon, never plain untextured primitives.
- Light: one warm key with soft shadows, cool hemisphere fill, light fog per habitat. ACES, sRGB.
- UI palette: ink #17212b, paper #fbf4e4, marigold #f2a33a, indigo #23395d, leaf #3d7a57, kumkum #c8443a. Paper cards, 1px ink-at-12% border, radius 14px, small soft shadow. Passport stamps are rubber-stamp ink (kumkum / indigo), slightly rotated.
- Type: "Baloo 2" 600/700 for headings (has Devanagari), "Mukta" 400/600 for text. Min 15px body. Text contrast >= 4.5:1.
- Copy: short, warm, plain. No emoji as icons in UI (inline SVG instead). No em dashes.
- Motion: eased, calm; respect prefers-reduced-motion. Touch works everywhere (phone first-class): 44px targets, safe-area insets.
- Budgets: 60 fps on integrated GPU, pixelRatio <= 2, < 150 draw calls, < 400k triangles per scene; InstancedMesh for anything repeated.

## Round 2 direction (overrides the above where they differ)
Ayoush prefers cartoon over realism: soft, rounded, colourful CLAY-TOY look everywhere, smooth motion at all times. Real geography, toy rendering. Travellers are small chibi clay figures (about 1 m), big head, stubby limbs, playful non-skin colours.
