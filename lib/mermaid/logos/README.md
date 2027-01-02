# Product logos for architecture diagrams

These logos are used in Mermaid architecture diagrams. The file name is the icon name, so `logic-apps.svg` is used as `service flow(logic-apps)["Logic Apps"]`.

## License and attribution

The logos come from the community collection [MicrosoftCloudLogos](https://github.com/loryanstrant/MicrosoftCloudLogos), maintained by loryanstrant and also browsable at [mscloudlogos.com](https://www.mscloudlogos.com). That repository has no license file and asks for no attribution. Its maintainer claims no ownership and states that all logos are the property of Microsoft Corporation.

All logos in this folder are trademarks or copyrighted material of Microsoft Corporation. They are **not** covered by the MIT license of this repository.

Microsoft's terms for its architecture icons ([Azure](https://learn.microsoft.com/azure/architecture/icons/), [Dynamics 365](https://learn.microsoft.com/dynamics365/get-started/icons), [Power Platform](https://learn.microsoft.com/power-platform/guidance/icons), [Fabric](https://learn.microsoft.com/fabric/fundamentals/icons), [Entra](https://learn.microsoft.com/entra/architecture/architecture-icons), [Microsoft 365](https://learn.microsoft.com/microsoft-365/solutions/architecture-icons-templates)) permit copying, distributing, and displaying them in architectural diagrams, training materials, and documentation. Microsoft reserves all other rights. The [Microsoft Trademark and Brand Guidelines](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks) also apply.

- Use a logo only to represent that Microsoft product, with the product name nearby.
- Don't crop, flip, rotate, recolor, or distort a logo.
- Don't reuse these files elsewhere on the site, such as in page headers or marketing material.

Some files in the upstream collection were gathered from websites and screenshots, so their exact origin is unknown.

## Adding a logo

1. Find the file in [MicrosoftCloudLogos](https://github.com/loryanstrant/MicrosoftCloudLogos). Prefer an SVG. Current versions sit in the root of `logos/<product>/`.
2. Import it under a short lowercase name that no line icon in `lib/mermaid/icons.mjs` uses:

   ```bash
   node scripts/import-logos.mjs iot-hub=icons/azure/10182-icon-service-iot-hub.svg
   ```

   The script downloads the file, cleans it up, saves it here, and records it in `sources.json`.

3. Add the name to the "Product logos" table in `.cursor/skills/create-mermaid-diagram/diagram-types.md`.
4. Run `yarn test:diagrams`, then `yarn contentlayer2 build --clearCache`.

SVG files are rebuilt from drawing elements only. The script stops and names the problem when a file contains something it doesn't support. PNG files are scaled down to 96px, because every logo is embedded in the page.

## Refreshing logos

`sources.json` pins one upstream commit. To refresh, change `commit` and run:

```bash
node scripts/import-logos.mjs --force
```

Add `--from <folder>` to read from a local clone of the upstream repository.

To remove a logo, delete its file, its entry in `sources.json`, and its name in the skill docs.
