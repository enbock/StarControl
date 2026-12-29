import path from 'node:path';
import CopyPlugin from 'copy-webpack-plugin';

const viewDirectory = path.resolve(import.meta.dirname, 'src/Application/Deck/View');

export default {
  target: 'web',
  mode: 'production',
  devtool: 'source-map',
  entry: './src/CompositionRoot/BrowserMain.ts',
  output: {
    path: path.resolve(import.meta.dirname, 'dist/site'),
    filename: 'deck.js',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        loader: 'ts-loader',
        options: {
          configFile: 'tsconfig.browser.json',
          compilerOptions: { noEmit: false },
        },
      },
    ],
  },
  resolve: {
    extensions: ['.ts', '.js'],
    extensionAlias: { '.js': ['.ts', '.js'] },
  },
  optimization: {
    minimizeOptions: { css: false, html: false },
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        { from: path.resolve(viewDirectory, 'index.html'), to: 'index.html' },
        { from: path.resolve(viewDirectory, 'deck.css'), to: 'deck.css' },
      ],
    }),
  ],
};
