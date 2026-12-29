// @ts-check
/** Reads the Git repository of the current file. */

/**
 * @typedef {{
 *   protocol: string, resource: string, host: string, port: string,
 *   owner: string, name: string, href: string, url: string,
 * }} GitRemote
 * @typedef {{ name: string, branch: string, remote: GitRemote | null }} GitInfo
 * @typedef {(argv: string[]) => Promise<{ code: number | null, stdout: string }>} Run
 */

/**
 * Parses a remote URL and removes any user name and token in it.
 * @param {string} source
 * @returns {GitRemote | null} null for addresses that are not public, such as local paths
 */
export function parseRemote(source) {
  // The scp form git@host:owner/repo.git. A single letter is a Windows drive.
  const scp = /^(?:[^@/\s]+@)?([^:/\s]{2,}):(?!\/\/)(.+)$/.exec(source);
  /** @type {URL} */
  let url;
  try {
    url = new URL(scp ? `ssh://${scp[1]}/${scp[2].replace(/^\/+/, "")}` : source);
  } catch {
    return null;
  }
  const protocol = url.protocol.slice(0, -1);
  if (!["http", "https", "ssh", "git"].includes(protocol) || !url.hostname) return null;
  const segments = url.pathname.replace(/\/+$/, "").replace(/\.git$/, "").split("/").filter(Boolean);
  const name = segments.pop();
  if (!name) return null;
  const path = [...segments, name].join("/");
  // An SSH port does not work in a web address
  const webHost = protocol === "ssh" || protocol === "git" ? url.hostname : url.host;
  return {
    protocol,
    resource: url.hostname,
    host: url.host,
    port: url.port,
    owner: segments.join("/"),
    name,
    href: `${protocol}://${url.host}/${path}`,
    url: `https://${webHost}/${path}`,
  };
}

/** @param {string} output Output of `git remote -v` */
export function pickRemote(output) {
  const remotes = output.split("\n").flatMap((line) => {
    const match = /^(\S+)\t(.+) \((fetch|push)\)/.exec(line);
    return match ? [{ name: match[1], url: match[2] }] : [];
  });
  const chosen = remotes.find(({ name }) => name === "origin") ?? remotes[0];
  return chosen ? parseRemote(chosen.url) : null;
}

/**
 * @param {Run} run
 * @returns {Promise<GitInfo | null>}
 */
export async function readGit(run) {
  const root = await run(["git", "rev-parse", "--show-toplevel"]);
  if (root.code !== 0) return null;
  const branch = await run(["git", "symbolic-ref", "--short", "-q", "HEAD"]);
  const remotes = await run(["git", "remote", "-v"]);
  return {
    name: root.stdout.trim().split(/[\\/]/).at(-1) ?? "",
    branch: branch.code === 0 ? branch.stdout.trim() : "",
    remote: remotes.code === 0 ? pickRemote(remotes.stdout) : null,
  };
}
