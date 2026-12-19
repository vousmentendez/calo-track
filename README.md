# CaloTrack — PWA Theo dõi Calo & Cân nặng (Offline-First)

Ứng dụng PWA tiếng Việt, thiết kế mobile-first, lưu dữ liệu cục bộ trước (`localStorage`), hoạt động ngoại tuyến nhờ Service Worker và sẵn sàng đóng gói thành APK Android (TWA / PWABuilder).

## Tính năng chính

- **Hôm nay**:
  - Chọn ngày, vòng tròn hiển thị kcal còn lại so với mục tiêu (mặc định `2000 kcal`), tự tính **BMR (Mifflin-St Jeor)**, **TDEE** và **mức thâm hụt** dựa trên lần cân gần nhất.
  - Nhập cân nặng buổi sáng mỗi ngày.
  - Theo dõi nước uống (`+250 ml`, `+500 ml`, `−250 ml`, mục tiêu mặc định `2500 ml`).
  - 5 bữa: **Sáng (400)**, **Trưa (575)**, **Phụ chiều (150)**, **Tối (575)**, **Hoa quả (300)** — tự động scale theo `mục tiêu / 2000`.
  - **Gợi ý tinh bột**: sau khi thêm các món khác trong bữa, tự tính số gam **Cơm trắng / Bún tươi / Bánh phở / Khoai lang** cần thêm để đạt đúng mục tiêu bữa, kèm nút **Thêm nhanh**.
- **Cân nặng**: đồ thị đường theo ngày (SVG offline), thống kê cân bắt đầu / hiện tại / thay đổi / tốc độ `kg/tuần`, bộ lọc 7 / 30 / 90 ngày / Tất cả.
- **Cài đặt**: hồ sơ cá nhân, mục tiêu calo & nước, Dark mode, thêm/xóa món tự tạo (`kcal/100g`), sao lưu JSON và đồng bộ Google Sheet.

## Chạy thử trên máy

```bash
python -m http.server 8080
```

Mở trình duyệt tại `http://localhost:8080`.

## Cấu hình đồng bộ Google Sheet

1. Vào [Google Cloud Console](https://console.cloud.google.com/) → tạo dự án mới → bật **Google Sheets API**.
2. Vào **APIs & Services → OAuth consent screen**: cấu hình ứng dụng (External) và thêm email của bạn vào mục **Test users**.
3. Vào **Credentials → Create Credentials → OAuth client ID** → chọn **Web application**:
   - Thêm địa chỉ web của bạn vào **Authorized JavaScript origins** (ví dụ `http://localhost:8080` và domain HTTPS khi deploy).
   - Sao chép **Client ID** (`...apps.googleusercontent.com`).
4. Tạo một Google Sheet mới, sao chép **Sheet ID** (chuỗi nằm giữa `/d/` và `/edit` trong URL, hoặc dán thẳng cả URL).
5. Nhập **Client ID** và **Sheet ID** vào màn **Cài đặt** trong app → bấm **Đẩy lên Sheet** hoặc **Tải từ Sheet**. Tab `NhatKy` sẽ tự động được tạo nếu chưa có.

## Đóng gói thành APK Android

1. Deploy toàn bộ thư mục này lên một host HTTPS tĩnh (GitHub Pages, Cloudflare Pages, Netlify hoặc Vercel).
2. Mở [PWABuilder](https://www.pwabuilder.com/) → nhập URL HTTPS của app → chọn **Package for Stores → Android** để tải file `.apk` / `.aab` (Trusted Web Activity).
3. *(Tùy chọn)* Thêm file `.well-known/assetlinks.json` theo hướng dẫn của PWABuilder để ẩn thanh địa chỉ trình duyệt khi mở APK.
