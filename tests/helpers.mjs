import { db } from '../src/main/resources/static/PLUSTWENTY/js/services/store.js';
import { finance } from '../src/main/resources/static/PLUSTWENTY/js/core/finance.js';
import { RULES } from '../src/main/resources/static/PLUSTWENTY/js/core/rules.js';
export { db, finance, RULES };
export const iso = days => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    const pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
