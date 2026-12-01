import { redirect } from 'next/navigation';

export default function LegacyDeliveryRedirectPage() {
  redirect('/delivery');
}
