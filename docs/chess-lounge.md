# Southeast chess lounge

From the entrance drive take the south art atelier approach, then turn north
onto the new stone path. The glass pavilion is separate from the original
house, north of the atelier and south of the east tree avenue.

## Play

Use either of the table seats, or stand beside the board. White moves first.
Tap one of the movable pieces, then a green destination ring. The board
supports legal king safety, ordinary captures, castling, en passant,
all four promotion choices (Q, R, B, N), checkmate and stalemate. For a
promotion, choose the physical piece button that appears on your side.
The casual table automatically declares insufficient-material, threefold
repetition and 50-move draws. It is a shared two-player board, without an
AI opponent or external chess service.

The brass control at either end starts a new round. Room lights are controlled
by the physical entrance switch, Phone Home, or the house power bank. The
board remains playable without lights. Two pairs of spectator seats are
provided separately from the board.

## Rendering and synchronization

Both piece colors share six instanced geometries, using compact tessellation
on mobile. Board highlights and contact shadows use instanced meshes; most
architecture is static batched geometry. The six room fixtures are baked
into the estate's fixed light volume, with an independent breaker and local
compact/HD reflection captures.

The host owns authoritative board state; each move includes the exact board
revision and sends only a small numeric action. A stale or conflicting action
cannot mutate a newer round. A newly joined player receives the complete
position, castling rights, en-passant target, draw history and revision.
Valid host snapshots replace speculative guest moves; local selection and
promotion choices remain private. Existing north library draughts is
unchanged.

After changing room geometry or fixtures, regenerate the fixed probe volume,
compact reflection atlas and chess compact/HD captures. Validate npm test,
tsc --noEmit, node scripts/check-chess-tree-bounds.mjs and
node scripts/check-chess-lounge.mjs (also --mobile).
