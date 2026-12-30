# Verify and package Yujuan

[简体中文](verification.md) · **English**　|　[Back to the project](../README.en.md)

## Automated checks

Run `node verify.cjs` from the project directory with Node.js 24. No network connection or external package is required. A successful run prints five lines starting with `PASS`. A failed assertion returns a nonzero exit status.

1. Run the inline script with a small simulated document. Check startup, the six- and nine-plate views, CSV headers and escaping, live weight changes, JSON round trips, invalid inputs and disabled exports when no sets fit.
2. Read the stored and Deflate ZIP fixtures. Compare the decoded XML with the expected text and reject a corrupted checksum or invalid archive. The test substitutes a minimal XML interface for the browser parser.
3. Test both languages, singular and plural labels, validation, the active plan, user edits and names restored from JSON. Check that the preference survives a reload where supported and switching still works when storage is unavailable.
4. Enumerate 6,075 single-group cases with two spools of 0–8 g usable each, two plate requirements of 1–5 g each and 1–3 target sets. Independently try each plate on A, B or one extra spool. Compare the maximum complete sets, minimum extra weight and assigned capacity. The desk lamp demo covers multiple colors.

## Offline browser checks

Extract the ZIP into an empty folder. Disconnect from the network, open `yujuan/index.html` and select **English**. These are the expected browser results.

| Action | Expected result |
| --- | --- |
| Export the demo as CSV, then choose **Preview with extra spools** and export again | Initially 2 / 3 sets, with a suggested 65 g net spool of Lilac PLA. The two files contain 6 and 9 data rows, excluding the header. Only the second uses an extra spool. |
| Select **中文**, then **English** | The preview stays at 9 plates. The table headings switch between 套次, 打印盘, 合计 g and Set, Plate, Total (g). |
| Rename the project using both languages and switch languages | The custom name remains intact. Reloading restores the demo and keeps your language choice if browser storage is available. |
| Change A1 gross weight to 345 g. Save, reload and open the saved JSON | Reloading shows 2 sets. Reopening the JSON restores 3 sets. Print preview should list 9 plates. |
| Open [Split spools](../examples/split.en.json) | 0 / 1 set with export disabled for the on-hand plan. Change A to 65 g to get 1 / 1 set. |
| Import the [stored](../examples/stored.gcode.3mf) and [Deflate](../examples/deflate.gcode.3mf) fixtures together | Two plates and two groups. Each plate needs 15.01 g PLA and 2.2 g PETG. With zero initial stock and a 5 g reserve, the new spools need 35.02 g and 9.4 g net. |
| Return to the demo and change target sets to 31, then 3 | The invalid value shows a warning and hides the plan. The plan returns when the target is valid. |
| Narrow the viewport to about 390 px | The results stack below the inputs. Wide tables scroll horizontally within their panels. |

The two 3MF fixtures contain synthetic summaries only. They contain no models or printer commands. They cannot be printed. Compare real files with the slicer’s per-plate usage before printing.

## Rebuild the release ZIP

Use Python 3.13 and Node.js 24. From the project root, run the following commands.

```sh
node verify.cjs
python release.py ../yujuan-check.zip
```

The packaging script uses an explicit file list, a fixed order, timestamps and permissions, and uncompressed ZIP entries. It extracts to a temporary directory, compares every file and reruns the tests before creating the output and printing its SHA-256. Use a fresh destination name. Unchanged input bytes should reproduce the same checksum.

Use the contents of the extracted `yujuan` directory as the repository root. Keep `.gitattributes` to preserve HTML line endings and binary fixtures.
