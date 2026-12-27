# Fairy-Max

Fairy-Max is a small chess and chess-variant engine by H.G. Muller. It speaks the XBoard (WinBoard) protocol and can also be used directly in a terminal. This repository is a fork of [RMKirkpatrick/fairymax](https://github.com/RMKirkpatrick/fairymax), version 5.0b-3.

The plain-text [README](README) holds the original notes by H.G. Muller.

## Play with a graphical interface

You can also play games with Fairy-Max in the browser, without installing anything: [fairymax-playground.silitho.workers.dev](https://fairymax-playground.silitho.workers.dev). Choose Fairy-Max for White or Black in the **New game** dialog, or select it in the **Engine** tab for analysis. There Fairy-Max plays standard chess, Capablanca chess and many other variants; the playground README [lists them and the exceptions](https://github.com/silitho/fairymax-Playground#variants-fairy-max-plays). The source is in [silitho/fairymax-Playground](https://github.com/silitho/fairymax-Playground), a fork of fairyground.

## Build

The instructions below were tested on macOS (Apple Silicon, Apple clang). On Linux (Ubuntu 24.04, GCC and Clang), `make` and `make install` were tested.

```bash
gcc -std=gnu89 -O2 -w fairymax.c -o data/fairymax
```

- `-std=gnu89`: the source is written in old-style C.
- `-w`: hides compiler warnings.

The engine reads its piece and variant definitions from `fmax.ini`. By default it looks in the current directory, so the command above puts the program next to `data/fmax.ini`.

To start the engine from any directory, set the location of the data files when you build (the path must not contain spaces):

```bash
gcc -std=gnu89 -O2 -w -DFAIRYDIR="\"$(pwd)/data\"" fairymax.c -o fairymax
```

Use the `fmax.ini` from this repository. It has to match the program version.

## Install

```bash
make
sudo make install
```

This installs `fairymax`, `shamax` and `maxqi` to `/usr/local/bin`, their data files to `/usr/local/share/games/fairymax`, the man page and the XBoard plugin files. `sudo make uninstall` removes them.

To install somewhere else, give the same `prefix` to both commands, because the location of the data files is built into the programs. The path must not contain spaces. If you already ran `make` with another `prefix`, run `make clean` first.

```bash
make prefix="$HOME/.local"
make install prefix="$HOME/.local"
```

`make` also builds the man page and needs `pod2man`, which comes with Perl.

## Run

```bash
cd data && ./fairymax
```

A first game (you play White, the engine plays Black):

```
new
e2e4
p
quit
```

## Entering moves

Give the start square and the target square: `e2e4`, `g1f3`. Castle by moving the king: `e1g1`. To promote, add the piece letter as a fifth character: `a7a8n` (knight). Without a letter you get a queen.

## Reading the board (`p`)

The engine prints its own piece symbols. Rank 8 is at the top, rank 1 at the bottom. Ignore the empty rows below the board.

| Piece | White | Black |
|---|---|---|
| King | `K` | `n` |
| Queen | `W` | `w` |
| Rook | `E` | `e` |
| Bishop | `R` | `r` |
| Knight | `B` | `b` |
| Pawn | `*` | `+` |

This table applies to normal chess from the initial position. Variants and positions set up with `edit` can show other symbols.

## Commands

| Command | Effect |
|---|---|
| `new` | new game of normal chess, engine plays Black |
| `p` | show the board |
| `force` | engine plays neither side, you move for both |
| `go` | engine takes the side to move |
| `white` / `black` | give White or Black the move, engine plays the other side |
| `undo` / `remove` | take back one half-move or one full move |
| `hint` | suggest a move |
| `st N` | nominal time of N seconds per move |
| `sd N` | limit the search depth |
| `level MOVES MINUTES INCREMENT` | time control, for example `level 40 5 0` |
| `time N` | remaining time in centiseconds |
| `post` / `nopost` | show or hide thinking output |
| `variant NAME` | load a variant |
| `edit` | set up a position (see below) |
| `memory N` | hash table size in MB |
| `option Name=Value` | `Resign`, `Resign Threshold`, `Ini File` |
| `ping N` | the engine answers `pong N` |
| `protover N` | list the protocol features |
| `quit` | exit |

## Variants

Enter `new` first, then `variant`:

```
new
variant capablanca
p
```

The reverse order does not work, because `new` loads normal chess again. Other names include `gothic` and `shatranj`. All of them are listed in `data/fmax.ini` on the lines starting with `Game:`.

If the engine answers `telluser variant NAME not supported`, that name is not defined in `fmax.ini`.

## Setting up a position

```
new
edit
#
Ke1
Qd1
c
Ke8
.
```

`#` clears the board, `c` switches the color (White comes first), `.` ends the input. The engine then plays neither side; enter `go` to make it move.

## Command line arguments

`fairymax [NUMBER] [INI_FILE]`: the number sets the hash table size (2 to the power of NUMBER entries), the file replaces `fmax.ini`. A variant name cannot be given here. `fairymax -v` prints the version.

## Data files

| File in `data/` | Purpose |
|---|---|
| `fmax.ini` | pieces and variants for Fairy-Max and ShaMax |
| `qmax.ini` | pieces and setup for MaxQi, the Xiangqi (Chinese chess) engine built from `maxqi.c` |
| `makruk.hash` | scored positions that help with difficult Makruk mates, loaded with the variant `makruk` |
| `fairymax.eng` | XBoard plugin file: registers Fairy-Max and lists its variants |
| `shamax.eng` | XBoard plugin file for ShaMax, the Shatranj build (`-DSHATRANJ`) |
| `maxqi.eng` | XBoard plugin file for MaxQi |
| `logo.png` | engine logo shown by XBoard |

## Changes in this fork

This fork reports the version `5.0b-3`, so it can be told apart from the original `5.0b`. See [changelog](changelog).

`MaxMoves` and `TimeInc` are now initialized. Without this, a build with Apple clang at `-O1` or higher answered `resign { refuses own move }` instead of moving, unless `st` or `level` had been sent first.

`option Clear Hash` now clears the whole hash table, not just its first entry.

Since `5.0b-2`:

- `make` also works with current compilers (`-std=gnu89` in the Makefile).
- `memory` with 2048 MB or more no longer hangs.
- With no time left, or with `go` before `new`, the engine moves instead of resigning.
- Long values for `option` settings no longer overflow their buffers.
- Two out-of-bounds reads in the piece tables are fixed.
- A stalemate reached by `go` is reported as stalemate.
- The man page source has no formatting errors.

Since `5.0b-3`:

- MaxQi: `memory` with 2048 MB no longer hangs, and `memory 0` no longer crashes.
- MaxQi: the time control variables are initialized.
