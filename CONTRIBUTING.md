# Contributing

Use Node 22+. Create a focused branch, implement your change, run `npm run check` and `npm test`, and describe the behavior change in a pull request. Keep sample data labeled and avoid live upstream traffic.

Never commit credentials or real wallet keys. Keep “reported metadata” distinct from “verified ownership.” Contributions use the project's MIT license.

Tests live in `test/` and use Node's built-in test runner (`node:test`); add a test next to any behavior you change. Browser-facing modules that must also run under Node should keep DOM access out of their pure functions.
