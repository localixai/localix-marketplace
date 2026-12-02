# Contributing to Localix Marketplace

Thank you for helping. A change that fits the project's rules goes in fastest, so here is how the
repository works.

## Before you start

- A bug in a plugin or a mini app: open an issue with the bug form, or send the fix with a test
  that failed before it.
- Anything larger than a fix, a new plugin or a new mini app included: open an issue first and say
  the problem and the outcome you want. A change agreed on before it is written is not written
  twice.
- A security problem: never in a public issue. [SECURITY.md](SECURITY.md) says where.
- To list your own mini app or plugin, use [Localix Community](https://github.com/localixai/localix-community).

## Build and check

```sh
bun install                 # also links the mini app kit
bun run check               # the plugins and every mini app: what CI runs
```

```sh
bun run check <app>         # one mini app
bun run check plugins       # claude plugin validate --strict on each plugin
bun run test:plugins        # the tests of plugins/mini-app-authoring
```

Bun only (`.bun-version`). The pre-commit hook checks what is staged. A mini app's screens are
looked at in Localix Studio when its `ui/` changed: the checks do not see the page.

## The rules

[AGENTS.md](AGENTS.md) is the guide. Two formats are never mixed: a plugin
([plugins/README.md](plugins/README.md)) and a mini app ([mini-apps/README.md](mini-apps/README.md)).
A plugin change reaches people only when its `version` is raised in `plugin.json`; a new plugin or
mini app adds its marketplace entry in the same change. Name the rules your change touches in the
pull request.

## Sending a change

- One change a pull request, with its tests, and its line under `[Unreleased]` in
  [CHANGELOG.md](CHANGELOG.md) when a person would notice it.
- Commits in Conventional Commits form (`feat:`, `fix:`, `docs:`, `ci:`), English only.
- The checks pass before review; a hook is never skipped.

By contributing you agree that your work is licensed under the project's licence
([LICENSE](LICENSE)).
