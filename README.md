# Little Keys Piano PWA
# Little Keys Piano PWA

A small, offline-ready piano for little music makers. No build step or external audio files are needed.

## Run and install

Serve this directory over HTTPS (for example with GitHub Pages), or locally with `python3 -m http.server 3000`, and open it in Chrome. On a Samsung tablet, use Chrome's **Add to Home screen** or **Install app** menu. Visit once while online and wait for the page to finish loading before using it offline. Service workers, Web MIDI, and wake lock require a secure context (HTTPS or localhost); they may also depend on browser and device support. Wake lock is requested after interaction and can be released by the browser or operating system.

For GitHub Pages, publish the repository root. All paths are relative, including the service worker scope, so a repository subpath works. When deploying changes to cached assets, increment the `CACHE` version in `sw.js` so installed devices receive the update.

## Play

Choose a song and tap the glowing keys in order. Listen to Song plays a demonstration; Free Play lets you play any key; Reset returns to the beginning of the selected song. Choose a sound above the keyboard. Compatible USB MIDI controllers can play notes G3 through E5 after the browser grants MIDI access.

## Add songs

Hold the **little keys.** title for three seconds to open the parent corner. Enter a name and either comma-separated notes (for example `C4, E4, G4`) or a Standard MIDI `.mid` file exported from MuseScore. The importer chooses the non-percussion track with the highest average playable pitch, uses the highest note for simultaneous notes, and skips notes outside G3–E5. Complex arrangements may need editing in MuseScore first. Added songs are stored in the browser's local storage on that device, not synced, and can be removed in the parent corner. Clearing site data removes them.

To change the built-in library, edit `songs.json`. Each item has an `id`, `title`, `subtitle`, `emoji`, `color` (`blue`, `lavender`, `peach`, `pink`, or `yellow`), and an array of note names. Notes must be within G3–E5. Increment the service-worker cache version when publishing an updated library.
