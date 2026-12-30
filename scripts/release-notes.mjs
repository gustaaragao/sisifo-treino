import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const CONVENTIONAL_RE = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;

export function parseSemver(ver) {
  const cleaned = String(ver || '').trim().replace(/^v/i, '').split(/[+-]/)[0];
  const m = cleaned.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return { major: 1, minor: 0, patch: 0 };
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

export function bumpSemver(currentVersion, bumpType) {
  const { major, minor, patch } = parseSemver(currentVersion);
  if (bumpType === 'major') return `${major + 1}.0.0`;
  if (bumpType === 'minor') return `${major}.${minor + 1}.0`;
  if (bumpType === 'patch') return `${major}.${minor}.${patch + 1}`;
  return `${major}.${minor}.${patch}`;
}

/**
 * Gera um versionCode Android estritamente crescente a partir do SemVer:
 * ex.: 1.0.0 -> 10000, 1.1.0 -> 10100, 1.2.3 -> 10203, 2.0.0 -> 20000.
 */
export function computeAndroidVersionCode(version) {
  const { major, minor, patch } = parseSemver(version);
  return Math.max(1, major * 10000 + minor * 100 + patch);
}

export function parseCommitEntry(entry) {
  const hash = String(entry.hash || '').slice(0, 7);
  const subject = String(entry.subject || '').trim();
  const body = String(entry.body || '').trim();
  const m = subject.match(CONVENTIONAL_RE);

  const type = m ? m[1].toLowerCase() : 'other';
  const scope = m && m[2] ? m[2].trim() : '';
  const bang = Boolean(m && m[3]);
  const description = m ? m[4].trim() : subject;
  const breaking = bang || /^BREAKING[ -]CHANGE:/m.test(body);
  const isReleaseCommit = type === 'chore' && scope.toLowerCase() === 'release';

  return { hash, subject, body, type, scope, breaking, description, isReleaseCommit };
}

export function determineBumpType(commits) {
  const relevant = commits.filter((c) => !c.isReleaseCommit);
  if (!relevant.length) return 'none';

  if (relevant.some((c) => c.breaking)) return 'major';
  if (relevant.some((c) => c.type === 'feat')) return 'minor';
  if (relevant.some((c) => ['fix', 'perf', 'refactor', 'style'].includes(c.type))) return 'patch';
  return 'none';
}

export function formatReleaseNotes({ version, previousTag = null, commits = [], dateISO = new Date().toISOString() }) {
  const dateStr = dateISO.slice(0, 10);
  const filtered = commits.filter((c) => !c.isReleaseCommit);

  const buckets = {
    breaking: [],
    feat: [],
    fix: [],
    improve: [],
    other: []
  };

  for (const c of filtered) {
    const scopePrefix = c.scope ? `**${c.scope}:** ` : '';
    const line = `- ${scopePrefix}${c.description} (\`${c.hash}\`)`;
    if (c.breaking) buckets.breaking.push(line);
    else if (c.type === 'feat') buckets.feat.push(line);
    else if (c.type === 'fix') buckets.fix.push(line);
    else if (['perf', 'refactor', 'style'].includes(c.type)) buckets.improve.push(line);
    else buckets.other.push(line);
  }

  const sections = [];
  sections.push(`## v${version} (${dateStr})`);
  if (previousTag) {
    sections.push(`> Alterações desde \`${previousTag}\`.`);
  }

  if (buckets.breaking.length) {
    sections.push(`### ⚠️ Mudanças incompatíveis\n${buckets.breaking.join('\n')}`);
  }
  if (buckets.feat.length) {
    sections.push(`### ✨ Novidades\n${buckets.feat.join('\n')}`);
  }
  if (buckets.fix.length) {
    sections.push(`### 🐛 Correções\n${buckets.fix.join('\n')}`);
  }
  if (buckets.improve.length) {
    sections.push(`### ⚡ Melhorias e Visual\n${buckets.improve.join('\n')}`);
  }
  if (buckets.other.length) {
    sections.push(`### 🔧 Manutenção e Documentação\n${buckets.other.join('\n')}`);
  }
  if (!filtered.length) {
    sections.push('- Release de manutenção.');
  }

  return sections.join('\n\n') + '\n';
}

function runGit(args, cwd = ROOT) {
  try {
    return execSync(`git ${args}`, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

export function getLatestVersionTag(cwd = ROOT) {
  const tags = runGit('tag -l "v*" --sort=-v:refname', cwd);
  if (!tags) return null;
  return tags.split('\n').map((t) => t.trim()).find(Boolean) || null;
}

export function readCommitsSince(tag = null, cwd = ROOT) {
  const range = tag ? `${tag}..HEAD` : 'HEAD';
  const sepField = '\x1f';
  const sepRec = '\x1e';
  const raw = runGit(`log ${range} --pretty=format:%H${sepField}%s${sepField}%b${sepRec}`, cwd);
  if (!raw) return [];

  return raw
    .split(sepRec)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash = '', subject = '', body = ''] = chunk.split(sepField);
      return parseCommitEntry({ hash, subject, body });
    });
}

export function analyzeRelease({ forcedBump = 'auto', cwd = ROOT } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
  const previousTag = getLatestVersionTag(cwd);
  const baseVersion = previousTag ? previousTag.replace(/^v/i, '') : (pkg.version || '1.0.0');
  const commits = readCommitsSince(previousTag, cwd);

  const headSubject = commits[0]?.subject || '';
  const skipRequested = /\[skip release\]|\[no release\]/i.test(headSubject) || Boolean(commits[0]?.isReleaseCommit);

  const autoBump = determineBumpType(commits);
  const bump = forcedBump && forcedBump !== 'auto' ? forcedBump : autoBump;

  const shouldRelease = forcedBump && forcedBump !== 'auto'
    ? true
    : (!skipRequested && bump !== 'none');

  const nextVersion = shouldRelease
    ? (previousTag ? bumpSemver(baseVersion, bump) : (bump === 'none' ? baseVersion : bumpSemver(baseVersion, bump)))
    : baseVersion;

  const versionCode = computeAndroidVersionCode(nextVersion);
  const tagName = `v${nextVersion}`;
  const notes = formatReleaseNotes({
    version: nextVersion,
    previousTag,
    commits
  });

  return {
    shouldRelease,
    skipRequested,
    previousTag,
    baseVersion,
    bump,
    nextVersion,
    tagName,
    versionCode,
    commitCount: commits.filter((c) => !c.isReleaseCommit).length,
    notes
  };
}

export function applyReleaseVersionFiles(analysis, cwd = ROOT) {
  const pkgPath = path.join(cwd, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.version = analysis.nextVersion;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

  const twaPath = path.join(cwd, 'twa-manifest.json');
  if (fs.existsSync(twaPath)) {
    const twa = JSON.parse(fs.readFileSync(twaPath, 'utf8'));
    twa.appVersionName = analysis.nextVersion;
    twa.appVersionCode = analysis.versionCode;
    fs.writeFileSync(twaPath, JSON.stringify(twa, null, 2) + '\n', 'utf8');
  }

  const changelogPath = path.join(cwd, 'CHANGELOG.md');
  const header = '# Changelog — Sísifo Treino\n\nTodas as mudanças notáveis deste projeto são documentadas automaticamente aqui.\n\n';
  let existingBody = '';
  if (fs.existsSync(changelogPath)) {
    const raw = fs.readFileSync(changelogPath, 'utf8');
    const firstHeading = raw.indexOf('\n## ');
    existingBody = firstHeading >= 0 ? raw.slice(firstHeading + 1).trimStart() : '';
  }
  const updatedChangelog = `${header}${analysis.notes}\n${existingBody}`.trimEnd() + '\n';
  fs.writeFileSync(changelogPath, updatedChangelog, 'utf8');
}

function parseCliArgs(argv) {
  const out = { mode: 'preview', bump: 'auto', notesOut: null, githubOutput: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--analyze') out.mode = 'analyze';
    else if (arg === '--apply') out.mode = 'apply';
    else if (arg === '--preview') out.mode = 'preview';
    else if (arg === '--bump' && argv[i + 1]) out.bump = argv[++i];
    else if (arg === '--notes-out' && argv[i + 1]) out.notesOut = argv[++i];
    else if (arg === '--github-output' && argv[i + 1]) out.githubOutput = argv[++i];
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cli = parseCliArgs(process.argv.slice(2));
  const analysis = analyzeRelease({ forcedBump: cli.bump });

  if (cli.notesOut) {
    fs.mkdirSync(path.dirname(path.resolve(cli.notesOut)), { recursive: true });
    fs.writeFileSync(cli.notesOut, analysis.notes, 'utf8');
  }

  if (cli.githubOutput) {
    const lines = [
      `should_release=${analysis.shouldRelease}`,
      `bump=${analysis.bump}`,
      `previous_tag=${analysis.previousTag || ''}`,
      `version=${analysis.nextVersion}`,
      `tag_name=${analysis.tagName}`,
      `version_code=${analysis.versionCode}`,
      `commit_count=${analysis.commitCount}`
    ];
    fs.appendFileSync(cli.githubOutput, lines.join('\n') + '\n', 'utf8');
  }

  if (cli.mode === 'apply') {
    if (!analysis.shouldRelease) {
      console.log('Nenhuma mudança liberável encontrada. Nada foi alterado.');
      process.exit(0);
    }
    applyReleaseVersionFiles(analysis);
    console.log(`Arquivos atualizados para ${analysis.tagName} (versionCode ${analysis.versionCode}).`);
  } else if (cli.mode === 'analyze') {
    console.log(JSON.stringify({
      shouldRelease: analysis.shouldRelease,
      previousTag: analysis.previousTag,
      bump: analysis.bump,
      nextVersion: analysis.nextVersion,
      tagName: analysis.tagName,
      versionCode: analysis.versionCode,
      commitCount: analysis.commitCount
    }, null, 2));
  } else {
    console.log(`Última tag: ${analysis.previousTag || '(nenhuma)'}`);
    console.log(`Bump detectado: ${analysis.bump} | Liberar: ${analysis.shouldRelease}`);
    console.log(`Próxima versão: ${analysis.tagName} (Android versionCode: ${analysis.versionCode})`);
    console.log('\n--- Preview das Notas ---\n');
    console.log(analysis.notes);
  }
}
