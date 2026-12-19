// Download the protobuf definitions this web app uses from NSPanelManager and
// record which upstream commit they came from in src/proto/UPSTREAM.
//
//   npm run proto:sync              -> latest commit on the devel branch
//   npm run proto:sync -- <ref>     -> a branch, tag or commit sha
//
// `npm run proto:sync` runs `proto:generate` afterwards to rebuild src/generated/.

import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "NSPManager/NSPanelManager";
const PROTO_DIR = "docker/protobuf";
const FILES = ["protobuf_nspanel.proto", "protobuf_nspanel_entity.proto"];

const ref = process.argv[2] ?? "devel";
const outDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "proto",
);

async function get(url, accept) {
  const res = await fetch(url, { headers: accept ? { accept } : {} });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return res;
}

// Resolve the ref to a commit sha first, so every file comes from the same commit.
const commit = await (
  await get(
    `https://api.github.com/repos/${REPO}/commits/${encodeURIComponent(ref)}`,
    "application/vnd.github+json",
  )
).json();
const sha = commit.sha;
const date = commit.commit.committer.date;

for (const file of FILES) {
  const text = await (
    await get(`https://raw.githubusercontent.com/${REPO}/${sha}/${PROTO_DIR}/${file}`)
  ).text();
  await writeFile(path.join(outDir, file), text);
  console.log(`✓ ${file}`);
}

await writeFile(
  path.join(outDir, "UPSTREAM"),
  [
    `# Do not edit by hand: written by \`npm run proto:sync\`.`,
    `repo=${REPO}`,
    `ref=${ref}`,
    `commit=${sha}`,
    `date=${date}`,
    "",
  ].join("\n"),
);
console.log(`Synced from ${REPO}@${ref} (${sha.slice(0, 7)}, ${date})`);
