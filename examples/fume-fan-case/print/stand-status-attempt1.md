# Fume fan stand v2 print status (2026-11-20)

Plate: `examples/fume-fan-case/print/fume-fan-stand-v2.gcode.3mf` — stand v2 (square handle hole 28 □), 1 part, base plate on bed, no support. CLI 1h 10m 46s / 56.2 g. Printer 3DP-20P-078, **green PLA AMS A4**, Timelapse On. **No screen recording** this session.

| Time | Step | Result |
|---|---|---|
| 13:19:43 | 1a. Screen capture | OK (`shot.sh` → 3008 pt wide). Accessibility enabled. No BambuStudio process running |
| 13:19:49 | 1b. Test click | `/tmp/clicker 10 10` opened the Apple menu → Esc. OK |
| 13:20:10 | 3. Open file | No other Studio window was open. Executable + absolute path → pid 21315, window `fume-fan-stand-v2.gcode` at {0,30,1504×1662}. Prepare: 1 green part (stand) on Textured PEI, Bambu Lab X2D, PLA Basic, 0.20mm Standard @BBL X2D. No update/login dialog |
| 13:20:30 | 2a. Device tab | 3DP-20P-078 last job `fume-fan-case.gcode` **Finished** 100 %, layer 256/256. Nozzles 23/0, 25/0 °C, bed 22/0 °C → idle |
| 13:20:46 | 2b. Camera (live) | Textured PEI **plate installed**, **bed empty** → OK |
| 13:20:30 | 2c. AMS | A1 white PLA, A2 brown PLA, A3 grey PLA, **A4 dark BLUE PLA** (swatch and remaining bar both blue; yesterday A4 was green). **No green spool in any AMS slot**, Ext unknown (?) |
| 13:21 | **STOP — not sent** | The task requires green PLA in A4, but the AMS reports A4 as blue and no slot is green. Per the skill rule (different colour → do not press Send) I did **not** slice/send. Nothing was sent to the printer; printer idle with an empty bed. Studio window `fume-fan-stand-v2.gcode` (pid 21315) left open on the Device tab |

## Needed from the user

- Load the green PLA spool into AMS A4 (or tell me which slot/colour to use, e.g. A4 blue is fine), then re-run the stand session. If the spool *is* green and only the AMS colour tag is wrong, set the A4 colour to green in Studio/printer, or confirm that the current A4 spool is OK.
