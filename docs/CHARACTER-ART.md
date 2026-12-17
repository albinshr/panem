# Character images on Panem.io

Every primary and fan player has an illustrated portrait. Use the character’s stable identity key for both the main portrait and roster thumbnails, so the same person remains recognizable across Games. Fan portraits open at full size. A fan-written player who shares a name with a book character still gets a separate portrait.

| Kind of image | When to use it | Where the evidence belongs |
| --- | --- | --- |
| Illustrated face | Default human portrait. Geometry and expressive choices are artistic, not evidence of identity or appearance. | Use explicit, revision-pinned book details from `portrait-notes.ts` first. Where a book is silent, `filmFill` may supply broad styling or skin tone; never copy an actor’s facial features. Otherwise label the drawing as imagined. |
| Object illustration | An identifiable scene or possession connects the **particular character** to the object. | Add the exact person or unlinked tribute ID to `src/data/character-art.ts`. Supply the source basis, a short explanation, and the pinned citation. The drawing is original, not a picture from that source. |

**Building:** `npm run generate:og` generates the face files under `public/images/faces/`, story-object plates under `public/images/characters/` and social cards. There is no third-party avatar service or runtime generation. `npm run build` includes generation and runs the coverage checks. For only the finished-output image audit, run `npm run check:art` after building. Open a sourced record and a reader-created roster at phone width before shipping a visual change.
