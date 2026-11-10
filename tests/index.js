// Entry point so `node --test tests/` works on Node 24+, where a bare directory
// argument is resolved as a module instead of being scanned for test files.
require("./exportFilter.test.js");
