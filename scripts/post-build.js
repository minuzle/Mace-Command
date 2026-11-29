const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const projectRoot = path.resolve(__dirname, '..');
const pkgPath = path.join(projectRoot, 'package.json');
const distDir = path.join(projectRoot, 'dist');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--notes' || token === '-n') {
      args.notes = argv[++i] || '';
    } else if (token.startsWith('--notes=')) {
      args.notes = token.slice('--notes='.length);
    } else if (token === '--url' || token === '-u') {
      args.url = argv[++i] || '';
    } else if (token.startsWith('--url=')) {
      args.url = token.slice('--url='.length);
    }
  }
  return args;
}

function askQuestion(rl, promptText, defaultValue) {
  return new Promise((resolve) => {
    const suffix = defaultValue ? ` [${defaultValue}]` : '';
    rl.question(`${promptText}${suffix}: `, (answer) => {
      const trimmed = String(answer || '').trim();
      resolve(trimmed || defaultValue || '');
    });
  });
}

async function run() {
  if (!fs.existsSync(pkgPath)) {
    console.error(`Post-build failed: package.json not found at ${pkgPath}`);
    process.exit(1);
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const version = String(pkg.version || '').trim();
  const exeName = `Mace Command Setup ${version}.exe`;
  const exePath = path.join(distDir, exeName);

  if (!fs.existsSync(exePath)) {
    console.error(`Post-build failed: installer not found at ${exePath}`);
    process.exit(1);
  }

  const fileBuffer = fs.readFileSync(exePath);
  const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex').toLowerCase();

  const cliArgs = parseArgs(process.argv.slice(2));
  const envNotes = process.env.MACE_UPDATE_NOTES ? String(process.env.MACE_UPDATE_NOTES).trim() : '';
  const envUrl = process.env.MACE_UPDATE_DOWNLOAD_URL
    ? String(process.env.MACE_UPDATE_DOWNLOAD_URL).trim()
    : '';

  const fallbackNotes = cliArgs.notes || envNotes || `Mace Command v${version}`;
  const fallbackUrl =
    cliArgs.url ||
    envUrl ||
    `https://example.com/mace-command/${encodeURIComponent(exeName)}`;

  let notes = fallbackNotes;
  let downloadUrl = fallbackUrl;

  const shouldPrompt =
    !cliArgs.notes &&
    !cliArgs.url &&
    !envNotes &&
    !envUrl &&
    process.stdin.isTTY &&
    process.stdout.isTTY;

  if (shouldPrompt) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    try {
      notes = await askQuestion(rl, 'Release notes', fallbackNotes);
      downloadUrl = await askQuestion(rl, 'Direct installer downloadUrl', fallbackUrl);
    } finally {
      rl.close();
    }
  }

  const manifest = {
    version,
    notes,
    downloadUrl,
    sha256
  };

  const latestJsonPath = path.join(distDir, 'latest.json');
  fs.writeFileSync(latestJsonPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Generated ${latestJsonPath}`);
  console.log(`  version:     ${version}`);
  console.log(`  notes:       ${notes}`);
  console.log(`  downloadUrl: ${downloadUrl}`);
  console.log(`  sha256:      ${sha256}`);
}

run().catch((err) => {
  console.error('Post-build error:', err);
  process.exit(1);
});