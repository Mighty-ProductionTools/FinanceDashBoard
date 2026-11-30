import { handle } from '../server/access.js';
export default { fetch(request) { return handle(request, process.env, fetch); } };
