# NodeBB

Node.js forum. JavaScript (CommonJS), Express, socket.io; the database layer in src/database supports MongoDB, Redis and PostgreSQL.
- Server code lives in src/, client modules in public/src/, tests in test/ (Mocha).
- Run the tests of the area you change: NODE_ENV=test TEST_ENV=development npx mocha test/<file>.js
- Keep the existing code style: async/await, small functions, no comments that restate the code.
- Database access goes through the db module (require('./database')), never through a driver directly.
- Plugin hooks keep their names and argument shapes; other code depends on them.
- Add or update a test in test/ for every behaviour you change.
- Do not add dependencies. Do not edit package.json or install/package.json.
- Run npx eslint on the files you touched.
