# Renderer recovery canvas slot

When a backend detaches its canvas during startup failure or GPU recovery, the stage retains a lightweight context-free canvas with the same DOM identity and layer position. A fresh entry retry does not reuse a failed graphics context. A candidate that fails installation restores the preceding renderer bookkeeping and is disposed; the native recovery schedule remains responsible for the next attempt.

The DOM slot is not evidence that a usable renderer is ready. Existing renderer state and recovery diagnostics remain authoritative. Unit tests cover replacement, detached-canvas recovery and preserved overlay order; full physical-device recovery must still be verified independently.
