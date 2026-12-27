/* ==========================================================================
   QUỐC HỘI BÓNG TỐI — Dữ liệu cốt lõi (v1.0)
   4 Phe phái • 14 Bộ trưởng • Dự luật (50%+1 & 2/3) • Whistleblower
   6 Kết thúc đa tầng • 13 Danh hiệu cuối ván
   ========================================================================== */

const FACTIONS = {
  economy: { id: 'economy', name: 'Kinh tế',  color: '#facc15', tie: '#eab308', badgeClass: 'badge-economy' },
  conserv: { id: 'conserv', name: 'Bảo thủ',  color: '#ef4444', tie: '#dc2626', badgeClass: 'badge-conserv' },
  populist:{ id: 'populist',name: 'Dân túy',  color: '#4ade80', tie: '#16a34a', badgeClass: 'badge-populist' },
  tech:    { id: 'tech',    name: 'Kỹ trị',   color: '#38bdf8', tie: '#0284c7', badgeClass: 'badge-tech' }
};

const DIFFICULTIES = {
  easy: {
    label: 'DỄ',
    badgeClass: 'badge-green',
    budget: 185, power: 85, tensionStart: 15, publicStart: 35,
    costMult: 0.78, supportBonus: 12, tensionMult: 0.75, scanChance: 74
  },
  medium: {
    label: 'TB',
    badgeClass: 'badge-amber',
    budget: 135, power: 65, tensionStart: 25, publicStart: 25,
    costMult: 1.0, supportBonus: 0, tensionMult: 1.0, scanChance: 60
  },
  hard: {
    label: 'KHÓ',
    badgeClass: 'badge-red',
    budget: 100, power: 50, tensionStart: 36, publicStart: 15,
    costMult: 1.25, supportBonus: -10, tensionMult: 1.32, scanChance: 46
  }
};

const TOPIC_SAMPLES = {
  economy: { title: 'Cải cách Thuế Tài sản & Quỹ Kích cầu Kinh tế', billType: 'normal' },
  defense: { title: 'Nâng cấp Hệ thống Phòng thủ & An ninh Biên giới', billType: 'normal' },
  health:  { title: 'Tư nhân hóa Một phần Y tế & Bảo hiểm Toàn dân', billType: 'normal' },
  env:     { title: 'Cải cách Năng lượng Xanh & Giảm phát thải Carbon', billType: 'normal' },
  law:     { title: 'Sửa đổi Hiến định: Chống Tham nhũng & Minh bạch Công', billType: 'super' }
};

const BILL_POOL = [
  { topic: 'env',     billType: 'normal', title: 'Cải cách Năng lượng Xanh & Thuế Carbon' },
  { topic: 'health',  billType: 'normal', title: 'Tư nhân hóa Y tế Dịch vụ & Quỹ Bảo hiểm' },
  { topic: 'economy', billType: 'normal', title: 'Quỹ Dự trữ Đặc biệt cho Doanh nghiệp Quốc gia' },
  { topic: 'defense', billType: 'normal', title: 'Tăng 15% Ngân sách An ninh & Phòng thủ Số' },
  { topic: 'law',     billType: 'super',  title: 'Dự luật Hiến định: Kiểm soát Tài sản & Đấu thầu Công' },
  { topic: 'economy', billType: 'super',  title: 'Luật Đặc khu Kinh tế & Thí điểm Tự chủ Hành chính' },
  { topic: 'health',  billType: 'normal', title: 'Phụ cấp Đặc thù Y bác sĩ & Giáo viên Vùng sâu' },
  { topic: 'env',     billType: 'normal', title: 'Lộ trình Đóng cửa Nhiệt điện Than trước 2035' },
  { topic: 'law',     billType: 'normal', title: 'Đạo luật Quản trị Thuật toán & Dữ liệu Công dân' },
  { topic: 'defense', billType: 'super',  title: 'Cơ chế An ninh Khẩn cấp & Phân quyền Liên bộ' }
];

const DEMAND_POOLS = {
  economy: [
    { tag: 'Ưu đãi thuế',   text: "Miễn thuế 2 năm cho doanh nghiệp khối ngành của tôi trong '{P}'." },
    { tag: 'Quỹ dự phòng',  text: "Trích 15% nguồn thu từ '{P}' cho quỹ dự phòng của Bộ." },
    { tag: 'Biên chế',      text: "Cam kết không cắt giảm nhân sự khi triển khai '{P}'." }
  ],
  defense: [
    { tag: 'Ngân sách mật', text: "Tăng 12% kinh phí trang bị chuyên dụng gắn với '{P}'." },
    { tag: 'Kiểm soát',     text: "Giao quyền giám sát an ninh của '{P}' cho Bộ chúng tôi." },
    { tag: 'Bổ nhiệm',      text: "Đề bạt người của tôi làm Phó Ban Chỉ đạo '{P}'." }
  ],
  health: [
    { tag: 'An sinh',       text: "Dành tối thiểu 20% ngân sách '{P}' hỗ trợ người thu nhập thấp." },
    { tag: 'Tăng lương',    text: "Phê duyệt phụ cấp tuyến đầu song song với '{P}'." },
    { tag: 'Thanh tra',     text: "Lập tổ thanh tra độc lập giám sát chi tiêu '{P}'." }
  ],
  env: [
    { tag: 'Đền bù',        text: "Tăng hỗ trợ chuyển đổi xanh 10% cho các dự án thuộc '{P}'." },
    { tag: 'Giám sát',      text: "Bổ sung báo cáo tác động môi trường độc lập cho '{P}'." },
    { tag: 'Chỉ định',      text: "Ưu tiên doanh nghiệp năng lượng nội địa tham gia '{P}'." }
  ],
  law: [
    { tag: 'Miễn trừ',      text: "Nới lỏng điều khoản kiểm tra chéo cho Bộ tôi trong '{P}'." },
    { tag: 'Đồng chủ trì',  text: "Đưa tên Bộ tôi làm đơn vị đồng chủ trì '{P}'." },
    { tag: 'Giãn lộ trình', text: "Giãn thời hạn áp dụng '{P}' thêm 12 tháng." }
  ]
};

// 14 Bộ trưởng — đa dạng kiểu tóc, trang phục, kính để vẽ Canvas 2D pixel đẹp
const MINISTER_BASE = [
  { role: 'Tài chính',   name: 'Ông Hoàng',  faction: 'economy',  gender: 'M', hairStyle: 'parted',   glasses: true },
  { role: 'Công thương', name: 'Ông Hải',    faction: 'economy',  gender: 'M', hairStyle: 'receding', glasses: false },
  { role: 'Giao thông',  name: 'Ông Tuấn',   faction: 'economy',  gender: 'M', hairStyle: 'short',    glasses: true },
  { role: 'Quốc phòng',  name: 'Tướng Dũng', faction: 'conserv',  gender: 'M', hairStyle: 'military', glasses: false },
  { role: 'Nội vụ',      name: 'Ông Bình',   faction: 'conserv',  gender: 'M', hairStyle: 'receding', glasses: true },
  { role: 'Tư pháp',     name: 'Bà Thảo',    faction: 'conserv',  gender: 'F', hairStyle: 'bun',      glasses: true },
  { role: 'An ninh',     name: 'Ông Kiên',   faction: 'conserv',  gender: 'M', hairStyle: 'short',    glasses: false },
  { role: 'Y tế',        name: 'Bà Hương',   faction: 'populist', gender: 'F', hairStyle: 'bob',      glasses: false },
  { role: 'Lao động',    name: 'Ông Khôi',   faction: 'populist', gender: 'M', hairStyle: 'wavy',     glasses: false },
  { role: 'Nông nghiệp', name: 'Ông Sơn',    faction: 'populist', gender: 'M', hairStyle: 'short',    glasses: false },
  { role: 'Văn hóa',     name: 'Bà Mai',     faction: 'populist', gender: 'F', hairStyle: 'bob',      glasses: true },
  { role: 'Giáo dục',    name: 'Ông Minh',   faction: 'tech',     gender: 'M', hairStyle: 'parted',   glasses: true },
  { role: 'Ngoại giao',  name: 'Bà Lan',     faction: 'tech',     gender: 'F', hairStyle: 'bun',      glasses: false },
  { role: 'Thông tin',   name: 'Ông Phúc',   faction: 'tech',     gender: 'M', hairStyle: 'wavy',     glasses: true }
];

// Tọa độ logic chuẩn trên buffer 480×300 (6 trên + 4 trái + 4 phải)
const SEAT_LAYOUT_480 = [
  // Hàng trên (id 0..5) — ngồi phía sau bàn chữ U cạnh bắc
  { x: 112, y: 88,  deskSide: 'south', nameOffsetY: 23 },
  { x: 163, y: 88,  deskSide: 'south', nameOffsetY: 23 },
  { x: 214, y: 88,  deskSide: 'south', nameOffsetY: 23 },
  { x: 266, y: 88,  deskSide: 'south', nameOffsetY: 23 },
  { x: 317, y: 88,  deskSide: 'south', nameOffsetY: 23 },
  { x: 368, y: 88,  deskSide: 'south', nameOffsetY: 23 },
  // Cánh trái (id 6..9)
  { x: 58,  y: 132, deskSide: 'east',  nameOffsetY: 20 },
  { x: 58,  y: 173, deskSide: 'east',  nameOffsetY: 20 },
  { x: 58,  y: 214, deskSide: 'east',  nameOffsetY: 20 },
  { x: 58,  y: 255, deskSide: 'east',  nameOffsetY: 20 },
  // Cánh phải (id 10..13)
  { x: 422, y: 132, deskSide: 'west',  nameOffsetY: 20 },
  { x: 422, y: 173, deskSide: 'west',  nameOffsetY: 20 },
  { x: 422, y: 214, deskSide: 'west',  nameOffsetY: 20 },
  { x: 422, y: 255, deskSide: 'west',  nameOffsetY: 20 }
];

const SUIT_COLORS = ['#1e293b', '#334155', '#3f3f46', '#27272a', '#1e3a8a', '#4a1d96', '#3d281f', '#14532d'];
const HAIR_COLORS = ['#171312', '#2d241f', '#52341f', '#78716c', '#9ca3af', '#0f172a'];
const SKIN_COLORS = ['#f5d2b3', '#ecc29f', '#e2b187', '#f0caa8'];
const REPLACEMENT_NAMES = [
  'Ông Đạt', 'Bà Vy', 'Ông Trung', 'Bà Linh', 'Ông Lâm',
  'Bà Trang', 'Ông Quang', 'Bà Ngọc', 'Ông Nam', 'Bà Hà'
];

const WHISTLEBLOWER_EVENTS = [
  {
    title: 'Phong bì mật về hợp đồng sân sau',
    body: 'Một chuyên viên giấu tên gửi bản sao chứng từ chỉ định thầu bất thường liên quan đến {M}. Nếu công khai, bạn có đủ căn cứ ra lệnh áp giải 10 giây ngay lập tức.'
  },
  {
    title: 'Đoạn ghi âm phòng họp kín',
    body: 'Nguồn tin nội bộ tuồn bản ghi âm {M} hứa hẹn ưu đãi thuế trái quy định để đổi lấy sự hậu thuẫn cho phe cánh của mình.'
  },
  {
    title: 'Báo cáo kiểm toán bị giấu kín',
    body: 'Tài liệu bị gạt bỏ khỏi nghị trình cho thấy khoản chênh lệch ngân sách lớn tại Bộ của {M}. Tòa soạn đối lập đang chờ bạn xử lý!'
  },
  {
    title: 'Thư tố cáo từ người thổi còi',
    body: 'Một nhân viên cấp cao gửi đơn tố cáo {M} lợi dụng ngân sách mật để tài trợ vận động hành lang trái phép.'
  }
];

// Đúng 13 Danh hiệu cuối ván
const TITLES_CATALOG = [
  { id: 'nhat_thong',      icon: '👑', name: 'Nhất Thống Một Phe',          desc: 'Đưa mức ủng hộ trung bình của ít nhất 1 phe lên ≥ 75%.' },
  { id: 'ban_tay_sat',     icon: '🚨', name: 'Bàn Tay Sắt',                 desc: 'Bắt giữ & áp giải 10 giây ít nhất 2 Bộ trưởng có Scandal.' },
  { id: 'chong_tham_nhung',icon: '🕵️', name: 'Chiến Thần Chống Tham Nhũng', desc: 'Điều tra hoặc phanh phui thành công ≥ 3 hồ sơ Scandal.' },
  { id: 'ke_thi_tham',     icon: '🕯️', name: 'Kẻ Thì Thầm Trong Đêm',       desc: 'Chốt ≥ 3 mật báo đi đêm hoặc vận động đồng minh.' },
  { id: 'ac_mong_dong_cua',icon: '🔒', name: 'Ác Mộng Đóng Cửa',            desc: 'Từng để xảy ra trạng thái Chính phủ tạm đóng cửa.' },
  { id: 'bac_thay_dam_phan',icon:'🤝', name: 'Bậc Thầy Đàm Phán',           desc: 'Thỏa hiệp thành công ≥ 5 lần.' },
  { id: 'mi_dan_dai_tai',  icon: '📣', name: 'Kẻ Mị Dân Đại Tài',           desc: 'Đưa Dư luận XH chạm 100% hoặc hóa giải Bất tín nhiệm bằng Dư luận.' },
  { id: 'lao_lang',        icon: '📜', name: 'Lão Làng Nghị Trường',        desc: 'Thông qua thành công ít nhất 1 dự luật ngưỡng 2/3.' },
  { id: 'giu_ket_sat',     icon: '💰', name: 'Người Giữ Két Sắt',           desc: 'Kết thúc ván chơi với Ngân sách ≥ 180.' },
  { id: 'can_can_sinh_tu', icon: '⚖️', name: 'Cán Cân Sinh Tử',             desc: 'Thắng sít sao đúng ngưỡng quá bán ≥ 2 lần.' },
  { id: 'doc_tai_bi_nguyen',icon:'🪓', name: 'Nhà Độc Tài Bị Nguyền',       desc: 'Sa thải vô cớ (không Scandal) ≥ 2 lần.' },
  { id: 'bao_ve_mat_tin',  icon: '🗂️', name: 'Người Bảo Vệ Mật Tin',        desc: 'Xử lý ≥ 2 sự kiện Whistleblower trong nhiệm kỳ.' },
  { id: 'huyen_thoai',     icon: '🏛️', name: 'Huyền Thoại Bóng Tối',        desc: 'Hoàn thành nhiệm kỳ với Điểm Di Sản ≥ 850.' }
];

// 6 Kết thúc đa tầng
const ENDINGS_CATALOG = {
  golden_reform: {
    icon: '👑',
    title: 'ĐẠI CẢI CÁCH HOÀNG KIM',
    desc: 'Bạn dẫn dắt Quốc hội Bóng tối vượt qua mọi sóng gió, thông qua hàng loạt đạo luật then chốt mà không để chính phủ rơi vào tê liệt. Dư luận tôn vinh một kỷ nguyên ổn định hiếm có.'
  },
  peace_architect: {
    icon: '🕊️',
    title: 'KIẾN TRÚC SƯ HÒA GIẢI',
    desc: 'Bằng tài điều phối khéo léo, bạn cân bằng cả 4 phe phái và giữ nghị trường trong yên ả. Không cần thanh trừng ồ ạt, các dự luật vẫn lặng lẽ đi vào lịch sử.'
  },
  iron_hand: {
    icon: '⚔️',
    title: 'BÀN TAY SẮT NGHỊ TRƯỜNG',
    desc: 'Những chiếc ghế bị niêm phong và các cuộc áp giải 10 giây trở thành dấu ấn nhiệm kỳ của bạn. Kỷ cương được siết chặt, nhưng ánh nhìn dè chừng luôn ẩn sau cánh cửa gỗ sồi.'
  },
  fragile_holder: {
    icon: '⏳',
    title: 'NGƯỜI GIỮ GHẾ MONG MANH',
    desc: 'Bạn đã sống sót trọn nhiệm kỳ giữa vòng xoáy tin mật, hòa phiếu và sức ép phe phái. Chiếc búa chủ tọa vẫn nằm trong tay bạn, nhưng quyền lực chỉ còn như sợi chỉ mành.'
  },
  paralyzed_gov: {
    icon: '🏚️',
    title: 'CHÍNH PHỦ TÊ LIỆT',
    desc: 'Khủng hoảng kép từ bế tắc phiếu bầu, ngân sách cạn kiệt và làn sóng phẫn nộ đã làm tê liệt bộ máy điều hành. Lịch sử ghi nhận nhiệm kỳ này như một bài học đắt giá.'
  },
  overthrown: {
    icon: '💔',
    title: 'LẬT ĐỔ TRONG BÓNG TỐI',
    desc: 'Liên minh phe cánh đã hội đủ số phiếu bất tín nhiệm. Khi chiếc búa cuối cùng rơi xuống, cánh cửa gỗ sồi khép lại sau lưng bạn.'
  }
};
