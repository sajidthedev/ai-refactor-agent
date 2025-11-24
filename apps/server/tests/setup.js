"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = require("dotenv");
(0, dotenv_1.config)({ path: '.env.test' });
const mockFn = () => { };
global.console = {
    ...console,
    log: mockFn,
    debug: mockFn,
    info: mockFn,
    warn: mockFn,
    error: mockFn,
};
process.env['NODE_ENV'] = 'test';
process.env['DATABASE_URL'] =
    process.env['DATABASE_URL'] ||
        'postgresql://test:test@localhost:5432/test_db';
process.env['REDIS_URL'] = process.env['REDIS_URL'] || 'redis://localhost:6379';
//# sourceMappingURL=setup.js.map