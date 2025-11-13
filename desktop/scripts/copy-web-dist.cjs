const path = require('path');
const fs = require('fs-extra');

async function copyWebDist() {
  const source = path.resolve(__dirname, '..', '..', 'my-app', 'dist');
  const destination = path.resolve(__dirname, '..', 'web', 'dist');

  if (!fs.existsSync(source)) {
    console.error(`Expected web build at ${source}. Run "npm --prefix ../my-app run build" first.`);
    process.exit(1);
  }

  await fs.remove(destination);
  await fs.ensureDir(destination);
  await fs.copy(source, destination, { overwrite: true });

  console.log(`Copied web dist from ${source} to ${destination}`);
}

copyWebDist().catch((error) => {
  console.error(error);
  process.exit(1);
});

