// Default flow-lar. Səhifədə aşağıdakı redaktorda dəyişmək olur.
export const defaultFlows = [
  {
    id: 'basics',
    name: '1. Bütün action növləri',
    description: 'click → input → select → upload → info',
    startPage: '/',
    steps: [
      { target: "[data-tour='greet']", action: 'click', text: 'Bu düyməni basın' },
      { target: "[data-tour='name']", action: 'input', text: 'Adınızı yazıb "Təsdiqlə" (və ya Enter) basın' },
      { target: "[data-tour='city']", action: 'select', text: 'Şəhər seçin' },
      { target: "[data-tour='file']", action: 'upload', text: 'İstənilən faylı seçin' },
      { action: 'info', title: 'Hazırdır', text: 'Bütün əsas action-lar işləyir.' },
    ],
  },
  {
    id: 'modal',
    name: '2. Modal pəncərə',
    description: 'Modalı açın, doldurun, yadda saxlayın (modal bağlanır)',
    startPage: '/',
    steps: [
      { target: "[data-tour='open-modal']", action: 'click', text: 'Modalı açın' },
      { target: "[data-tour='modal-note']", action: 'input', text: 'Qeyd yazın' },
      { target: "[data-tour='modal-save']", action: 'click', text: 'Yadda saxlayın – modal bağlanacaq' },
      { target: "[data-tour='notes']", action: 'info', text: 'Qeyd buraya əlavə olundu' },
    ],
  },
  {
    id: 'nth-optional',
    name: '3. nth və optional',
    description: 'Eyni düymələrdən üçüncüsü; olmayan optional addım ötürülür',
    startPage: '/',
    steps: [
      { target: "[data-tour='row-delete']", nth: 2, action: 'click', text: 'Üçüncü sətri silin (nth: 2)' },
      { target: '#yoxdur', action: 'click', text: 'Bu addım ötürüləcək', optional: true, timeoutMs: 1500 },
      { action: 'info', text: 'Optional addım avtomatik ötürüldü.' },
    ],
  },
  {
    id: 'pages',
    name: '4. Səhifələr arası',
    description: 'Menyu ilə başqa səhifəyə keçid və geri qayıdış',
    startPage: '/',
    steps: [
      { page: '/settings', target: "[data-tour='nav-settings']", action: 'navigate', text: 'Menyudan "Ayarlar"-ı açın' },
      { target: "[data-tour='dark-toggle']", action: 'click', text: 'Bu ayarı yandırın' },
      { page: '/', action: 'navigate', text: 'İndi ana səhifəyə qayıdın' },
      { action: 'info', text: 'Bələdçi səhifələr arasında davam edir. Səhifəni yeniləsəniz (F5) də addım itmir.' },
    ],
  },
  {
    id: 'scroll',
    name: '6. Scroll',
    description: 'Ekrandan kənardakı və scroll olunan qutunun içindəki elementlər',
    startPage: '/',
    steps: [
      { target: "[data-tour='scroll-item']", nth: 24, action: 'click', text: 'Qutunun içindəki 25-ci element – özü scroll olundu' },
      { target: "[data-tour='editor-reset']", action: 'info', text: 'Səhifənin ən aşağısı. Siçanla scroll edin – işıq elementin ardınca gedir.' },
      { target: "[data-tour='greet']", action: 'click', text: 'Yenidən yuxarı qayıtdıq' },
    ],
  },
  {
    id: 'missing',
    name: '5. Element tapılmadı',
    description: 'Olmayan element: "Element tapılmadı" mesajı görünür',
    startPage: '/',
    steps: [
      { target: '#hec-yoxdur', action: 'click', text: 'Bu element mövcud deyil', timeoutMs: 2000 },
      { action: 'info', text: '"Keç" ilə davam etdiniz.' },
    ],
  },
];

export const defaultFlowsJson = JSON.stringify(defaultFlows, null, 2);
