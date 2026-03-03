// PostCSS config — used by build.mjs programmatically, not the CLI.
// Exported so IDEs and other tooling can pick it up too.
export default {
  plugins: {
    autoprefixer: {},
    cssnano: {
      preset: [
        'default',
        {
          // Keep license comments in case any 3rd-party CSS is added later
          discardComments: { removeAll: true },
          // Normalise whitespace aggressively
          normalizeWhitespace: true,
        },
      ],
    },
  },
};
