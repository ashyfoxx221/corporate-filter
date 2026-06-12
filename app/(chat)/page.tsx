import { CorporateFilter } from '@/components/corporate-filter';
import { getCurrentViewer } from '@/lib/auth-state';

export default async function CorporateFilterPage() {
  const viewer = await getCurrentViewer();

  return <CorporateFilter initialViewer={viewer} />;
}