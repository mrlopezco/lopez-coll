# Startup commands

This project requires Yarn. The scripts in `package.json` exit with an error when run through npm. Run all commands from the repository root.

## First-time setup

1. Install Node.js 22.22.1 or later.
2. If the `yarn` command is missing, enable it with Corepack. The repository includes its own Yarn 3.6.1 release.

   ```bash
   npm install -g corepack
   corepack enable
   ```

3. Install dependencies:

   ```bash
   yarn install
   ```

4. Optional: create a `.env` file for analytics, comments, or newsletter keys. See `.env.example` and the [Coolify deployment guide](./deployment/coolify.md) for the available variables.

## Development

```bash
yarn dev
```

`yarn run dev` does the same thing. Open [http://localhost:3000](http://localhost:3000).

## Production build (local)

```bash
yarn build
cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/
yarn start
```

`yarn start` runs the standalone server, which needs the copied `public` and `.next/static` folders to serve images, styles, and scripts. The site is served at [http://localhost:3000](http://localhost:3000).

## Docker (optional)

```bash
docker build -t ignacio-web .
docker run --rm -p 3000:3000 ignacio-web
```

## Other commands

- `yarn lint`: check the code and auto-fix lint and formatting issues.
- `yarn analyze`: build and generate a bundle size report.
- `yarn serve`: run the build with `next start`. Next.js warns that this is unsupported with the standalone output, so prefer `yarn start`.

## Troubleshooting

If `yarn dev` fails with `command not found: next`, run `yarn install`. Do this after pulling changes to `package.json` or `yarn.lock`.
