# Changelog

All notable changes to Localix Marketplace are written here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). A release's section is its GitHub
release's notes, word for word. Releases before this file are on the
[releases page](https://github.com/localixai/localix-marketplace/releases).

## [Unreleased]

### Changed

- Every game is played against the agent in the project's chat: Chess, Checkers, Battleship,
  Tic-Tac-Toe and Rock Paper Scissors lose the decision-model opponent and its menu, and 2048's
  **Watch** hands the board to the chat agent only.
- Learning Studio's commands fill `${arguments}`, the one argument a mini app command now takes,
  and run as slash commands in the agent's chat (`/mcp__localix-studio__learning__create` in Claude
  Code). `mini-app-authoring` 0.11.1 teaches the command as `{ description, prompt }` and the
  kit's current components.

### Removed

- Snake's **Model plays**: the person steers, and the agent reads the board and starts a game.
- Recall's AI check of typed answers (and its setting) and its model fallback for deck
  suggestions: an exact answer is graded Good, anything else the person grades.
- `mini-app-authoring` 0.11.1: the build skill and the game example teach `askAgent` and the
  agent's turn, with no decision model or opponent choice.

[Unreleased]: https://github.com/localixai/localix-marketplace/compare/v0.3.1...HEAD
