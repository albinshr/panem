# Character images on Panem.io

Adding a person or tribute does not require a photo. Every primary dossier gets an original SVG and a stable file URL; fan rosters get compact inline marks. The same linked person keeps their identity across Games. Name collisions and characters in fan-written accounts do not imply a shared identity.

| Kind of image | When to use it | Where the evidence belongs |
| --- | --- | --- |
| Object illustration | An identifiable scene or possession connects the **particular character** to the object. | Add the exact person or unlinked tribute ID to `src/data/character-art.ts`. Supply the source basis, a short explanation, and the pinned citation. The drawing is original, not a picture from that source. |
| Archive mark | Default when no object has been reviewed, including unnamed tributes. | Generated from the stable record key, not from estimated physical features. It is an identifier, not an official district emblem or portrait. |
| Film cast photo | A casting credit and an individually reusable image of that actor have both been verified. | Use `src/data/cast-references.ts` and the checklist below. Never use a cast photo as evidence about a book character’s appearance. |

**Adding a photo:** verify the individual file’s license, author, original source, and the casting credit. A wiki or API serving a photograph does not automatically license it. Store a small local derivative, preserve the original aspect ratio, and record the credit, license link, source revision, and changes in `public/cast-references/CREDITS.txt`. Show the credit beside the image, use descriptive alt text, and set intrinsic dimensions. Do not hotlink, infer identity from a name, or substitute promotional stills without documented reuse rights.

**Building:** `npm run generate:og` creates the primary SVGs under `public/images/characters/` and the corresponding social cards. `npm run build` includes generation and runs the coverage checks. For only the finished-output image audit, run `npm run check:art` after building. Open a sourced record, an unpictured tribute and a reader-created roster at phone width before shipping a visual change.
