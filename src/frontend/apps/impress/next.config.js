const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const { InjectManifest } = require('workbox-webpack-plugin');

const { version } = require('./package.json');

const copyDotLottieWasm = () => {
  let dotLottieWebEntry;
  try {
    dotLottieWebEntry = require.resolve('@lottiefiles/dotlottie-web');
  } catch {
    try {
      const dotLottieReactDir = path.dirname(
        require.resolve('@lottiefiles/dotlottie-react'),
      );
      dotLottieWebEntry = require.resolve('@lottiefiles/dotlottie-web', {
        paths: [dotLottieReactDir],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Unable to resolve @lottiefiles/dotlottie-web to copy dotlottie-player.wasm: ${message}`,
      );
    }
  }

  const wasmSource = path.join(
    path.dirname(dotLottieWebEntry),
    'dotlottie-player.wasm',
  );

  if (!fs.existsSync(wasmSource)) {
    throw new Error(
      `Expected dotlottie-player.wasm at ${wasmSource}, but the file was not found.`,
    );
  }

  const wasmDest = path.join(__dirname, 'public', 'dotlottie-player.wasm');
  fs.mkdirSync(path.dirname(wasmDest), { recursive: true });
  fs.copyFileSync(wasmSource, wasmDest);
};

copyDotLottieWasm();

const buildId = crypto.randomBytes(256).toString('hex').slice(0, 8);

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['docs.127.0.0.1.nip.io'],
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  compiler: {
    // Enables the styled-components SWC transform
    styledComponents: true,
  },
  experimental: {
    // Next.js 16.3 defaults `next build` to the `tsc` CLI, which type-checks the
    // whole tsconfig project (test files included) and chokes on vitest globals.
    // Keep the compiler-API checker, which skips test files. Safe on TypeScript 6.
    useTypeScriptCli: false,
  },
  generateBuildId: () => buildId,
  env: {
    NEXT_PUBLIC_BUILD_ID: buildId,
    NEXT_PUBLIC_APP_VERSION: version,
  },
  /**
   * In dev mode, Next.js doesn't use Webpack, but Turbopack.
   */
  turbopack: {
    rules: {
      '*.svg': {
        loaders: ['@svgr/webpack'],
        as: '*.js',
      },
    },
  },
  webpack(config, { isServer }) {
    // Grab the existing rule that handles SVG imports
    const fileLoaderRule = config.module.rules.find((rule) =>
      rule.test?.test?.('.svg'),
    );

    config.module.rules.push(
      // Reapply the existing rule, but only for svg imports ending in ?url
      {
        ...fileLoaderRule,
        test: /\.svg$/i,
        resourceQuery: /url/, // *.svg?url
      },
      // Convert all other *.svg imports to React components
      {
        test: /\.svg$/i,
        issuer: fileLoaderRule.issuer,
        resourceQuery: { not: [...fileLoaderRule.resourceQuery.not, /url/] }, // exclude if *.svg?url
        use: ['@svgr/webpack'],
      },
    );

    if (!isServer && process.env.NEXT_PUBLIC_SW_DEACTIVATED !== 'true') {
      config.plugins.push(
        new InjectManifest({
          swSrc: './src/features/service-worker/service-worker.ts',
          swDest: '../public/service-worker.js',
          include: [
            ({ asset }) => {
              return !!asset.name.match(/.*(static).*/);
            },
          ],
        }),
      );
    }

    // Modify the file loader rule to ignore *.svg, since we have it handled now.
    fileLoaderRule.exclude = /\.svg$/i;

    return config;
  },
};

module.exports = nextConfig;
