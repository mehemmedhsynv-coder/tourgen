'use client';

import { Button, Card, Descriptions, Result } from 'antd';
import Link from 'next/link';
import { formatPrice, type Auction } from '@/data';

export function AuctionDetail({ auction, cancelled }: { auction: Auction; cancelled: boolean }) {
  return (
    <Card>
      {cancelled && (
        <Result status="success" title="Nəticə ləğv edildi" subTitle="Məhkəmə qərarı sistemə əlavə olundu." />
      )}
      <Descriptions title={`Hərrac №${auction.id}`} bordered column={1} data-tour="detail-info">
        <Descriptions.Item label="Lot">{auction.title}</Descriptions.Item>
        <Descriptions.Item label="Qalib">{cancelled ? '— (ləğv edilib)' : auction.winner}</Descriptions.Item>
        <Descriptions.Item label="Qiymət">{formatPrice(auction.price)} ₼</Descriptions.Item>
      </Descriptions>
      <div style={{ marginTop: 16 }}>
        <Link href="/auctions">
          <Button data-tour="back-to-list">Siyahıya qayıt</Button>
        </Link>
      </div>
    </Card>
  );
}
