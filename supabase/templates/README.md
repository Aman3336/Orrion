# ORRION sign-up welcome email

Use the HTML in [signup-welcome.html](signup-welcome.html) for the Supabase Auth **Confirm sign up** template. Set the subject to **Welcome to ORRION — confirm your email**. This sends the welcome and email verification together during sign-up and keeps the existing Supabase confirmation link.

For customer delivery, use the store's verified sender with custom SMTP and keep email confirmation enabled. Use the SMTP provider's credentials in the Supabase dashboard. Keep credentials out of source control. Disable click tracking for authentication emails so the confirmation URL is preserved.

Verify with a new test address outside the Supabase project team. Sign up from the live ORRION account page, confirm that the message arrives with the store logo, and open its link in the same browser to finish the account flow. A successful sign-up response alone is insufficient to establish inbox delivery.

## Order updates

The order database migration is `../orrion-order-email.sql`. It adds a private queue and leaves delivery off until the sender is ready. The database records one event per order and milestone and snapshots its items, prices, and quantities. Each send uses the customer's verified ORRION account address. Local guest orders and pre-existing milestones do not generate retrospective emails.

The `orrion-order-email` Edge Function uses Resend. Set `RESEND_API_KEY`, `ORRION_EMAIL_FROM` (for example, `ORRION <orders@your-verified-domain>`), and `ORRION_EMAIL_DISPATCH_SECRET` in Supabase Edge Function Secrets. Use a randomly generated dispatch secret of at least 32 characters. Store the same dispatch secret in Supabase Vault as `orrion_email_dispatch_secret`. Keep gateway JWT verification enabled. Store the project’s legacy anon JWT as `orrion_email_gateway_jwt` in Vault for the scheduler. The function also verifies the separate dispatch secret. The welcome-and-confirmation template is sent through Supabase Auth using the verified sender's SMTP settings. Disable click tracking on those authentication emails.

Once the verified sender and secrets are in place, apply `enable-order-email.sql` in the ORRION project. The scheduler checks the queue every minute. Leave the queue disabled until sender configuration and the storefront asset URLs are ready.

End-to-end acceptance test using a consenting test recipient outside the Supabase team:

1. Sign up and verify that the welcome/confirmation email, logo, banner, and CEO sign-off arrive. Follow the button and finish account verification.
2. From that verified account, place a controlled test order with at least two different products. Verify one confirmation containing both images and the saved unit prices and quantities.
3. Mark that same test order Shipped and then Delivered, checking the corresponding message after each change. Re-save each status to confirm that it does not send a duplicate. Check the provider's delivery history and the inbox, since provider acceptance alone does not establish inbox delivery.
4. If dispatch fails, inspect `orrion_private.order_email_outbox` with a privileged database session. Errors are status codes rather than raw provider messages or credentials. Disable enqueueing and dispatch by setting `enabled=false` in `orrion_private.email_settings` if needed.
