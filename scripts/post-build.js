const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const pkgPath = path.join(projectRoot, 'package.json');
const distDir = path.join(projectRoot, 'dist');

const GITHUB_OWNER = 'minuzle';
const GITHUB_REPO = 'Mace-Command';

function run() {
  if (!fs.existsSync(pkgPath)) {
    console.error(`Post-build failed: package.json not found at ${pkgPath}`);
    process.exit(1);
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const version = String(pkg.version || '').trim();
  if (!version) {
    console.error('Post-build failed: version missing in package.json');
    process.exit(1);
  }

  const exeName = `Mace Command Setup ${version}.exe`;
  const exePath = path.join(distDir, exeName);

  if (!fs.existsSync(exePath)) {
    console.error(`Post-build failed: installer not found at ${exePath}`);
    process.exit(1);
  }

  const fileBuffer = fs.readFileSync(exePath);
  const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex').toLowerCase();

  const tag = `v${version}`;
  const githubAssetName = exeName.replace(/\s+/g, '.');
  const downloadUrl =
    process.env.MACE_UPDATE_DOWNLOAD_URL && String(process.env.MACE_UPDATE_DOWNLOAD_URL).trim()
      ? String(process.env.MACE_UPDATE_DOWNLOAD_URL).trim()
      : `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/download/${tag}/${githubAssetName}`;

  const notes =
    process.env.MACE_UPDATE_NOTES && String(process.env.MACE_UPDATE_NOTES).trim()
      ? String(process.env.MACE_UPDATE_NOTES).trim()
      : `Mace Command ${tag}`;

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

  const shouldPublish =
    process.argv.includes('--publish') ||
    ['1', 'true', 'yes'].includes(String(process.env.MACE_PUBLISH_RELEASE || '').toLowerCase());

  if (!shouldPublish) {
    return;
  }

  const repoSlug = `${GITHUB_OWNER}/${GITHUB_REPO}`;
  let releaseExists = false;

  try {
    execFileSync('gh', ['release', 'view', tag, '--repo', repoSlug], {
      cwd: projectRoot,
      stdio: 'ignore'
    });
    releaseExists = true;
  } catch {
    releaseExists = false;
  }

  if (releaseExists) {
    console.log(`Uploading assets to existing GitHub release ${tag}...`);
    execFileSync('gh', ['release', 'upload', tag, exePath, latestJsonPath, '--repo', repoSlug, '--clobber'], {
      cwd: projectRoot,
      stdio: 'inherit'
    });
  } else {
    console.log(`Creating GitHub release ${tag} and uploading assets...`);
    execFileSync(
      'gh',
      [
        'release',
        'create',
        tag,
        exePath,
        latestJsonPath,
        '--repo',
        repoSlug,
        '--title',
        `Mace Command ${tag}`,
        '--notes',
        notes
      ],
      {
        cwd: projectRoot,
        stdio: 'inherit'
      }
    );
  }

  console.log(`Published release ${tag} to https://github.com/${repoSlug}/releases/latest`);
}

run();