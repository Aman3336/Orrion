import { checkout } from '../lib/live-payment.js';
export function POST(request) { return checkout(request); }
