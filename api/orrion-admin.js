import { readFileSync } from 'node:fs';

const {url, publishableKey} = JSON.parse(readFileSync(new URL('../dist/data/account-config.json', import.meta.url)));
const headers = {'Cache-Control':'private, no-store', 'Content-Type':'application/json'};
const error = (message,status) => Response.json({error:message},{status,headers});

// The Edge Function verifies the user's session, admin grant and PIN.
// Never forward cookies, caller-provided bridge headers or a privileged key.
export async function POST(request) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return error('Sign in with your admin account.',401);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return error('JSON required.',415);
  const body = await request.text();
  if (body.length > 2450000) return error('Request too large.',413);
  try {
    const response = await fetch(url+'/functions/v1/orrion-admin',{
      method:'POST',body,redirect:'error',headers:{authorization,apikey:publishableKey,'Content-Type':'application/json'}
    });
    return Response.json(await response.json(),{status:response.status,headers});
  } catch {
    return error('Admin service is temporarily unavailable.',502);
  }
}
