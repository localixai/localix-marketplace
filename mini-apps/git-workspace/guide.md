_Use: Work with the person's Git repositories: history, commits, branches, stashes and merge
conflicts in the project's folder. Use when the Git tab is open, or they ask what changed, what to
commit, or how to resolve a conflict._

# Work with Git changes

Git gives you no tools. The Git tab is the person's view of the repository of the project it was
opened from; you reach that repository through your own shell (`git`) in the project's folder. You
do not see the tab: when the person points at "this diff" or "this branch", read it yourself.

## Reading the state

Run `git status` first: it lists changed and conflicted files and says whether a merge, rebase,
cherry-pick or bisect is underway. Then `git diff --cached` for what a commit would take,
`git diff` for what it would leave, `git log` and `git show <sha>` for history. A project may hold
several repositories side by side: check you are in the checkout the person means. Do not repeat a
secret you find.

## Conflicts

`git status` lists a conflicted file as `both modified` (or similar); the tab shows it under
**Merge Changes**. The app has no conflict editor of its own: the file opens in the file editor, which
resolves each marker block as current, incoming or both. **Stage as resolved** is `git add <file>`.

To resolve one yourself, read the file, keep what both sides meant (not simply one side), remove
every `<<<<<<<`, `=======`, `>>>>>>>` line (search to be sure), then `git add` that file. The tab
refuses to commit or amend while any conflict remains, so check `git status` is clear first. In a
rebase it offers **Continue**, **Skip** and **Abort**: stage the resolved files, then continue.
Skip drops that patch and Abort backs out of the whole rebase, so those are the person's call.

## Reviewing and changing

Review the scope the person asked for and say which: staged is what a commit would take, unstaged what it
would leave, a branch its changes against the base. Do not edit while reviewing unless asked. Say
what you will run before you change anything. The tab's own rules are the ones to follow:

- **Commit:** the tab commits what is staged and, with nothing staged, stages every change first.
  Look at `git status` and tell the person what goes in. Use `-m` so no editor opens.
- **Pull:** only fast-forward (`git pull --ff-only`). If history has diverged, say so; do not merge
  or rebase on your own.
- **Push:** a plain push. After a rejection the tab offers `--force-with-lease`, never a bare
  `--force`, and only for history the person rewrote. The shell flags `git push --force`, `-f`,
  `--force-with-lease` and `--mirror` as dangerous.
- **Discard, nuke, drop a stash, hard reset, `branch -D`, rewrite history:** the tab confirms
  discard, nuke and stash drop, because Git keeps nothing to recover. Ask first, say which files
  are lost.

The tab picks up your changes (a branch switch, a `git add`) within about two seconds; do not ask
the person to refresh it.
