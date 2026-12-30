# Tuta client (tutanota)

TypeScript with Mithril. Client code lives in src/ (api/worker is the crypto and entity layer); tests are under test/tests and mirror src/.
- Run the tests: cd test && node test api (worker and api layer) or node test client (UI layer).
- Typecheck with npx tsc --noEmit before you finish.
- Keep the existing style: classes with explicit dependencies, no new global state, no comments that restate the code.
- Entities and type models under src/common/api/entities are generated; do not edit them by hand.
- Do not add dependencies. Do not edit package.json or package-lock.json.
- Add or update a test for every behaviour you change.
- Keep exported names and signatures stable; both apps import from src/common.
