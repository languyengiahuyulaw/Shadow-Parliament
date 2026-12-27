/* ==========================================================================
   QUỐC HỘI BÓNG TỐI — Canvas 2D Pixel-Art Renderer
   Buffer nghệ thuật pixel nội bộ: 480 × 300 (tỷ lệ 16:10)
   Hiển thị sắc nét trên canvas 960 × 600 (scale 2x nearest-neighbor)
   để nhân vật/phòng họp đậm chất pixel cổ điển mà chữ tiếng Việt vẫn rõ nét.
   ========================================================================== */

class ChamberRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.displayCtx = canvas.getContext('2d');
    this.LW = 480; // Logical pixel width
    this.LH = 300; // Logical pixel height
    this.SCALE = 2; // 960x600 display canvas

    this.canvas.width = this.LW * this.SCALE;
    this.canvas.height = this.LH * this.SCALE;

    // Offscreen low-res pixel buffer
    this.buf = document.createElement('canvas');
    this.buf.width = this.LW;
    this.buf.height = this.LH;
    this.b = this.buf.getContext('2d');
    this.b.imageSmoothingEnabled = false;

    // Static cached room walls/floor/table for high FPS
    this.roomCache = document.createElement('canvas');
    this.roomCache.width = this.LW;
    this.roomCache.height = this.LH;
    this.rc = this.roomCache.getContext('2d');
    this.rc.imageSmoothingEnabled = false;
    this.buildStaticRoom();

    // Floating sunlit dust motes
    this.motes = [];
    for (let i = 0; i < 24; i++) {
      const leftWin = i % 2 === 0;
      this.motes.push({
        x: leftWin ? 54 + Math.random() * 90 : 326 + Math.random() * 92,
        y: 35 + Math.random() * 145,
        speed: 0.08 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
        big: Math.random() > 0.72
      });
    }
  }

  // Deterministic pseudo-random for crisp static wood/carpet grain
  hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  }

  buildStaticRoom() {
    const c = this.rc;
    const W = this.LW;
    const H = this.LH;

    // ---- 1. TƯỜNG GỖ SỒI ẤM (y = 0..72) ----
    this.px(c, 0, 0, W, 72, '#3d2415');
    // Các tấm gỗ sồi ốp dọc (wainscoting panels)
    for (let x = 0; x < W; x += 24) {
      this.px(c, x, 6, 22, 60, '#4c2e1b');
      this.px(c, x + 1, 8, 20, 56, '#563520');
      this.px(c, x + 22, 6, 2, 60, '#2b170d'); // khe tối giữa tấm
      // Vân gỗ pixel mảnh
      for (let gy = 10; gy < 62; gy += 6) {
        if (this.hash(x * 3 + gy) > 0.45) {
          this.px(c, x + 3 + ((gy + x) % 10), gy, 7, 1, '#442817');
        }
      }
      // Viền nổi khung chữ nhật nhỏ dưới phào chỉ
      this.px(c, x + 3, 46, 16, 15, '#472a18');
      this.px(c, x + 4, 47, 14, 1, '#6c4529');
      this.px(c, x + 4, 60, 14, 1, '#2b180d');
    }
    // Phào trần trên
    this.px(c, 0, 0, W, 6, '#26140b');
    this.px(c, 0, 5, W, 1, '#7a5230');
    this.px(c, 0, 6, W, 1, '#b68945');
    // Len chân tường & nẹp vàng đồng
    this.px(c, 0, 66, W, 2, '#b68945');
    this.px(c, 0, 68, W, 4, '#2a160c');
    this.px(c, 0, 72, W, 2, '#180a08');

    // ---- 2. SÀN THẢM ĐỎ RƯỢU VANG (y = 74..300) ----
    this.px(c, 0, 74, W, H - 74, '#5a1520');

    // Viền sàn gỗ sồi hai bên hông & cạnh đáy phòng
    this.px(c, 0, 74, 12, H - 74, '#361f12');
    this.px(c, W - 12, 74, 12, H - 74, '#361f12');
    for (let y = 74; y < H; y += 12) {
      this.px(c, 0, y, 12, 1, '#24130a');
      this.px(c, W - 12, y, 12, 1, '#24130a');
    }
    this.px(c, 12, 74, 2, H - 74, '#c89b44');
    this.px(c, W - 14, 74, 2, H - 74, '#c89b44');

    // Họa tiết dệt kim cương tinh tế trên thảm đỏ rượu vang
    for (let y = 76; y < H - 4; y += 16) {
      for (let x = 20; x < W - 20; x += 16) {
        this.px(c, x + 7, y + 2, 2, 2, '#691b27');
        this.px(c, x + 5, y + 4, 2, 2, '#691b27');
        this.px(c, x + 9, y + 4, 2, 2, '#691b27');
        this.px(c, x + 7, y + 6, 2, 2, '#4c101a');
        if ((x + y) % 32 === 0) {
          this.px(c, x + 7, y + 4, 2, 1, '#7a2130');
        }
      }
    }

    // Viền thảm vàng hoàng gia bao quanh phòng họp
    c.strokeStyle = '#9f7533';
    c.lineWidth = 1;
    c.strokeRect(22.5, 79.5, W - 45, H - 90);
    c.strokeStyle = '#6f4c1f';
    c.strokeRect(25.5, 82.5, W - 51, H - 96);

    // Lối thảm trung tâm dẫn ra cửa đôi
    this.px(c, 214, 188, 52, 108, '#6a1925');
    this.px(c, 214, 188, 2, 108, '#b68945');
    this.px(c, 264, 188, 2, 108, '#b68945');

    // Huy hiệu thảm tròn trung tâm hội trường
    const cx = 240, cy = 186;
    for (let dy = -40; dy <= 40; dy++) {
      for (let dx = -48; dx <= 48; dx++) {
        const d = (dx * dx) / (48 * 48) + (dy * dy) / (36 * 36);
        if (d <= 1.0 && d >= 0.90) this.px(c, cx + dx, cy + dy, 1, 1, '#b68945');
        else if (d < 0.90 && d >= 0.80) this.px(c, cx + dx, cy + dy, 1, 1, '#460f17');
        else if (d < 0.80 && d >= 0.75) this.px(c, cx + dx, cy + dy, 1, 1, '#8b652a');
        else if (d < 0.75) this.px(c, cx + dx, cy + dy, 1, 1, '#661824');
      }
    }
    // Ngôi sao 8 cánh vàng dệt chìm giữa thảm
    this.px(c, cx - 1, cy - 16, 2, 32, '#9a7130');
    this.px(c, cx - 18, cy - 1, 36, 2, '#9a7130');
    this.px(c, cx - 6, cy - 6, 12, 12, '#7d5b24');
    this.px(c, cx - 4, cy - 4, 8, 8, '#c89b44');
    this.px(c, cx - 2, cy - 2, 4, 4, '#5a1520');

    // ---- 3. RÈM ĐỎ & QUỐC HUY GIỮA 2 CỬA SỔ VÒM ----
    // Tấm nhung nền trung tâm
    this.px(c, 182, 7, 116, 59, '#48111a');
    this.px(c, 182, 7, 2, 59, '#c89b44');
    this.px(c, 296, 7, 2, 59, '#c89b44');
    this.px(c, 184, 7, 112, 3, '#c89b44');
    // Hai dải cờ nhung đỏ rượu vang rủ 2 bên quốc huy
    this.px(c, 189, 10, 14, 52, '#7f1d1d');
    this.px(c, 193, 10, 4, 52, '#991b1b');
    this.px(c, 189, 60, 14, 2, '#facc15');
    this.px(c, 277, 10, 14, 52, '#7f1d1d');
    this.px(c, 281, 10, 4, 52, '#991b1b');
    this.px(c, 277, 60, 14, 2, '#facc15');

    // Quốc huy / Huy hiệu nghị trường pixel vàng đồng
    this.px(c, 224, 15, 32, 32, '#2d0b11');
    this.px(c, 226, 13, 28, 36, '#3a0e16');
    // Vòng nguyệt quế
    for (let i = 0; i < 6; i++) {
      this.px(c, 224 + i, 28 + i * 2, 3, 2, '#eab308');
      this.px(c, 253 - i, 28 + i * 2, 3, 2, '#eab308');
      this.px(c, 225, 18 + i * 2, 2, 2, '#ca8a04');
      this.px(c, 253, 18 + i * 2, 2, 2, '#ca8a04');
    }
    // Khiên & Ngôi sao/Cán cân công lý
    this.px(c, 232, 18, 16, 16, '#8b1e24');
    this.px(c, 234, 34, 12, 3, '#8b1e24');
    this.px(c, 237, 37, 6, 2, '#8b1e24');
    this.px(c, 232, 18, 16, 1, '#fde047');
    this.px(c, 239, 20, 2, 15, '#fde047');
    this.px(c, 234, 24, 12, 2, '#fde047');
    this.px(c, 234, 26, 1, 4, '#facc15');
    this.px(c, 245, 26, 1, 4, '#facc15');
    this.px(c, 232, 30, 5, 2, '#fde047');
    this.px(c, 243, 30, 5, 2, '#fde047');
    // Bảng đồng dưới quốc huy
    this.px(c, 212, 50, 56, 10, '#2a160c');
    this.px(c, 213, 51, 54, 8, '#6e4c1d');
    this.px(c, 214, 52, 52, 6, '#381e10');
    this.px(c, 218, 54, 44, 2, '#e5b858'); // vạch chữ khắc

    // ---- 4. CỬA ĐÔI RA VÀO Ở TƯỜNG DƯỚI (cho cảnh áp giải 10 giây) ----
    this.px(c, 210, 289, 60, 11, '#2a150b');
    this.px(c, 213, 291, 26, 9, '#57311d');
    this.px(c, 241, 291, 26, 9, '#57311d');
    this.px(c, 236, 294, 2, 2, '#facc15');
    this.px(c, 242, 294, 2, 2, '#facc15');

    // ---- 5. BÀN HỌP GỖ SỒI CHỮ U ----
    // Bóng đổ mềm xuống thảm đỏ rượu vang
    this.px(c, 82, 103, 316, 174, 'rgba(18, 3, 6, 0.42)');
    this.px(c, 128, 126, 224, 151, '#5a1520'); // khôi phục thảm bên trong U
    // Vẽ lại phần viền trong thảm & medallion sau khi xóa bóng
    this.px(c, 214, 188, 52, 90, '#6a1925');
    this.px(c, 214, 188, 2, 90, '#b68945');
    this.px(c, 264, 188, 2, 90, '#b68945');
    for (let dy = -40; dy <= 40; dy++) {
      for (let dx = -48; dx <= 48; dx++) {
        const d = (dx * dx) / (48 * 48) + (dy * dy) / (36 * 36);
        if (d <= 1.0 && d >= 0.90) this.px(c, cx + dx, cy + dy, 1, 1, '#b68945');
        else if (d < 0.90 && d >= 0.80) this.px(c, cx + dx, cy + dy, 1, 1, '#460f17');
        else if (d < 0.80 && d >= 0.75) this.px(c, cx + dx, cy + dy, 1, 1, '#8b652a');
        else if (d < 0.75) this.px(c, cx + dx, cy + dy, 1, 1, '#661824');
      }
    }
    this.px(c, cx - 1, cy - 16, 2, 32, '#9a7130');
    this.px(c, cx - 18, cy - 1, 36, 2, '#9a7130');
    this.px(c, cx - 6, cy - 6, 12, 12, '#7d5b24');
    this.px(c, cx - 4, cy - 4, 8, 8, '#c89b44');
    this.px(c, cx - 2, cy - 2, 4, 4, '#5a1520');

    // Mặt trên bàn Bắc (x=86..394, y=97..120)
    this.px(c, 86, 97, 308, 22, '#6d3e22');
    this.px(c, 86, 97, 308, 2, '#965d35');
    this.px(c, 86, 118, 308, 7, '#422211'); // mặt trước bàn tạo chiều sâu RPG
    this.px(c, 86, 124, 308, 2, '#241209');
    // Tấm ốp gỗ & nẹp vàng trên mặt trước bàn Bắc
    for (let x = 94; x < 386; x += 28) {
      this.px(c, x, 120, 22, 3, '#522c16');
    }

    // Cánh bàn Trái (x=86..124, y=118..272)
    this.px(c, 86, 118, 38, 154, '#653920');
    this.px(c, 86, 118, 2, 154, '#925a34');
    this.px(c, 122, 118, 2, 154, '#442312');
    this.px(c, 86, 272, 38, 7, '#3b1e0f');

    // Cánh bàn Phải (x=356..394, y=118..272)
    this.px(c, 356, 118, 38, 154, '#653920');
    this.px(c, 392, 118, 2, 154, '#442312');
    this.px(c, 356, 118, 2, 154, '#925a34');
    this.px(c, 356, 272, 38, 7, '#3b1e0f');

    // Nẹp vàng góc bàn & thảm lót viết xanh lục đậm ở từng vị trí
    this.px(c, 88, 99, 304, 1, '#a9793a');
    SEAT_LAYOUT_480.forEach((seat, i) => {
      if (seat.deskSide === 'south') {
        this.px(c, seat.x - 14, 102, 28, 12, '#1e4231'); // lót da xanh rêu
        this.px(c, seat.x - 11, 104, 9, 8, '#efe8d5');  // hồ sơ dự luật
        this.px(c, seat.x - 9, 106, 5, 1, '#9ca3af');
        this.px(c, seat.x + 6, 106, 3, 4, '#cbd5e1');   // ly nước
        this.px(c, seat.x + 2, 103, 2, 5, '#b88b4a');   // chân micro
      } else if (seat.deskSide === 'east') {
        this.px(c, 92, seat.y - 10, 22, 20, '#1e4231');
        this.px(c, 95, seat.y - 7, 10, 8, '#efe8d5');
        this.px(c, 108, seat.y - 5, 3, 4, '#cbd5e1');
        this.px(c, 107, seat.y + 4, 5, 2, '#b88b4a');
      } else {
        this.px(c, 366, seat.y - 10, 22, 20, '#1e4231');
        this.px(c, 375, seat.y - 7, 10, 8, '#efe8d5');
        this.px(c, 369, seat.y - 5, 3, 4, '#cbd5e1');
        this.px(c, 368, seat.y + 4, 5, 2, '#b88b4a');
      }
      // Bóng nhỏ của vân gỗ sồi
      if (i % 2 === 0 && seat.deskSide !== 'south') {
        this.px(c, seat.deskSide === 'east' ? 98 : 372, seat.y + 12, 8, 1, '#4c2916');
      }
    });

    // ---- 6. BỤC CHỦ TỌA Ở ĐÁY TRUNG TÂM (Người chơi) ----
    this.px(c, 202, 250, 76, 22, '#5c331c');
    this.px(c, 202, 250, 76, 2, '#9e6537');
    this.px(c, 202, 272, 76, 7, '#341a0d');
    this.px(c, 214, 254, 52, 13, '#1e4231');
    // Sách luật mở + búa gỗ chủ tọa
    this.px(c, 221, 256, 16, 9, '#f3ebd3');
    this.px(c, 228, 256, 1, 9, '#9f8b67');
    this.px(c, 248, 258, 10, 3, '#c89b44'); // cán búa
    this.px(c, 246, 255, 4, 8, '#92400e');  // đầu búa
    // Đế búa tròn
    this.px(c, 256, 261, 6, 4, '#451a03');
  }

  // ---- VẼ HAI CỬA SỔ VÒM ĐÓN NẮNG (MÀU TRỜI ĐỔI THEO ĐỘ NÓNG) ----
  drawArchedWindow(ctx, wx, wy, w, h, tension, time) {
    // Chọn bảng màu trời theo độ căng thẳng
    let skyTop = '#4b9be6', skyBot = '#fef0c7', sunColor = '#fff9db', beamRgb = '255, 232, 165';
    if (tension >= 75) {
      skyTop = '#58111a'; skyBot = '#ef6443'; sunColor = '#fecaca'; beamRgb = '248, 113, 113';
    } else if (tension >= 45) {
      skyTop = '#9a3412'; skyBot = '#fde08d'; sunColor = '#fef3c7'; beamRgb = '251, 191, 36';
    }

    const r = Math.floor(w / 2);
    const archCenterY = wy + r;

    // Khung gỗ sồi vòm ngoài
    for (let dy = -3; dy <= h; dy++) {
      const py = wy + dy;
      if (dy < r - 3) {
        const ady = r - 3 - dy;
        const half = Math.floor(Math.sqrt(Math.max(0, (r + 3) * (r + 3) - ady * ady)));
        this.px(ctx, wx + r - half, py, half * 2, 1, '#26140b');
      } else {
        this.px(ctx, wx - 3, py, w + 6, 1, '#26140b');
      }
    }

    // Kính trời bên trong vòm
    for (let dy = 0; dy < h - 3; dy++) {
      const py = wy + dy;
      const frac = dy / (h - 3);
      const col = frac < 0.48 ? skyTop : skyBot;
      if (dy < r) {
        const ady = r - dy;
        const half = Math.floor(Math.sqrt(Math.max(0, (r - 1) * (r - 1) - ady * ady)));
        this.px(ctx, wx + r - half, py, half * 2, 1, col);
      } else {
        this.px(ctx, wx + 1, py, w - 2, 1, col);
      }
    }

    // Mặt trời pixel & mây trôi qua ô kính
    const sunX = wx < 240 ? wx + 20 : wx + w - 28;
    this.px(ctx, sunX, wy + 12, 8, 8, sunColor);
    const cloudOffset = Math.floor((time * 3 + (wx > 200 ? 18 : 0)) % (w + 18)) - 10;
    const cx = wx + cloudOffset;
    if (cx > wx && cx < wx + w - 12) {
      this.px(ctx, cx, wy + 24, Math.min(14, wx + w - 2 - cx), 4, 'rgba(255,255,255,0.65)');
      this.px(ctx, cx + 3, wy + 21, Math.min(8, wx + w - 2 - cx - 3), 3, 'rgba(255,255,255,0.55)');
    }

    // Nan cửa gỗ sồi chia ô (muntin bars) + viền đồng
    this.px(ctx, wx + r - 1, wy + 1, 2, h - 4, '#4c2c19');
    this.px(ctx, wx + 1, wy + r, w - 2, 2, '#4c2c19');
    this.px(ctx, wx + 1, wy + r + 17, w - 2, 2, '#4c2c19');
    // Bậu cửa sổ dưới đón nắng
    this.px(ctx, wx - 4, wy + h - 3, w + 8, 4, '#7c5330');
    this.px(ctx, wx - 4, wy + h - 3, w + 8, 1, '#c89b44');

    // Tia nắng xiên chiếu chéo xuống sàn thảm đỏ rượu vang
    ctx.save();
    ctx.fillStyle = `rgba(${beamRgb}, 0.11)`;
    ctx.beginPath();
    if (wx < 240) {
      ctx.moveTo(wx + 4, wy + h);
      ctx.lineTo(wx + w - 4, wy + h);
      ctx.lineTo(wx + w + 58, 225);
      ctx.lineTo(wx + 24, 225);
    } else {
      ctx.moveTo(wx + 4, wy + h);
      ctx.lineTo(wx + w - 4, wy + h);
      ctx.lineTo(wx - 24, 225);
      ctx.lineTo(wx - 58, 225);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---- HAI CHẬU CÂY XANH PIXEL ----
  drawPottedPlant(ctx, x, y, time, phase) {
    const sway = Math.round(Math.sin(time * 1.45 + phase) * 1.0);
    // Bóng đổ chậu
    this.px(ctx, x - 9, y + 22, 18, 4, 'rgba(0,0,0,0.4)');
    // Chậu gốm/gỗ viền đồng cổ điển
    this.px(ctx, x - 8, y + 10, 16, 4, '#9a5b32');
    this.px(ctx, x - 8, y + 10, 16, 1, '#d9a441');
    this.px(ctx, x - 6, y + 14, 12, 9, '#7c3f21');
    this.px(ctx, x - 5, y + 14, 4, 8, '#934c29');
    this.px(ctx, x - 7, y + 23, 14, 2, '#4c2614');
    // Đất tối
    this.px(ctx, x - 6, y + 9, 12, 2, '#2a1810');
    // Tán lá xanh nhiều lớp đung đưa
    this.px(ctx, x - 2, y + 2, 4, 8, '#14532d');
    // Lá giữa
    this.px(ctx, x - 3 + sway, y - 10, 6, 12, '#15803d');
    this.px(ctx, x - 2 + sway, y - 14, 4, 6, '#22c55e');
    this.px(ctx, x - 1 + sway, y - 16, 2, 3, '#4ade80');
    // Lá trái
    this.px(ctx, x - 10 + sway, y - 5, 8, 5, '#15803d');
    this.px(ctx, x - 12 + sway, y - 8, 6, 4, '#22c55e');
    this.px(ctx, x - 13 + sway, y - 10, 3, 3, '#4ade80');
    // Lá phải
    this.px(ctx, x + 2 + sway, y - 5, 8, 5, '#15803d');
    this.px(ctx, x + 6 + sway, y - 8, 6, 4, '#22c55e');
    this.px(ctx, x + 10 + sway, y - 10, 3, 3, '#4ade80');
    // Nhánh lá thấp
    this.px(ctx, x - 8, y + 3, 5, 4, '#166534');
    this.px(ctx, x + 3, y + 3, 5, 4, '#166534');
  }

  // ---- ĐÈN TƯỜNG NẾN ĐỒNG ----
  drawSconce(ctx, x, y, time, phase) {
    this.px(ctx, x - 2, y, 4, 10, '#7a5230');
    this.px(ctx, x - 4, y + 2, 8, 2, '#c89b44');
    const flick = Math.sin(time * 9 + phase) > 0.2 ? 1 : 0;
    this.px(ctx, x - 1, y - 2 - flick, 2, 3 + flick, '#fde047');
    ctx.save();
    ctx.fillStyle = `rgba(253, 200, 90, ${0.14 + flick * 0.05})`;
    ctx.beginPath();
    ctx.arc(x, y - 2, 11 + flick * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ---- VẼ 1 BỘ TRƯỞNG PIXEL (ĐẦY ĐỦ BIỂU CẢM) ----
  drawMinisterSprite(ctx, m, x, y, state, moodOverride = null) {
    const f = FACTIONS[m.faction];
    const time = state.time;

    // 1. Vẽ ghế da lưng cao phía sau
    this.px(ctx, x - 11, y - 13, 22, 24, '#2a1710');
    this.px(ctx, x - 10, y - 12, 20, 22, '#3d2116');
    this.px(ctx, x - 10, y - 12, 2, 2, '#c89b44');
    this.px(ctx, x + 8, y - 12, 2, 2, '#c89b44');
    // Dải nhận diện màu phe trên đỉnh ghế
    this.px(ctx, x - 8, y - 14, 16, 2, f.color);

    // Nếu ghế đang bị NIÊM PHONG (sau áp giải 10 giây)
    if (m.sealed) {
      // Băng chéo vàng-đen pixel
      for (let i = -11; i <= 11; i++) {
        const stripe = ((i + 20) >> 1) % 2 === 0 ? '#facc15' : '#18120c';
        this.px(ctx, x + i, y - 6 + Math.round(i * 0.65), 3, 3, stripe);
        this.px(ctx, x + i, y + 6 - Math.round(i * 0.65), 3, 3, stripe);
      }
      // Con dấu sáp đỏ khóa ở giữa ghế
      this.px(ctx, x - 4, y - 3, 8, 8, '#b91c1c');
      this.px(ctx, x - 3, y - 2, 6, 6, '#ef4444');
      this.px(ctx, x - 1, y - 1, 2, 4, '#fef08a');
      return;
    }

    // Nếu ghế TRỐNG chờ bổ nhiệm (sa thải thường)
    if (m.vacant) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,245,220,0.4)';
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(x - 9, y - 9, 18, 18);
      ctx.restore();
      return;
    }

    // Nếu nhân vật đang bị áp giải rời ghế thì tạm không vẽ tại ghế
    if (state.arrestAnim && state.arrestAnim.targetId === m.id && (state.arrestAnim.phase === 'escort' || state.arrestAnim.phase === 'seal')) {
      return;
    }

    const mood = moodOverride || (m.support >= 65 ? 'support' : (m.support >= 40 ? 'undecided' : 'oppose'));
    const scared = m.sweating || (state.arrestAnim && state.arrestAnim.targetId === m.id);

    // Chuyển động thở & run khi sợ/giận
    let ox = 0;
    let oy = Math.sin(time * 2.1 + m.id * 1.1) > 0.45 ? -1 : 0;
    if (m.shakeTimer > 0) {
      ox = Math.round((Math.random() - 0.5) * 4);
      m.shakeTimer = Math.max(0, m.shakeTimer - 0.016);
    } else if (scared && state.arrestAnim && state.arrestAnim.targetId === m.id) {
      ox = Math.round(Math.sin(time * 42) * 1.6);
    } else if (mood === 'oppose' && state.phase === 'lobby') {
      ox = Math.sin(time * 16 + m.id) > 0.6 ? 1 : 0;
    }

    const sx = (x + ox) | 0;
    const sy = (y + oy) | 0;

    // Vòng hào quang khi chọn / tài trợ / hover
    const isSelected = state.selectedId === m.id;
    const isHovered = state.hoveredId === m.id;
    const isSponsor = state.sponsorId === m.id;
    if (isSelected || isHovered || isSponsor) {
      ctx.save();
      ctx.strokeStyle = isSelected ? '#fde047' : (isSponsor ? '#c084fc' : f.color);
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeRect(sx - 13.5, sy - 16.5, 27, 30);
      ctx.restore();
    }

    // ---- THÂN (Áo vest, sơ mi, cà vạt màu phe, huy hiệu) ----
    this.px(ctx, sx - 10, sy + 2, 20, 11, m.suit);
    this.px(ctx, sx - 9, sy + 1, 18, 2, m.suit);
    this.px(ctx, sx - 4, sy + 2, 8, 9, '#f8fafc'); // sơ mi trắng
    this.px(ctx, sx - 1, sy + 3, 2, 8, f.tie);     // cà vạt màu phe
    this.px(ctx, sx + 5, sy + 5, 3, 3, f.color);   // huy hiệu ngực phe

    // ---- ĐẦU & DA ----
    const faceCol = mood === 'oppose' && !scared ? '#f4a395' : m.skin;
    this.px(ctx, sx - 7, sy - 11, 14, 13, faceCol);
    this.px(ctx, sx - 6, sy - 12, 12, 1, faceCol);

    // ---- KIỂU TÓC ĐA DẠNG ----
    if (m.hairStyle === 'bun') {
      this.px(ctx, sx - 8, sy - 13, 16, 4, m.hair);
      this.px(ctx, sx - 3, sy - 16, 6, 4, m.hair);
      this.px(ctx, sx - 8, sy - 10, 2, 7, m.hair);
      this.px(ctx, sx + 6, sy - 10, 2, 7, m.hair);
    } else if (m.hairStyle === 'bob') {
      this.px(ctx, sx - 8, sy - 13, 16, 4, m.hair);
      this.px(ctx, sx - 8, sy - 10, 2, 11, m.hair);
      this.px(ctx, sx + 6, sy - 10, 2, 11, m.hair);
    } else if (m.hairStyle === 'receding') {
      this.px(ctx, sx - 8, sy - 12, 3, 4, m.hair);
      this.px(ctx, sx + 5, sy - 12, 3, 4, m.hair);
      this.px(ctx, sx - 4, sy - 13, 8, 2, '#9ca3af');
    } else if (m.hairStyle === 'military') {
      this.px(ctx, sx - 7, sy - 13, 14, 3, m.hair);
    } else if (m.hairStyle === 'wavy') {
      this.px(ctx, sx - 8, sy - 14, 16, 5, m.hair);
      this.px(ctx, sx - 9, sy - 11, 2, 5, m.hair);
      this.px(ctx, sx + 7, sy - 11, 2, 5, m.hair);
    } else {
      // parted / short
      this.px(ctx, sx - 8, sy - 13, 16, 4, m.hair);
      this.px(ctx, sx - 8, sy - 10, 2, 4, m.hair);
      this.px(ctx, sx + 6, sy - 10, 2, 4, m.hair);
    }

    // ---- MẮT & BIỂU CẢM ----
    const blinking = !scared && ((time * 1.1 + m.id * 1.73) % 4.3) > 4.18;
    if (blinking) {
      this.px(ctx, sx - 5, sy - 6, 3, 1, '#0f172a');
      this.px(ctx, sx + 2, sy - 6, 3, 1, '#0f172a');
    } else if (scared) {
      // Mắt mở to hoảng loạn
      this.px(ctx, sx - 5, sy - 8, 3, 3, '#ffffff');
      this.px(ctx, sx + 2, sy - 8, 3, 3, '#ffffff');
      this.px(ctx, sx - 4, sy - 7, 1, 1, '#0f172a');
      this.px(ctx, sx + 3, sy - 7, 1, 1, '#0f172a');
    } else if (mood === 'support') {
      // Mắt cười tươi
      this.px(ctx, sx - 4, sy - 7, 2, 2, '#0f172a');
      this.px(ctx, sx + 2, sy - 7, 2, 2, '#0f172a');
      this.px(ctx, sx - 5, sy - 4, 2, 1, '#f4a29e');
      this.px(ctx, sx + 3, sy - 4, 2, 1, '#f4a29e');
    } else {
      this.px(ctx, sx - 4, sy - 7, 2, 2, '#0f172a');
      this.px(ctx, sx + 2, sy - 7, 2, 2, '#0f172a');
    }

    // Kính
    if (m.hasGlasses) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      this.px(ctx, sx - 6, sy - 8, 5, 1, '#cbd5e1');
      this.px(ctx, sx + 1, sy - 8, 5, 1, '#cbd5e1');
      this.px(ctx, sx - 1, sy - 7, 2, 1, '#cbd5e1');
      this.px(ctx, sx - 6, sy - 4, 5, 1, '#cbd5e1');
      this.px(ctx, sx + 1, sy - 4, 5, 1, '#cbd5e1');
    }

    // Lông mày & miệng theo trạng thái
    if (scared) {
      this.px(ctx, sx - 5, sy - 9, 3, 1, '#451a03');
      this.px(ctx, sx + 2, sy - 9, 3, 1, '#451a03');
      this.px(ctx, sx - 3, sy - 2, 6, 2, '#7f1d1d'); // miệng há sợ
      // Giọt mồ hôi xanh trượt xuống má
      const dropY = ((time * 14 + m.id * 3) % 7) | 0;
      this.px(ctx, sx - 8, sy - 8 + dropY, 2, 3, '#38bdf8');
      this.px(ctx, sx + 6, sy - 9 + ((dropY + 3) % 7), 2, 2, '#7dd3fc');
    } else if (mood === 'support') {
      this.px(ctx, sx - 3, sy - 2, 6, 1, '#15803d');
      this.px(ctx, sx - 4, sy - 3, 1, 1, '#15803d');
      this.px(ctx, sx + 3, sy - 3, 1, 1, '#15803d');
    } else if (mood === 'oppose') {
      // Lông mày cau giận
      this.px(ctx, sx - 5, sy - 9, 2, 1, '#450a0a');
      this.px(ctx, sx - 3, sy - 8, 2, 1, '#450a0a');
      this.px(ctx, sx + 3, sy - 9, 2, 1, '#450a0a');
      this.px(ctx, sx + 1, sy - 8, 2, 1, '#450a0a');
      // Miệng cau
      this.px(ctx, sx - 3, sy - 1, 6, 1, '#7f1d1d');
      this.px(ctx, sx - 4, sy, 1, 1, '#7f1d1d');
      this.px(ctx, sx + 3, sy, 1, 1, '#7f1d1d');
      // Khói trắng/xám nóng giận bốc lên trên đầu!
      const puff = ((time * 14 + m.id * 4) % 9) | 0;
      this.px(ctx, sx + 5, sy - 18 - puff, 4, 3, 'rgba(255,235,230,0.8)');
      this.px(ctx, sx - 8, sy - 16 - ((puff + 4) % 9), 3, 3, 'rgba(254,202,202,0.7)');
    } else {
      this.px(ctx, sx - 3, sy - 2, 6, 1, '#78350f');
    }

    // ---- BIỂU TƯỢNG SCANDAL / ĐÈN TRẠNG THÁI ----
    if (m.scandal) {
      this.px(ctx, sx - 13, sy - 15, 7, 8, '#dc2626');
      this.px(ctx, sx - 10, sy - 14, 1, 4, '#ffffff');
      this.px(ctx, sx - 10, sy - 9, 1, 1, '#ffffff');
    }
    // Chấm trạng thái màu trên đầu (Thuận/Do dự/Chống)
    if (m.voteResult === null) {
      const indCol = mood === 'support' ? '#22c55e' : (mood === 'undecided' ? '#facc15' : '#ef4444');
      this.px(ctx, sx - 2, sy - 19, 4, 3, '#0c0806');
      this.px(ctx, sx - 1, sy - 18, 2, 1, indCol);
    }
  }

  // ---- CẢNH VỆ PIXEL (dùng trong hoạt cảnh áp giải 10 giây) ----
  drawGuard(ctx, x, y, time, stepPhase) {
    const bob = Math.sin(time * 14 + stepPhase) > 0 ? -1 : 0;
    const gx = x | 0;
    const gy = (y + bob) | 0;
    // Bóng
    this.px(ctx, gx - 6, gy + 12, 12, 3, 'rgba(0,0,0,0.45)');
    // Đồng phục cảnh vệ xanh hải quân đậm
    this.px(ctx, gx - 6, gy + 1, 12, 11, '#0f172a');
    this.px(ctx, gx - 6, gy + 1, 12, 2, '#1e3a8a');
    this.px(ctx, gx - 6, gy + 1, 3, 2, '#facc15'); // cầu vai vàng
    this.px(ctx, gx + 3, gy + 1, 3, 2, '#facc15');
    this.px(ctx, gx - 1, gy + 3, 2, 6, '#38bdf8'); // cà vạt
    // Đầu
    this.px(ctx, gx - 5, gy - 8, 10, 9, '#ecc29f');
    // Mũ kê-pi cảnh vệ
    this.px(ctx, gx - 6, gy - 12, 12, 4, '#0f172a');
    this.px(ctx, gx - 7, gy - 9, 14, 1, '#1e293b');
    this.px(ctx, gx - 1, gy - 11, 2, 2, '#facc15'); // huy hiệu mũ
    // Mắt nghiêm nghị
    this.px(ctx, gx - 3, gy - 5, 2, 2, '#020617');
    this.px(ctx, gx + 1, gy - 5, 2, 2, '#020617');
  }

  // ---- GHẾ CHỦ TỌA Ở ĐÁY PHÒNG ----
  drawChairmanAvatar(ctx, state) {
    const x = 240;
    const y = 278 + (Math.sin(state.time * 2) > 0.5 ? -1 : 0);
    // Đứng/ngồi nhìn từ sau lưng lên hội trường
    this.px(ctx, x - 11, y - 4, 22, 12, '#1c120d');
    this.px(ctx, x - 9, y - 6, 18, 6, '#291a12');
    this.px(ctx, x - 8, y - 14, 16, 10, '#111827'); // tóc sau gáy
    this.px(ctx, x - 10, y - 16, 20, 2, '#facc15'); // viền vàng ghế chủ tọa
  }

  // ---- RENDER KHUNG HÌNH CHÍNH ----
  render(state) {
    const b = this.b;
    const W = this.LW;
    const H = this.LH;
    const t = state.time;

    // 1. Copy phòng tĩnh gỗ sồi & thảm đỏ rượu vang
    b.drawImage(this.roomCache, 0, 0);

    // 2. Hai cửa sổ vòm đón nắng & tia nắng xiên
    this.drawArchedWindow(b, 48, 10, 58, 52, state.tension, t);
    this.drawArchedWindow(b, 374, 10, 58, 52, state.tension, t);

    // 3. Đèn tường nến đồng lung linh
    this.drawSconce(b, 146, 30, t, 0);
    this.drawSconce(b, 334, 30, t, 2.2);

    // 4. Hai chậu cây xanh pixel rung nhẹ hai bên phòng
    this.drawPottedPlant(b, 26, 70, t, 0.3);
    this.drawPottedPlant(b, 454, 70, t, 2.1);

    // 5. Đèn LED micro trên bàn theo trạng thái phiếu bầu
    SEAT_LAYOUT_480.forEach((seat, idx) => {
      const m = state.ministers[idx];
      if (!m) return;
      let led = '#f59e0b';
      if (m.sealed || m.vacant) led = '#374151';
      else if (m.voteResult === true) led = '#22c55e';
      else if (m.voteResult === false) led = '#ef4444';
      else if (m.voteResult === 'abstain') led = '#cbd5e1';
      else if (m.support >= 65) led = '#4ade80';
      else if (m.support < 40) led = '#ef4444';

      const lx = seat.deskSide === 'south' ? seat.x + 2 : (seat.deskSide === 'east' ? 110 : 368);
      const ly = seat.deskSide === 'south' ? 104 : seat.y + 3;
      this.px(b, lx, ly, 2, 2, led);
    });

    // 6. Hạt bụi vàng trôi trong tia nắng
    this.motes.forEach((m) => {
      const mx = (m.x + Math.sin(t * 0.6 + m.phase) * 4) | 0;
      const my = ((m.y + t * m.speed * 18) % 165 + 42) | 0;
      this.px(b, mx, my, m.big ? 2 : 1, m.big ? 2 : 1, 'rgba(255, 240, 175, 0.48)');
    });

    // 7. Vẽ 14 Bộ trưởng
    state.ministers.forEach((m, idx) => {
      const seat = SEAT_LAYOUT_480[idx];
      this.drawMinisterSprite(b, m, seat.x, seat.y, state);
    });

    // 8. Ghế Chủ tọa
    this.drawChairmanAvatar(b, state);

    // 9. Hoạt cảnh ÁP GIẢI 10 GIÂY (trên pixel buffer)
    let arrestOverlayPos = null;
    if (state.arrestAnim) {
      const anim = state.arrestAnim;
      const elapsed = anim.elapsed;
      const seat = SEAT_LAYOUT_480[anim.targetId];
      const target = state.ministers[anim.targetId];

      // Màn tối spotlight kịch tính
      b.save();
      b.fillStyle = 'rgba(10, 4, 8, 0.56)';
      b.fillRect(0, 0, W, H);
      b.restore();

      const doorX = 240;
      const doorY = 285;
      let focusX = seat.x;
      let focusY = seat.y;

      if (elapsed < 1.8) {
        // Bật đèn spotlight + đối tượng run sợ
        this.drawMinisterSprite(b, target, seat.x, seat.y, state, 'scared');
      } else if (elapsed < 4.2) {
        // 2 cảnh vệ chạy từ cửa đôi đến ghế
        const p = (elapsed - 1.8) / 2.4;
        const e = p * (2 - p);
        const cx = doorX + (seat.x - doorX) * e;
        const cy = doorY + (seat.y + 12 - doorY) * e;
        this.drawMinisterSprite(b, target, seat.x, seat.y, state, 'scared');
        this.drawGuard(b, cx - 14, cy, t, 0);
        this.drawGuard(b, cx + 14, cy, t, Math.PI);
        focusX = cx; focusY = cy;
      } else if (elapsed < 5.6) {
        // Khóa tay ngay cạnh ghế
        this.drawMinisterSprite(b, target, seat.x, seat.y, state, 'scared');
        this.drawGuard(b, seat.x - 16, seat.y + 4, t, 0);
        this.drawGuard(b, seat.x + 16, seat.y + 4, t, Math.PI);
        // Còng tay lấp lánh
        this.px(b, seat.x - 5, seat.y + 8, 10, 2, '#e2e8f0');
        focusX = seat.x; focusY = seat.y;
      } else if (elapsed < 8.8) {
        // Áp giải đi xuống và ra ngoài cửa đôi
        anim.phase = 'escort';
        const p = (elapsed - 5.6) / 3.2;
        const cx = seat.x + (doorX - seat.x) * p;
        const cy = seat.y + (doorY - seat.y) * p;
        this.drawMinisterSprite(b, target, cx, cy, state, 'scared');
        this.drawGuard(b, cx - 15, cy + 2, t, 0);
        this.drawGuard(b, cx + 15, cy + 2, t, Math.PI);
        focusX = cx; focusY = cy;
      } else {
        // 8.8s - 10.0s: Đóng dấu NIÊM PHONG lên ghế trống!
        anim.phase = 'seal';
        this.px(b, seat.x - 11, seat.y - 13, 22, 24, '#2a1710');
        this.px(b, seat.x - 10, seat.y - 12, 20, 22, '#3d2116');
        // Vẽ băng vàng-đen to đậm đập xuống
        for (let i = -14; i <= 14; i++) {
          const stripe = ((i + 30) >> 1) % 2 === 0 ? '#facc15' : '#18120c';
          this.px(b, seat.x + i, seat.y - 8 + Math.round(i * 0.6), 3, 4, stripe);
          this.px(b, seat.x + i, seat.y + 8 - Math.round(i * 0.6), 3, 4, stripe);
        }
        const slamScale = elapsed < 9.1 ? 1 + (9.1 - elapsed) * 4 : 1;
        const sz = Math.round(6 * slamScale);
        this.px(b, seat.x - sz, seat.y - sz, sz * 2, sz * 2, '#b91c1c');
        this.px(b, seat.x - sz + 2, seat.y - sz + 2, sz * 2 - 4, sz * 2 - 4, '#ef4444');
        focusX = seat.x; focusY = seat.y;
      }

      // Quầng sáng spotlight mềm
      const grad = b.createRadialGradient(focusX, focusY, 12, focusX, focusY, 56);
      grad.addColorStop(0, 'rgba(255, 244, 196, 0.25)');
      grad.addColorStop(1, 'rgba(255, 244, 196, 0)');
      b.fillStyle = grad;
      b.fillRect(0, 0, W, H);

      arrestOverlayPos = { x: focusX, y: focusY, elapsed };
    }

    // 10. Đẩy pixel buffer 480×300 lên canvas hiển thị 960×600 (KHÔNG LÀM MỜ)
    const d = this.displayCtx;
    d.imageSmoothingEnabled = false;
    d.clearRect(0, 0, this.canvas.width, this.canvas.height);
    d.drawImage(this.buf, 0, 0, this.canvas.width, this.canvas.height);

    // 11. Đường nối mật báo "đi đêm" (crisp overlay 960×600)
    for (let i = state.whisperLinks.length - 1; i >= 0; i--) {
      const l = state.whisperLinks[i];
      l.life -= 0.008;
      if (l.life <= 0) { state.whisperLinks.splice(i, 1); continue; }
      const a = SEAT_LAYOUT_480[l.from];
      const z = SEAT_LAYOUT_480[l.to];
      d.save();
      d.globalAlpha = Math.min(1, l.life);
      d.strokeStyle = l.color;
      d.lineWidth = 4;
      d.setLineDash([10, 8]);
      d.beginPath();
      d.moveTo(a.x * this.SCALE, a.y * this.SCALE);
      d.lineTo(z.x * this.SCALE, z.y * this.SCALE);
      d.stroke();
      d.restore();
    }

    // 12. Nhãn tên Bộ trưởng & thẻ biểu quyết (chữ sắc nét ở 960×600)
    state.ministers.forEach((m, idx) => {
      const seat = SEAT_LAYOUT_480[idx];
      const f = FACTIONS[m.faction];
      const sx = seat.x * this.SCALE;
      const sy = seat.y * this.SCALE;

      // Bảng tên
      const ny = sy + seat.nameOffsetY * this.SCALE;
      const bw = 92;
      const bh = 20;
      d.fillStyle = m.sealed ? 'rgba(66, 20, 8, 0.94)' : 'rgba(12, 8, 6, 0.90)';
      d.fillRect(sx - bw / 2, ny - bh / 2, bw, bh);
      d.strokeStyle = m.sealed ? '#facc15' : (state.selectedId === m.id ? '#fde047' : f.color);
      d.lineWidth = state.selectedId === m.id ? 2.5 : 1.5;
      d.strokeRect(sx - bw / 2, ny - bh / 2, bw, bh);

      d.font = "bold 12px 'Chakra Petch', sans-serif";
      d.textAlign = 'center';
      d.textBaseline = 'middle';
      d.fillStyle = m.sealed ? '#fde047' : (m.vacant ? '#a8a29e' : '#fef3c7');
      d.fillText(m.sealed ? 'NIÊM PHONG' : (m.vacant ? 'TRỐNG' : m.role), sx, ny + 0.5);

      // Thẻ biểu quyết cầm lên
      if (!m.sealed && !m.vacant && m.voteResult !== null) {
        const isYes = m.voteResult === true;
        const isAbs = m.voteResult === 'abstain';
        const cardCol = isAbs ? '#64748b' : (isYes ? '#16a34a' : '#dc2626');
        const label = isAbs ? '–' : (isYes ? '✓' : '✕');
        d.fillStyle = cardCol;
        d.fillRect(sx + 18, sy - 34, 24, 28);
        d.strokeStyle = '#ffffff';
        d.lineWidth = 2;
        d.strokeRect(sx + 18, sy - 34, 24, 28);
        d.fillStyle = '#ffffff';
        d.font = 'bold 17px sans-serif';
        d.fillText(label, sx + 30, sy - 19);
      }
    });

    // Nhãn Chủ tọa phía dưới
    d.fillStyle = 'rgba(12, 8, 6, 0.90)';
    d.fillRect(480 - 52, 570 - 11, 104, 22);
    d.strokeStyle = '#eab308';
    d.lineWidth = 1.5;
    d.strokeRect(480 - 52, 570 - 11, 104, 22);
    d.fillStyle = '#fde68a';
    d.font = "bold 12px 'Chakra Petch', sans-serif";
    d.textAlign = 'center';
    d.textBaseline = 'middle';
    d.fillText('CHỦ TỌA (BẠN)', 480, 570);

    // 13. Bong bóng thoại kịch tính khi đang áp giải 10 giây
    if (arrestOverlayPos) {
      const { x, y, elapsed } = arrestOverlayPos;
      let msg = '';
      if (elapsed < 1.8) msg = 'KHÔNG!! TÔI BỊ GÀI BẪY!';
      else if (elapsed < 4.2) msg = 'CẢNH VỆ ĐANG TIẾN VÀO!';
      else if (elapsed < 5.6) msg = 'THI HÀNH LỆNH BẮT GIỮ!';
      else if (elapsed < 8.8) msg = 'ÁP GIẢI RỜI KHỎI NGHỊ TRƯỜNG...';
      else msg = 'ĐÃ NIÊM PHONG GHẾ!';

      const bx = Math.max(115, Math.min(845, x * this.SCALE));
      const by = Math.max(96, y * this.SCALE - 58);
      d.save();
      d.font = "bold 14px 'Chakra Petch', sans-serif";
      const tw = d.measureText(msg).width + 20;
      d.fillStyle = 'rgba(28, 10, 10, 0.95)';
      d.fillRect(bx - tw / 2, by - 14, tw, 28);
      d.strokeStyle = '#facc15';
      d.lineWidth = 2;
      d.strokeRect(bx - tw / 2, by - 14, tw, 28);
      d.fillStyle = '#fef08a';
      d.textAlign = 'center';
      d.textBaseline = 'middle';
      d.fillText(msg, bx, by);
      d.restore();
    }

    // 14. Hiệu ứng chữ bay (Particles)
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.y -= 28 * 0.016;
      p.life -= 0.013;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      d.save();
      d.globalAlpha = Math.max(0, Math.min(1, p.life));
      d.font = "bold 20px 'VT323', monospace";
      d.textAlign = 'center';
      d.fillStyle = '#000000';
      d.fillText(p.text, p.x * this.SCALE + 1.5, p.y * this.SCALE + 1.5);
      d.fillStyle = p.color;
      d.fillText(p.text, p.x * this.SCALE, p.y * this.SCALE);
      d.restore();
    }
  }

  // Hit-test chính xác với tọa độ click/touch trên màn hình
  findMinisterAtClient(clientX, clientY, ministers) {
    const r = this.canvas.getBoundingClientRect();
    const lx = ((clientX - r.left) / r.width) * this.LW;
    const ly = ((clientY - r.top) / r.height) * this.LH;
    for (let i = 0; i < ministers.length; i++) {
      const seat = SEAT_LAYOUT_480[i];
      if (Math.hypot(lx - seat.x, ly - seat.y) <= 22 ||
          (Math.abs(lx - seat.x) <= 26 && Math.abs(ly - (seat.y + seat.nameOffsetY)) <= 8)) {
        return i;
      }
    }
    return null;
  }
}
