'use client';

import { Card, Typography } from 'antd';

export default function HomePage() {
  return (
    <Card>
      <Typography.Title level={3}>Ana səhifə</Typography.Title>
      <Typography.Paragraph>
        Sağ aşağı küncdəki “Bələdçi” panelindən flow seçin və “İcra et” düyməsini basın.
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">
        “Nəticəni ləğv et” flow-u əvvəlcə “Hərraclar” səhifəsinə keçir, sonra tab, cədvəl menyusu,
        modal, forma (input, select, upload) və detal səhifəsi ilə davam edir.
      </Typography.Paragraph>
    </Card>
  );
}
