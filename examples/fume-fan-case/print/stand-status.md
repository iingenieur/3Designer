# Fume fan stand v2 print status (2026-11-20, attempt 2 — blue A4)

Plate: `examples/fume-fan-case/print/fume-fan-stand-v2.gcode.3mf` — stand v2 (square handle hole 28 □), 1 part, base plate on bed, no support. CLI 1h 10m 46s / 56.2 g. Printer 3DP-20P-078, **dark blue PLA AMS A4** (user confirmed after attempt 1, `stand-status-attempt1.md`). Timelapse On. **No screen recording.**

| Time | Step | Result |
|---|---|---|
| 13:29:34 | 1a. Screen capture | OK (`shot.sh` → 3008 pt wide). Accessibility enabled. One Studio process: pid 21315 = `fume-fan-stand-v2.gcode.3mf` (left by attempt 1) → reuse that window, no other file windows |
| 13:29:42 | 1b. Test click | `/tmp/clicker 10 10` → clicked, Esc. OK |
| 13:29:42 | 2a. Device tab | 3DP-20P-078 last job `fume-fan-case.gcode` **Finished** 100 %, layer 256/256; nozzles 23/0, 25/0 °C, bed 22/0 °C → idle. AMS: A1 white, A2 brown, A3 grey, **A4 dark blue PLA** |
| 13:30:01 | 2b. Camera (live) | Textured PEI **plate installed**, **bed empty** → OK |
| 13:30:34 | 3. File / Slice | Reused pid 21315 window `fume-fan-stand-v2.gcode` (same file, no other file window, no update/login dialog). Slice plate → **no Sync now warning**. Preview: **18.50 m / 56.06 g, 1h16m**, 247 layers (49.40 mm), main nozzle filament 1 PLA Basic, aux unused. Weight in 45–70 g range. Printer preset Bambu Lab X2D, Textured PEI |
| 13:30:44 | 4a. Print plate | "Send print job" dialog: `fume-fan-stand-v2.gcode`, **1h16m / 56.06 g**, printer **3DP-20P-078** (Bambu Lab X2D 0.4/0.4mm, Textured PEI). Main Nozzle chip auto-mapped to **PLA / A3 (grey)** ✗ |
| 13:31:00 | 4b. Slot fix | Clicked the chip → AMS grid (A1 white, A2 brown, A3 grey with the current-selection tick, A4 blue) → clicked **A4** → chip **PLA / A4** with blue spool, preview turned blue. **Timelapse On**, Auto Bed Leveling Auto, Flow Dynamics Auto, Nozzle Offset Off |
| 13:31:06 | 4c. Send | **Clicked Send** myself (1033,1163 pt) |
| 13:31:18 | 5a. Send result | Studio jumped to Device tab: job **`fume-fan-stand-v2.gcode`** on 3DP-20P-078, 1h15min46s / 56.06 g, 0 %, layer 0/247, estimated finish **14:46**, bed 22/55 °C (heating), pause/stop active → **sent OK** |

## Device tab progress

| Time | State |
|---|---|
| 13:32:30 | Homing toolhead, 0 %, layer 0/247, -1h15min, finish 14:46. Camera live, bed empty. (Monitoring by window capture `screencapture -l <Studio window>` — works even if other apps cover Studio; no focus stealing) |
| 13:37:15 | Auto bed leveling, 0 %, layer 0/247, finish 14:51. Bed empty |
| 13:39:24 | **Printing, layer 1/247**, 8 %, -1h9min, finish **14:48**. First-layer camera: **blue** perimeter of the rounded base plate with the round hole outline at the back of the bed, start of solid infill at the right corner, calibration line at the right edge; flat, no blobs/strings/lifting. Saved `recordings/31-stand-camera-1339.jpg` |
| 13:49:36 | Printing, 21 %, layer 3/247 (base plate), -59min, finish 14:48 |
| 14:04 | Printing, 41 %, layer 21/247, -44min, finish 14:48 |
| 14:20 | Printing, 61 %, layer 24/247, -29min, finish 14:48 (camera stream auto-paused) |
| 14:35 | Printing, 79 %, layer 88/247, -15min, finish 14:50 |
| 14:50 | Printing, 99 %, layer 241/247, almost complete |
| ≈14:50–14:52:30 | **Finished** 100 %, layer 247/247 (1h15min46s / 56.06 g) — first seen 14:52:30 (capture after the 99 % check at ≈14:50) |
| 14:53 | Post-finish camera (stream restarted with the play button; Studio activated once): Live view shows the **bed empty** — no stand on the plate. The part had apparently already been taken off (by the user) when the stream came back ≈1–3 min after finish, so no photo of the finished part on the bed. Saved `recordings/31-stand-camera-1453.jpg` |
| 14:53:30 | 5b. Timelapse | Device → Storage → **Internal** (waited for user input idle ≥8 s before clicking; user was typing in Warp). Newest thumbnail (2026-11-20) = blue stand. Clicking the thumbnail alone did nothing → **Select** → ticked the newest thumbnail only → **Download** (not Delete) → "Download finished" |
| 14:54 | 5c. Timelapse file | New `~/Downloads/video_2026-11-20_12-37-42_4.mp4` (5.3 MB, 1920×1080, 11.8 s; name uses the printer clock, −1 h vs local) → moved to **`examples/fume-fan-case/recordings/41-stand-timelapse.mp4`**. Quick Look frame: blue stand (rounded base plate + angled square-hole handle socket) on the plate, clean, no stringing/warping visible |

## Result

- **Printed OK** in dark blue PLA (AMS A4) on 3DP-20P-078: `fume-fan-stand-v2.gcode`, GUI 1h16m / 56.06 g (CLI 1h 10m 46s / 56.2 g), 247 layers, Timelapse On. Sent 13:31, printing from 13:39, Finished ≈14:50.
- Send dialog had auto-mapped to **A3 grey**; changed to **A4 blue** before Send.
- Camera: `recordings/31-stand-camera-1339.jpg` (first layer), `recordings/31-stand-camera-1453.jpg` (after finish — bed already empty, part had been taken off).
- Timelapse: `recordings/41-stand-timelapse.mp4`.
- Nothing deleted on the printer, no processes killed, no screen recording, no commit. Studio window `fume-fan-stand-v2.gcode` (pid 21315) left open on Device → Storage.
