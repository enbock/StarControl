import path from 'node:path';
import CopyPlugin from 'copy-webpack-plugin';

const rootDirectory = import.meta.dirname;
const viewDirectory = path.resolve(rootDirectory, 'src/Application/Deck/View');

const typeScriptRule = {
  test: /\.ts$/,
  loader: 'ts-loader',
  options: {
    configFile: 'tsconfig.browser.json',
    compilerOptions: { noEmit: false },
  },
};

const resolution = {
  extensions: ['.ts', '.js'],
  extensionAlias: { '.js': ['.ts', '.js'] },
};

export default [
  {
    name: 'site',
    target: 'web',
    mode: 'production',
    devtool: 'source-map',
    entry: './src/CompositionRoot/BrowserMain.ts',
    output: {
      path: path.resolve(rootDirectory, 'dist/site'),
      filename: 'deck.js',
      clean: true,
    },
    module: { rules: [typeScriptRule] },
    resolve: resolution,
    optimization: {
      minimizeOptions: { css: false, html: false },
    },
    plugins: [
      new CopyPlugin({
        patterns: [
          { from: path.resolve(viewDirectory, 'index.html'), to: 'index.html' },
          { from: path.resolve(viewDirectory, 'manifest.webmanifest'), to: 'manifest.webmanifest' },
          { from: path.resolve(viewDirectory, 'sw.js'), to: 'sw.js' },
          { from: path.resolve(viewDirectory, 'deck.css'), to: 'deck.css' },
          { context: path.resolve(viewDirectory, 'Icons'), from: '*.svg', to: 'icons/[name][ext]' },
          { from: path.resolve(viewDirectory, 'Icons/LICENSE.md'), to: 'icons/LICENSE.md' },
          { context: path.resolve(viewDirectory, 'Fonts'), from: '*.ttf', to: 'fonts/[name][ext]' },
          { from: path.resolve(viewDirectory, 'Fonts/OFL.txt'), to: 'fonts/OFL.txt' },
          { context: path.resolve(viewDirectory, 'Assets'), from: '*.svg', to: 'assets/[name][ext]' },
          { context: path.resolve(viewDirectory, 'AppIcons'), from: '*.png', to: 'app-icons/[name][ext]' },
          { from: path.resolve(viewDirectory, 'AppIcons/LICENSE.md'), to: 'app-icons/LICENSE.md' },
        ],
      }),
    ],
  },
  {
    name: 'harness',
    target: 'web',
    mode: 'production',
    devtool: 'source-map',
    entry: {
      'live-state-harness': './test/functional/fixtures/liveStateHarness.ts',
      'deck-view-harness': './test/functional/fixtures/deckViewHarness.ts',
    },
    output: {
      path: path.resolve(rootDirectory, 'build/harness'),
      filename: '[name].js',
      clean: true,
    },
    module: { rules: [typeScriptRule] },
    resolve: resolution,
  },
];
