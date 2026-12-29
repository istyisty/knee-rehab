#!/bin/sh
# Build against a fake backend and serve it for the qa scripts.
cd "$(dirname "$0")/.." || exit 1
VITE_SUPABASE_URL=http://mock.test VITE_SUPABASE_ANON_KEY=anon npm run build || exit 1
exec npx vite preview --port 4173
