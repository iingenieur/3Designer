# Fume fan case print send status (2026-11-19)

Plate: `examples/fume-fan-case/print/fume-fan-case.gcode.3mf` — duct + funnel + stand, one plate, no support. CLI 3h 30m / 142.3 g. Printer 3DP-20P-078, white PLA AMS A1, Timelapse On. Screen recording of the Studio window only (left half).

| Time | Step | Result |
|---|---|---|
| 15:04:14 | 1. Screen capture / test click | OK (`screencapture -x /tmp/t.png`); `/tmp/clicker 10 10` OK → Esc. Studio 02.09.01.70 not running |
| 15:04:50 | Window layout | Warp "fume fan case print" moved to right half {1504,30,1504×1662}. Studio launched without file (pid 52709) for the Device check, before recording |
| 15:05:10 | Dialog | "Configuration update — BBL 2.9.0.83, install?" → **Cancel** (not installed) |
| 15:05:23 | 2. Device tab | 3DP-20P-078 last job "Design Headphone Stand "Swing" - Quickprint" **Finished** 100 %, layer 500/500. Nozzles L 24/0 R 25/0 °C, bed 22/0 °C, chamber 22 °C → idle. AMS (37 % humidity): A1 **white** PLA (remaining bar ≈ 88 % of the spool → well above 150 g), A2 **brown** (not black — spool changed), A3 grey, A4 green |
| 15:06:30 | 2b. Camera (live) | Textured PEI **plate installed** (outline markings visible), **bed empty** → OK |
