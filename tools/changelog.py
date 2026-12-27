#!/usr/bin/env python3
"""Require one changelog entry per PR and collect entries for tagged releases."""

import argparse
import pathlib
import re
import subprocess
import sys

ENTRY_DIR = "changelog/entries/"
START = "<!-- changelog:entries:start -->"
END = "<!-- changelog:entries:end -->"


def git(*args: str) -> str:
    return subprocess.run(["git", *args], text=True, capture_output=True, check=True).stdout.strip()


def entries_changed(base: str, head: str) -> list[str]:
    changed = git("diff", "--diff-filter=A", "--name-only", base, head, "--", ENTRY_DIR)
    return sorted(path for path in changed.splitlines() if path.endswith(".md"))


def validate(path: str, content: str) -> None:
    name = path.removeprefix(ENTRY_DIR)
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*\.md", name):
        raise ValueError(f"Invalid changelog entry name: {path}")
    lines = content.strip().splitlines()
    if not lines or not lines[0].startswith("# ") or not any(line.startswith("- ") and len(line.strip()) >= 12 for line in lines[1:]):
        raise ValueError(f"Changelog entry needs a heading and a meaningful bullet: {path}")


def check_pr(base: str) -> None:
    files = entries_changed(base, "HEAD")
    if not files:
        raise ValueError(f"Every PR must add a new {ENTRY_DIR}<slug>.md file")
    for path in files:
        validate(path, pathlib.Path(path).read_text(encoding="utf-8"))
    print(f"Validated {len(files)} new changelog entry file(s).")


def check_update(base: str, before: str, head: str) -> None:
    """Check each newly pushed, non-merge PR commit; exclude already integrated base commits."""
    owned = set(entries_changed(git("merge-base", base, head), head))
    # A force-with-lease rewrite may make the previous PR head unreachable or absent
    # from this checkout. In that case validate every commit currently owned by the PR.
    previous_is_ancestor = (
        subprocess.run(
            ["git", "merge-base", "--is-ancestor", before, head],
            text=True,
            capture_output=True,
            check=False,
        ).returncode
        == 0
    )
    exclusions = ["^" + base]
    if previous_is_ancestor:
        exclusions.append("^" + before)
    commits = git("rev-list", "--no-merges", head, *exclusions).splitlines()
    for commit in commits:
        paths = set(git("diff-tree", "--no-commit-id", "--name-only", "-r", commit).splitlines())
        if not paths:
            continue
        if not paths.intersection(owned):
            raise ValueError(f"Incremental PR commit {commit} must update its own changelog entry in the same commit")
    print(f"Validated incremental changelog coverage for {len(commits)} new non-merge commit(s).")


def release_notes(tag: str, existing: str) -> str:
    git("rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}")
    try:
        previous = git("describe", "--abbrev=0", "--tags", "--match", "v*", f"{tag}^")
    except subprocess.CalledProcessError:
        previous = ""
    if previous:
        files = entries_changed(previous, tag)
    else:
        files = [path for path in git("ls-tree", "-r", "--name-only", tag, ENTRY_DIR).splitlines() if path.endswith(".md")]
    if not files:
        raise ValueError(f"Release {tag} has no new changelog entries since {previous or 'repository start'}")
    contents = []
    for path in files:
        content = git("show", f"{tag}:{path}")
        validate(path, content)
        contents.append(content.strip())
    block = f"{START}\n## Changes in {tag}\n\n" + "\n\n".join(contents) + f"\n{END}"
    body = pathlib.Path(existing).read_text(encoding="utf-8") if existing else ""
    body = re.sub(re.escape(START) + r".*?" + re.escape(END), "", body, flags=re.DOTALL).strip()
    return (body + "\n\n" if body else "") + block + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check-pr").add_argument("--base", required=True)
    update = commands.add_parser("check-update")
    update.add_argument("--base", required=True)
    update.add_argument("--before", required=True)
    update.add_argument("--head", required=True)
    release = commands.add_parser("release-notes")
    release.add_argument("--tag", required=True)
    release.add_argument("--existing", default="")
    args = parser.parse_args()
    try:
        if args.command == "check-pr":
            check_pr(args.base)
        elif args.command == "check-update":
            check_update(args.base, args.before, args.head)
        else:
            sys.stdout.write(release_notes(args.tag, args.existing))
    except (ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Changelog check failed: {error}\n")


if __name__ == "__main__":
    main()
