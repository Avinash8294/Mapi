// Serve the module worker with a JavaScript MIME type in Android WebView.
export default {
  build: {
    rollupOptions: {
      output: {
        assetFileNames(asset) {
          return asset.names?.some((name) => name.endsWith(".mjs"))
            ? "assets/[name]-[hash].js"
            : "assets/[name]-[hash][extname]";
        },
      },
    },
  },
};
