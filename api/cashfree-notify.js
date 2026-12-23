import { notify } from '../lib/live-payment.js';
export function POST(request) { return notify(request); }
