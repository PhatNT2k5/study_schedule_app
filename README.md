# Thời khóa biểu FAP

Web app (PWA) xem nhanh thời khóa biểu FAP của Đại học FPT, cài được trên laptop (Chrome/Edge) và Android. Giao diện kiểu HUD arcade đơn sắc, có linh vật mèo-ma.

- **Buổi tiếp theo**: đếm ngược theo giây, phòng, giảng viên.
- **Lịch tuần**: 7 cột theo đúng giờ trên laptop/tablet; trên điện thoại chuyển thành thanh chọn ngày + timeline.
- Phân biệt **học offline** (viền đen), **học online** (sọc chéo), **lịch thi** (nền đen). Bấm vào buổi để xem chi tiết.
- **Chạy offline hoàn toàn** sau lần mở đầu tiên: giao diện, font, icon và lịch đã lưu đều nằm trên máy. Chỉ cần mạng khi lấy lịch mới từ FAP.

## Deploy lên Vercel

Đây là trang tĩnh, không cần build.

1. Vào [vercel.com/new](https://vercel.com/new) → **Import** repo `study_schedule_app`.
2. Framework Preset: **Other**. Build Command và Output Directory để trống.
3. Bấm **Deploy**.

Mỗi lần push lên nhánh `main`, Vercel tự deploy lại.

## Cài thành app

- **Laptop (Chrome/Edge)**: mở trang → bấm nút **Cài app** trên trang, hoặc biểu tượng cài đặt ở cuối thanh địa chỉ.
- **Android (Chrome)**: mở trang → menu ⋮ → **Cài đặt ứng dụng** / **Thêm vào màn hình chính**.

## Cập nhật lịch từ FAP

FAP đăng nhập qua FeID và không cho trang khác đọc dữ liệu, nên app lấy lịch qua một dấu trang (bookmarklet) chạy ngay trên trang FAP bạn đã đăng nhập:

1. Trong app bấm **Cập nhật**.
2. Lần đầu: kéo nút **⟳ Lấy TKB** lên thanh dấu trang. Trên Android: bấm **Sao chép mã**, tạo một dấu trang tên `LayTKB` và dán mã vào ô URL.
3. Bấm **Mở FAP**, đăng nhập.
4. Ở trang FAP bấm dấu trang **Lấy TKB** (Android: gõ `LayTKB` vào thanh địa chỉ rồi chọn dấu trang). Nó quét từ 2 tuần trước đến hết các tuần có lịch, rồi tự mở lại app với dữ liệu mới.

Nếu dấu trang không chạy: ở trang FAP nhấn F12 → Console, dán mã đã sao chép rồi Enter.

### Chuyển lịch sang điện thoại (không cần dấu trang)

Cập nhật trên laptop, rồi trong app bấm **Cập nhật → Sang máy khác**. Quét mã QR bằng camera điện thoại (hoặc gửi link qua Zalo/Messenger cho chính bạn), mở bằng Chrome là lịch được nhập vào app. Dữ liệu được nén (deflate) và nằm trong phần `#` của link.

## Quyền riêng tư

- Repo **không** chứa dữ liệu cá nhân nào.
- Dữ liệu lịch chỉ được chuyển từ tab FAP sang app qua phần `#` của đường dẫn (không gửi lên máy chủ), rồi lưu trong `localStorage` của trình duyệt. Mỗi thiết bị cập nhật riêng.

## Cấu trúc

| Tệp | Vai trò |
| --- | --- |
| `index.html` | Bố cục trang |
| `styles.css` | Giao diện HUD |
| `app.js` | Hiển thị, đếm ngược, chuyển tuần, nhập dữ liệu, bộ quét FAP (`SCRAPER`) |
| `sw.js` | Service worker (offline): trang và code lấy mạng trước nhưng quá 3 giây thì dùng bản đã lưu; font/icon lấy từ bộ nhớ. Tăng `VERSION` khi sửa code |
| `manifest.webmanifest`, `icons/` | Thông tin cài đặt PWA |
| `fonts/`, `fonts.css` | Font tự host (Lexend Exa, Be Vietnam Pro, JetBrains Mono, Silkscreen; SIL OFL 1.1, qua Fontsource) |
| `vendor/qrcode.js` | Thư viện tạo mã QR (qrcode-generator 1.4.4, MIT) |
| `vercel.json` | Header cache cho Vercel |

Khi FAP đổi cấu trúc trang, chỉ cần sửa hàm `SCRAPER` trong `app.js`. Hàm này được chuyển thành bookmarklet nên không dùng biến ngoài, không dùng ký tự `%`, và mỗi lệnh kết thúc bằng `;`. Sau khi sửa, bấm **Cập nhật** trong app để lấy lại dấu trang mới.
