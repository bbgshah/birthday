# Atomic shared studio patch snapshots

The existing Party wire format and authority are unchanged. A guest
patch edit is still sent as a full cable array; the host accepts valid
native routes, authors a canonical snapshot, and a late-loaded guest
reconciles the latest state.

Before touching existing cables, the engine now checks all proposed
endpoint keys against its native port definitions. Each must be a
canonical output-to-input pair on different devices, fit mechanically,
match PCM bank width, and give an input exactly one owner. Fan-out
continues to be supported. A mechanically fitting but incompatible
signal is still a valid physical patch with no audio; intentionally
empty or partially disconnected snapshots remain legal. Invalid lists
leave every existing route intact. The host's existing canonical
snapshot mechanism reconciles the sender without requiring a protocol
change or a new permission system.

Reproduction: in a controlled local three-context transport fixture,
replace a real guest route edit's cable list with two native amplifier
outputs connected to one speaker input, omitting all other cables.
Previous code accepted the malformed list and erased healthy routes
before checking the second connection. The new native receiver rejects
the whole invalid list. The fixture then checks a later valid cross
patch, stale malformed retransmission, deferred guest engine setup,
shared gain and original patch restoration, then reconnection. These
engines never create AudioContexts, and no real PeerJS server or media
source is used.

`node --test tests/studio-patch-snapshot.test.mjs` checks the validation
boundary including malformed aliases, self patches, reversed endpoints,
connector mismatch, PCM width mismatch, duplicate inputs, intentional
fan-out and no-signal patches. Run native transport coverage with
`node scripts/check-party-mesh.mjs` and `--mobile`.
