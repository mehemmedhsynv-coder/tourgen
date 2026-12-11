'use client';

import { Button, Dropdown, Form, Input, InputNumber, Modal, Select, Table, Tabs, Upload, message } from 'antd';
import type { TableColumnsType, UploadFile } from 'antd';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { auctions, courts, formatPrice, type Auction, type AuctionStatus } from '@/data';

interface CancelForm {
  reason: string;
  court: string;
  file: UploadFile[];
}

interface CreateForm {
  title: string;
  type: string;
  price: number;
}

export default function AuctionsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<AuctionStatus>('active');
  const [cancelTarget, setCancelTarget] = useState<Auction | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelForm] = Form.useForm<CancelForm>();
  const [createForm] = Form.useForm<CreateForm>();
  const [msg, msgHolder] = message.useMessage();

  const rows = useMemo(() => auctions.filter((a) => a.status === tab), [tab]);

  const columns: TableColumnsType<Auction> = [
    { title: '№', dataIndex: 'id', width: 80 },
    { title: 'Lot', dataIndex: 'title' },
    { title: 'Qalib', dataIndex: 'winner' },
    { title: 'Qiymət (₼)', dataIndex: 'price', render: (v: number) => formatPrice(v) },
    {
      title: '',
      key: 'actions',
      width: 80,
      render: (_, record) => (
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              { key: 'view', label: <span data-tour="menu-view">Bax</span> },
              ...(record.status === 'completed'
                ? [{ key: 'cancel', danger: true, label: <span data-tour="menu-cancel">Nəticəni ləğv et</span> }]
                : []),
            ],
            onClick: ({ key }) => {
              if (key === 'view') router.push(`/auctions/${record.id}`);
              if (key === 'cancel') setCancelTarget(record);
            },
          }}
        >
          <Button data-tour="row-menu">⋯</Button>
        </Dropdown>
      ),
    },
  ];

  const submitCancel = async (): Promise<void> => {
    await cancelForm.validateFields();
    const id = cancelTarget?.id;
    setCancelTarget(null);
    cancelForm.resetFields();
    void msg.success('Nəticə ləğv edildi');
    if (id !== undefined) router.push(`/auctions/${id}?cancelled=1`);
  };

  const submitCreate = async (): Promise<void> => {
    const values = await createForm.validateFields();
    setCreateOpen(false);
    createForm.resetFields();
    void msg.success(`“${values.title}” yaradıldı`);
  };

  return (
    <>
      {msgHolder}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Hərraclar</h2>
        <Button type="primary" data-tour="create-auction" onClick={() => setCreateOpen(true)}>
          Yeni hərrac
        </Button>
      </div>

      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as AuctionStatus)}
        items={[
          { key: 'active', label: <span data-tour="tab-active">Aktiv</span> },
          { key: 'completed', label: <span data-tour="tab-completed">Tamamlanmış</span> },
        ]}
      />
      <Table rowKey="id" columns={columns} dataSource={rows} pagination={false} />

      {/* Nəticəni ləğv et – body-yə portal kimi render olunur */}
      <Modal
        title={`Nəticəni ləğv et — №${cancelTarget?.id ?? ''}`}
        open={cancelTarget !== null}
        onCancel={() => setCancelTarget(null)}
        destroyOnHidden
        footer={[
          <Button key="cancel" onClick={() => setCancelTarget(null)}>
            İmtina
          </Button>,
          <Button key="ok" type="primary" danger data-tour="confirm" onClick={() => void submitCancel()}>
            Təsdiqlə
          </Button>,
        ]}
      >
        <Form form={cancelForm} layout="vertical" preserve={false}>
          <Form.Item name="reason" label="Səbəb" rules={[{ required: true, message: 'Səbəbi yazın' }]}>
            <Input data-tour="reason" placeholder="Məhkəmə qərarının nömrəsi və qısa izah" />
          </Form.Item>
          <Form.Item name="court" label="Məhkəmə" rules={[{ required: true, message: 'Məhkəməni seçin' }]}>
            <Select data-tour="court" placeholder="Seçin" options={courts} />
          </Form.Item>
          <Form.Item
            name="file"
            label="Məhkəmə qərarı (PDF)"
            valuePropName="fileList"
            getValueFromEvent={(e: { fileList: UploadFile[] }) => e.fileList}
            rules={[{ required: true, message: 'Faylı yükləyin' }]}
          >
            <Upload beforeUpload={() => false} maxCount={1} accept=".pdf">
              <Button data-tour="court-file">Fayl seçin</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>

      {/* Yeni hərrac – forma */}
      <Modal
        title="Yeni hərrac"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
        footer={[
          <Button key="ok" type="primary" data-tour="create-submit" onClick={() => void submitCreate()}>
            Yarat
          </Button>,
        ]}
      >
        <Form form={createForm} layout="vertical" preserve={false}>
          <Form.Item name="title" label="Lotun adı" rules={[{ required: true }]}>
            <Input data-tour="create-title" />
          </Form.Item>
          <Form.Item name="type" label="Növ" rules={[{ required: true }]}>
            <Select
              data-tour="create-type"
              options={[
                { value: 'land', label: 'Torpaq' },
                { value: 'building', label: 'Bina' },
                { value: 'vehicle', label: 'Nəqliyyat' },
              ]}
            />
          </Form.Item>
          <Form.Item name="price" label="Başlanğıc qiymət" rules={[{ required: true }]}>
            <InputNumber data-tour="create-price" min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
