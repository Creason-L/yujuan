# Yujuan · Multicolor filament planner

[简体中文](README.md) · **English**　|　[Download the latest release](https://github.com/Creason-L/yujuan/releases/latest)

Can two spools with 100 g of usable filament each print three lampshades that need 60 g apiece? Only two, if each shade must finish on a single spool. Yujuan works out how many complete sets you can print, which spool to load for each plate and how much extra filament you need.

**Download `index.html`, open it in a browser and select English in the top right.** The same file works offline in either language. No installation, account or server is required to run it. Calculations and slice summaries stay on your device. For the examples, documentation and tests, download and extract `yujuan.zip`.

**Language and saved work**　Choose **中文** or **English** to switch the interface, printout and CSV headings. The first launch defaults to Chinese. Where browser storage is available, Yujuan remembers your choice. Changing languages preserves weights, your own labels and the selected plan. Both languages use the same JSON format. Select **Save project** before closing or reloading. Reloading brings back the demo.

## Try the desk lamp demo

The target is three sets. Each set uses three plates for the shade, base and badge. The reserve is 5 g per spool. All nine plates together need 303 g of filament.

| Action | Expected result |
| --- | --- |
| Start with the demo | The two Lilac PLA spools have 200 g available for a total demand of 180 g. Each can print only one shade, so the plan covers 2 sets and 6 plates. |
| Select **Preview with extra spools** | The third shade needs 60 g on one spool. With the reserve, the new spool needs at least 65 g net. The plan now covers 9 plates. |
| Change A1 gross weight from 325 to 345 g | Subtracting the 220 g empty spool and the 5 g reserve leaves 120 g. A1 can now print two shades, so you can complete all 3 sets with the spools on hand. |

For a smaller example, use **Open project** to load [Split spools](examples/split.en.json). Spools A and B each have 40 g available, but the single plate needs 60 g. The result is 0 / 1 set. Change A’s gross weight to 65 g to reach 1 / 1 set.

## Plan your own print

1. Select **New** and enter the number of sets and the reserve per spool. Group interchangeable spools together. Use separate groups for different materials, colors or independent feed slots.
2. Enter each spool’s gross weight and its empty weight. If you know the net weight, enter it under **Gross (g)** and use 0 under **Empty (g)**. Available weight is gross weight minus empty weight and reserve, with a minimum of zero.
3. Enter the plates for one complete set. For each color, use your slicer’s total grams including purging, supports and the wipe tower. Enter 0 for unused colors. Alternatively, import the sliced plates first and then enter your inventory.
4. Review the plate plan. Print it or export the current view as CSV. The remaining net weight includes any unused reserve. Use JSON to resume editing.

A spool can supply multiple plates. Each material on a single plate must come from one spool. For each group that runs short, Yujuan estimates the smallest net weight for one extra spool, including its reserve. If that exceeds the size of a real spool, enter the actual spools and recalculate. The estimate does not cover automatic spool changes, print failures, scale errors or unplanned waste.

## Compatibility and limits

| Feature | Details |
| --- | --- |
| Browser | A recent desktop Edge or Chrome is recommended. The app uses JavaScript, `Array.prototype.at` and `String.prototype.replaceAll`. Check file handling and printing on other browsers and mobile devices. |
| Inputs | 1–30 sets, 1–12 plates per set, 1–8 groups and up to 24 spools. Enter 0–100,000 g with up to two decimal places. Imported weights round up to 0.01 g. |
| Project files | UTF-8 JSON under 500,000 bytes. Group names, spool IDs and plate names must be unique within each list. The group index `m` starts at zero. The weights in `g` follow group order. |
| Sliced files | A sliced Bambu Studio `.gcode.3mf` file must contain `Metadata/slice_info.config` with `used_g`, `type` and `color` for each filament. The summary must be under 2,000,000 bytes both before and after compression. |
| Compression | Standard ZIP with stored or Deflate entries. Deflate requires `DecompressionStream('deflate-raw')`. ZIP64, encrypted files and unsliced models are unsupported. You can always enter the weights manually. |
| Search | The planner stops at the target quantity. If it reaches the search limit, it reports a confirmed lower bound and withholds unverified extra spool estimates. |

**Save your project before importing sliced files.** A successful import replaces both your plate list and inventory. Choose up to 12 files at once. Their plates form one set. Enter your target, reserve and spool weights again. Matching material and color values merge across plates. Split duplicate feed slots on a plate into separate groups manually. Check the plate count, materials and weights against your slicer.

## Verification

Run the following from the project directory with Node.js 24. It requires no third-party packages. You only need Node.js for the tests.

```sh
node verify.cjs
```

Expect five lines starting with `PASS`. The script runs the app’s inline code, checks both languages, plan changes, CSV, JSON and slice summaries, and compares the solver with 6,075 exhaustively enumerated cases. See [browser checks and reproducible packaging](docs/verification.en.md) for the manual steps and how to rebuild the ZIP.
