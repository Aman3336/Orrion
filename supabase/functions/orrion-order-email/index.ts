import {orderEmailWorker} from './worker.mjs';

Deno.serve(orderEmailWorker({
  supabaseUrl:Deno.env.get('SUPABASE_URL'),
  serviceKey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  dispatchSecret:Deno.env.get('ORRION_EMAIL_DISPATCH_SECRET'),
  apiKey:Deno.env.get('RESEND_API_KEY'),
  from:Deno.env.get('ORRION_EMAIL_FROM'),
}));
