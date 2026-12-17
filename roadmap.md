# API recovery
- [x] Identify the production error in Cloud logs.
- [x] Move game initialization into request scope and add regression coverage.
- [x] Run tests and verify the preview API.
- [x] Publish and confirm production /api/config returns JSON (HTTP 200).

# Game loading recovery
- [x] Reproduce the blocked game frame in the browser.
- [x] Correct the embedding policy and verify the game finishes loading (Unity lobby visible and loading overlay absent).

# Shop capes
- [x] Restore all cape entries and mark purchases unavailable without changing owned equipment.
- [x] Verify cape previews and unavailable purchases (eleven visible cape entries, disabled purchase, four passing tests).

# Mobile practice
- [x] Add an in-game restart button that preserves fullscreen and practice mode.
- [x] Add a practice timer that starts with actual movement and resets/stops on a coin or death.
- [x] Verify touch restart in fullscreen, portrait/landscape layouts, real coin reset and eight passing tests (death reset covered by regression test).