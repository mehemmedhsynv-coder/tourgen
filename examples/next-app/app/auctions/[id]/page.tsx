import { notFound } from 'next/navigation';
import { AuctionDetail } from '@/components/AuctionDetail';
import { auctions } from '@/data';

interface Props {
  params: { id: string };
  searchParams: { cancelled?: string };
}

export default function AuctionDetailPage({ params, searchParams }: Props) {
  const auction = auctions.find((a) => String(a.id) === params.id);
  if (!auction) notFound();
  return <AuctionDetail auction={auction} cancelled={searchParams.cancelled === '1'} />;
}
