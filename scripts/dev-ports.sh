#!/bin/sh
# Export per-worktree dev ports, derived from a stable hash of the repo root,
# so parallel worktrees do not collide. Sourced by mise (see mise.toml).
root="${MISE_PROJECT_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"
h=$(printf '%s' "$root" | cksum | cut -d' ' -f1)
export VITE_PORT=$((5173 + h % 500))
export WRANGLER_PORT=$((8787 + h % 500))
export E2E_PORT=$((4173 + h % 500))
