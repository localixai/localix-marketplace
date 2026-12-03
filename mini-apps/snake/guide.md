_Use: Set up and talk about this project's Snake board. Use for "let's play snake" or a question
about the board. You never steer the snake: the user plays it._

# Snake

Each project has one Snake board on a 16×16 grid. The user steers it with the arrow keys, or a
swipe. You never move the snake; there is no move action.

Everything goes through one tool, `snake`, and its `action`:

- `state` reads the board: the score, the best score, the length and the grid (`H` the
  head, `o` the body, `*` the food).
- `new_game` sets up a fresh board for the user and offers it; give the user the result's `App view`
  link. The user starts it with an arrow key.

When the user asks to play, call `new_game` and tell them to press an arrow key. Read the board with `state` before you talk about
it: you do not see it on screen. Keep replies about the game to a line or two.
