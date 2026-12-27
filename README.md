# Medh 1.2.1
Offline Android field measurement prototype. Uses Capacitor, React, Canvas and PDF.js with an Android shell adapted from the local NakshaPro project. Requires a current Android System WebView. No map data is bundled.

This build restores the 1.2 interface and editing behaviour, with floating action icons and distances at the first split point. Hover or hold an icon to read its name. Android version code 5 allows installation over 1.3 with the same signing key.

## Field workflow
1. Import a PDF or PNG/JPG. Each page has its own scale and layers. Open the top-right gear and select Units to set length and area or add a conversion in feet or square feet. 1 Dismil = 435.6 ft².
2. Gear → Scale → tap two far apart marks → enter known distance. Verify a second known distance. An angled photo needs external perspective correction first.
3. Pinch to zoom and drag to pan. Tap points then tap 1 or Close. Drag corners to adjust, tap an edge to insert. Turn off Snap and Layer snap for free placement. On Vector PDF sheets Snap uses transformed PDF geometry. Imported vector sheets default to Snap on. Existing projects keep their toggle settings. On photos Snap uses nearby dark pixels, including text. Select a point to show the offset four-arrow drag handle. Lengths and Areas independently toggle on-map labels. Layer snap uses visible measured lines and vertices.
4. On an empty layer enable Trace. Tap inside a light plot and inspect the outline before accepting. Along measures the path between two taps on any closed outline. Other path switches direction. Save length creates a new layer.
5. Select an area → Split → tap two boundary locations or tap a side's length label and enter a distance. The ruler in the split controls also lists sides. P1 shows both distances on its edge and below the controls. The padlock fixes the selected area. The square with a plus sets a numeric target. Select P1 or P2, then drag or hold an arrow to slide along the perimeter. Tap a part or its area readout to select it. Fix area locks its current unrounded value without a dialog. To enter a target explicitly use Set area. Selecting the other share releases the lock. The other point adjusts while moving either end. Only simple straight cuts are supported. An invalid move keeps the last valid cut. Split replaces the current part with both results inside the same layer. Tap a part on the map or choose its area in Layers. To divide 10 into 2/4/4, take 2 first, then select the 8 part and split out 4. Dragging a shared corner updates adjoining parts together. Straight outer junctions slide along the perimeter. Adding a point to a common edge inserts it on both sides. Shared points cannot be deleted individually. Existing v1.1 parts reconnect at coincident vertices and edges. Existing gaps are not repaired automatically. Older 1.0 split layers are left as saved.
6. Tap a numbered square to select its layer. Tap + to add a layer, the eye to toggle the current one, or the sliders for layer settings. Undo and Redo float on the canvas. Delete point appears for a selected editable point. On/off and lock are separate. Done returns to the map. Layer geometry and scale are stored locally. Undo history and unfinished split previews are session-only. Deleting the project, clearing data or uninstalling loses measurements.

## Limits
The PDF display background is rendered up to 180 DPI with a 15 MP and 6000 px side cap, also applied to photos. Vector PDF snapping and tracing use PDF path coordinates independently of the display. For Basantpur cadastral sheets the parser uses POL and LIN groups, derives centerlines from AutoCAD triangle strips, joins nearby nodes and finds closed faces. Missing lines, nonstandard paths and unsupported shapes may require manual measurement. Image tracing uses a local 2048 pixel window, follows light regions and simplifies pixel edges. Thin lines, gaps, text and low contrast affect results. Inspect corners at high zoom. The display precision is not a guarantee of field accuracy.

## Build
Node 22+, JDK 21, Android SDK 36. Run in PowerShell from this folder.

    npm ci
    npm test
    node joined.test.js
    node vector-test.mjs ../app/Basantpur-1.pdf ../app/Basantpur-2.pdf
    npm run build
    npx cap sync android
    cd android
    .\gradlew.bat assembleDebug

Optional Chrome touch simulation from project root after build uses an 850×580 sample PNG rendered at 150 DPI from sheet 1 at x=950 y=670. Run in a scratch folder as screenshots are saved to the parent.

    node smoke.mjs ../sample.png ../app/Basantpur-1.pdf ../app/Basantpur-2.pdf
