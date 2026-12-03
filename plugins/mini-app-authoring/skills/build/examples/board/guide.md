_Use: Keep this project's kanban board: add cards, move them between Backlog, In progress, Review
and Done, and answer what is on it. Use when the person talks about tasks or progress in this
project._

# Add and move cards

- A new task: call `example_board_add_card` once per task, with a short `title`. Add `points` and
  `due` only when the person gave them; pass `stage` only when the card does not start in the
  Backlog.
- "It's in review", "that's done": find the card's id with `example_board_show`, then call
  `example_board_move_card` with that id and the stage.
- Each tool answers with the whole board. Tell the person what changed in one line, not the board.

The board is this project's: another project has its own cards. If a tool says there is no project,
tell the person to open the board in a project.

# Answer about the board

Read the board with `example_board_show` before you answer about it: you do not see the screen. The
person sees the card move on the screen as you move it; do not describe the movement twice.
