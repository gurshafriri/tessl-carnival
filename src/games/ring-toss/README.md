# Ring Toss

Land rings on the necks of the bottles at the back of the booth.

## How to play

- Move the mouse to aim, and click to throw a ring at the crosshair.
- The crosshair sways left and right of the pointer, so time your throw.
- You have 8 rings, thrown one at a time. The round ends when the last ring has landed.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when it lands within 14 px of a bottle's neck. The bottles stand in
three rows of five, and bottles further back score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `bottleAt`,
  `swayAt`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
