# Security

## Reporting a vulnerability

Please report it privately through
[GitHub's security advisories](https://github.com/localixai/localix-marketplace/security/advisories/new),
never in a public issue. Say what an attacker can do and how to reproduce it. You will get an
answer within a week; a fix goes out as a patch release with credit to you, unless you prefer
otherwise.

Only the latest release is supported.

## What Localix Marketplace can reach

- It is the source of Localix's own plugins and mini apps. A plugin is in Claude Code's format and
  holds no Localix code; a mini app has screens and a native backend that Localix Studio runs.
  A report about one of them names it and its version.
- A `v*` tag releases the mini app marketplace, signed.
- Nothing is built into Localix Studio from this repository; Studio installs from it like from
  any other source.
