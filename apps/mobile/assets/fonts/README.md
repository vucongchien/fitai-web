# FITAI fonts

Static Android TTF instances of the Latin variable fonts the web app shipped in `src/assets/fonts` before it moved to Vietnamese-capable Google Fonts:

- Anybody: width 87, weight 680, registered as `FitaiDisplay` at weight 700.
- Atkinson Hyperlegible Next: weights 400 and 600, registered as `FitaiBody`.

Converted from those WOFF2 variable fonts (see Git history) using fontTools 4.66.0 (`TTFont`, `instantiateVariableFont`, `flavor=None`). These checked-in assets require no conversion tools during installation or CI. Both families use SIL OFL 1.1; the accompanying OFL files preserve their authorship and license. The full license text is also embedded in each TTF's name-table license entry (13), so it ships inside the APK.
