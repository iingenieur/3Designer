# Fume fan duct v2 print status (2026-11-20 — blue A4)

Plate: `examples/fume-fan-case/print/fume-fan-duct-v2.gcode.3mf` — duct v2 (head seat 57.8 □ R23.9, square handle slot 29), 1 part, rear exhaust grille on bed, no support. CLI 52m 26s / 35.6 g. Printer 3DP-20P-078, **blue PLA AMS A4**. Timelapse On. **No screen recording.**

| Time | Step | Result |
|---|---|---|
| 14:55:27 | 1a. Screen capture | OK (`shot.sh` → 3008 pt wide). One Studio process: pid 21315 = `fume-fan-stand-v2.gcode.3mf` (window `* fume-fan-stand-v2.gcode`, Device → Storage). Monitoring by window capture `screencapture -l <id>` |
| 14:55:37 | 1b. Test click | `/tmp/clicker 10 10` → clicked, Esc. OK |
| 14:56:08 | 2a. Device tab | 3DP-20P-078 last job `fume-fan-stand-v2.gcode` **Finished** 100 %, layer 247/247; nozzles L 47/0 R 36/0 °C, bed 45/0 °C (cooling), chamber 28 °C → idle. AMS (32 %): A1 white, A2 brown, A3 grey, **A4 dark blue PLA** |
| 14:56:08 | 2b. Camera (live) | Textured PEI **plate installed** (outline markings visible), **bed empty** → OK |
| 14:56:48 | 3a. Close other window | Red close button on `* fume-fan-stand-v2.gcode` did nothing (2 tries) → `osascript -e 'quit app "BambuStudio"'` → pid 21315 exited, **no save prompt** (nothing saved) |
| 14:57:06 | 3b. Open file | Executable + absolute path → pid 46628, window `fume-fan-duct-v2.gcode` at {0,30,1504×1662}. Prepare: 1 green duct (grille down) on Textured PEI, Bambu Lab X2D, PLA Basic, 0.20mm Standard @BBL X2D. **No update/login dialog** |
| 14:57:33 | 4a. Slice plate | Sliced, **no "Sync now" warning**. Preview: **11.73 m / 35.54 g, 57m26s**, 256 layers (51.20 mm), main nozzle filament 1 PLA, aux unused. Weight in 28–45 g range |
| 14:57:46 | 4b. Pre-check (before Print plate) | This window's Device tab: printer **3DP-20P-078**, last job stand v2 Finished, idle; camera snapshot 14:57:42 bed still empty. AMS A4 = dark blue PLA. Prepare: project filament 1 PLA Basic (2.9.1 Prepare has no "PLA / A4" chip — slot chosen in Send dialog) |
| 14:58:01 | 4c. Print plate | "Send print job" dialog: `fume-fan-duct-v2.gcode`, **57m26s / 35.54 g**, printer **3DP-20P-078** (Bambu Lab X2D 0.4/0.4mm, Textured PEI). Main Nozzle chip auto-mapped to **PLA / A3 (grey)** ✗ |
| 14:58:23 | 4d. Slot fix | Clicked the chip → AMS grid (A1 white, A2 brown, A3 grey ticked, A4 blue) → clicked **A4** → chip **PLA / A4** with blue spool, preview turned blue. **Timelapse On**, Auto Bed Leveling Auto, Flow Dynamics Auto, Nozzle Offset Off. Saved `print/02-duct-send.png` |
| 14:58:28 | 4e. Send | **Clicked Send** myself (1033,1163 pt) |
| 14:58:52 | 5a. Send result | Studio jumped to Device tab: job **`fume-fan-duct-v2.gcode`** on 3DP-20P-078, 57min26s / 35.54 g, 0 %, layer 0/256, "Cooling chamber", estimated finish **15:55**, bed 47/55 °C (heating), pause/stop active → **sent OK** |

## Device tab progress

| Time | State |
|---|---|
| 15:04:02 | Vibration compensation, 8 %, layer 0/256, -52min, finish 15:56. Nozzle L 179/220 °C, bed 55/55 °C. AMS feed path from **A4 (blue)** highlighted. (Camera snapshot 14:58:43: bed empty) |
| 15:04:44 | **Printing, layer 1/256**, 9 %, -52min, finish **15:56** (first seen; OCR watcher `/tmp/ductwatch.sh` on the Studio window, 10 s) |
| 15:06:20 | First-layer camera (stream started with the play button 15:04:51, user idle ≥6 min, Studio already front): low front view; **blue** square first-layer outline under the toolhead at the back of the bed, blue calibration line at the right edge; no blobs/strings/lifting visible. Saved `recordings/32-duct-camera-1506.jpg` |
| 15:14:27 | Printing, 25 %, layer 8/256 (grille), -43min, finish 15:57 |
| 15:29:56 | Printing, 51 %, layer 82/256, -27min, finish 15:56 |
| 15:34:36 | Printing, 60 %, layer 112/256, -22min, finish 15:56 |
| 15:44:41 | Printing, 78 %, layer 177/256, -12min, finish 15:56 |
| 15:54:46 | Printing, 96 %, layer 240/256, -2min. Camera stream had auto-closed ("no activity") → Studio activated (user idle 27 min), play clicked 15:54:54 |
| ≈15:56–15:57:26 | **Finished** 100 %, layer 256/256 (57min26s / 35.54 g) — first seen 15:57:26 |
| 15:57:29 | Post-finish camera (live): **blue duct on the bed**, centred on the plate outline, square box with the round head seat visible inside and the handle slot on the right side; walls clean and straight, no stringing/warping/lifting visible. Saved `recordings/32-duct-camera-1557.jpg` |
| 15:57:47 | 5b. Timelapse | Device → Storage opened on External ("storage not inserted" message) → **Internal**. Newest thumbnail (2026-11-20) = blue duct. **Select** → ticked the newest thumbnail only → **Download** (not Delete) → "Download finished" |
| 15:58:29 | 5c. Timelapse file | New `~/Downloads/video_2026-11-20_14-05-47_4.mp4` (5.4 MB, 1920×1080, 12.2 s; name uses the printer clock) → moved to **`examples/fume-fan-case/recordings/42-duct-timelapse.mp4`**. Quick Look frame: blue duct box on the plate, clean walls, no stringing/warping visible |

## Result

- **Printed OK** in dark blue PLA (AMS A4) on 3DP-20P-078: `fume-fan-duct-v2.gcode`, GUI 57m26s / 35.54 g (CLI 52m 26s / 35.6 g), 256 layers, Timelapse On. Sent 14:58:28, printing from 15:04:44, Finished ≈15:56–15:57.
- Send dialog had auto-mapped to **A3 grey** again; changed to **A4 blue** before Send.
- Camera: `recordings/32-duct-camera-1506.jpg` (first layer), `recordings/32-duct-camera-1557.jpg` (finished duct on the bed — **part is still on the plate**, take it off before the next print).
- Timelapse: `recordings/42-duct-timelapse.mp4`. Send dialog capture: `print/02-duct-send.png`.
- Stand-v2 window was closed with `quit app` (red button didn't respond), no save prompt. Nothing deleted on the printer, no processes killed, no screen recording, no commit. Studio window `fume-fan-duct-v2.gcode` (pid 46628) left open on Device → Storage → Internal.
