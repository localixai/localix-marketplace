# Games with your agent

Open **Chess**, **Checkers**, **Battleship**, **Tic-Tac-Toe** or **Rock Paper Scissors** from the
workbench rail of a project. Each project has its own saved game, whichever chat you play from. A
new game starts the next round.

## Your opponent

The agent in the project's chat plays against you: each move wakes the chat open in the project,
and its agent answers through the game's tool. When it cannot answer, a card over the top of the
board says why and offers **Ask again**; a move that takes too long gets the same card. A failed request shows there too, with **Retry**. The
row above the board keeps its height in every state, so the board does not move.

These captures show legal saved demo positions in the actual workbenches. They demonstrate the board
and its controls; no model was called to produce the opponent’s moves.

## Chess

Click a piece to see its legal destinations, then choose a square. Promotion asks which piece the
pawn becomes. Your colour alternates between games, and the board faces your side.

![A chess position with a selected bishop and its legal destinations](../mini-apps/chess/docs/assets/chess--2026-10-08.png)

## Checkers

The board uses Russian draughts rules. Select a piece and follow its available moves and captures.
The turn indicator keeps the human and agent’s moves in order.

![A checkers position with a selected piece and available destinations](../mini-apps/checkers/docs/assets/checkers--2026-10-08.png)

## Battleship

Choose a square in the agent’s waters. The board shows the result while your own fleet remains
visible separately; the opponent’s hidden fleet is not sent to the browser.

![Battleship with shot results in the agent’s waters beside the player’s fleet](../mini-apps/battleship/docs/assets/battleship--2026-10-08.png)

## Tic-Tac-Toe

Choose an empty cell to play X. The result appears on the board when the game ends, with the table’s
score and a new game action.

![A finished tic-tac-toe game with a winning row and the result](../mini-apps/tic-tac-toe/docs/assets/tic-tac-toe--2026-10-08.png)

## Rock Paper Scissors

Pick rock, paper or scissors. Whoever opens a round seals the move first, and the other side sees
only a digest until it has chosen too. When the agent opens, its card stays face down on the table.
After your pick, both moves are revealed, and the table checks the
agent's move against the digest it showed you. Openers alternate from round to round.

For a tile puzzle you play or watch the agent play, see [2048](../mini-apps/game-2048/docs/game-2048.md); for Snake, which
you play yourself, see [Snake](../mini-apps/snake/docs/snake.md).
