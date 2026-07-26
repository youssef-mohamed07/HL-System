import { redirect } from 'next/navigation';

/** Billing moved to the Finance desk. */
export default function BillingRedirectPage() {
  redirect('/app/finance');
}
