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

## Đồng bộ giữa laptop, điện thoại, tablet

Trong app bấm **⚙ Thiết lập → Tạo mã đồng bộ** trên một máy, rồi trên các máy còn lại nhập mã đó (hoặc quét QR). Lịch, các lần check-in và địa điểm tự gộp giữa các máy mỗi khi mở app, sau khi cập nhật từ FAP, sau khi check-in và mỗi 5 phút khi đang mở.

- Dữ liệu được **mã hóa AES-GCM ngay trên máy**, khóa sinh từ mã đồng bộ. Máy chủ chỉ giữ chuỗi đã mã hóa, không đọc được lịch.
- Gộp: lịch lấy bản lấy từ FAP mới nhất; check-in và địa điểm lấy hợp của các máy.
- Dữ liệu trên máy chủ tự xóa sau 180 ngày không đồng bộ.

### Bật máy chủ đồng bộ (một lần)

API `api/sync.js` chạy trên Vercel và lưu vào Upstash Redis (gói miễn phí đủ dùng):

1. Vào project trên Vercel → tab **Storage** → **Create Database** → chọn **Upstash for Redis** (Marketplace) → tạo database (chọn vùng gần Việt Nam, ví dụ Singapore).
2. Chọn **Connect Project** → chọn project `study_schedule_app`. Vercel tự thêm biến `KV_REST_API_URL` và `KV_REST_API_TOKEN`.
3. Vào tab **Deployments** → bản mới nhất → **Redeploy**.

Chưa làm bước này thì app vẫn chạy bình thường, chỉ báo "Máy chủ đồng bộ chưa được bật".

## Check-in GPS

**⚙ Thiết lập → Bật check-in GPS**. Khi bạn mở app trong khoảng 90 phút trước buổi học offline đầu tiên đến hết buổi cuối của ngày, app hỏi vị trí một lần. Nếu bạn ở trong bán kính 350 m quanh ĐH FPT TP.HCM (hoặc địa điểm bạn tự thêm), các buổi offline trong ngày kết thúc sau thời điểm đó được đánh dấu **◉ Đã tới trường**.

- Đây là ghi nhận riêng của bạn, **tách biệt với điểm danh của FAP** (do giảng viên điểm danh), không ghi đè.
- Web app chỉ lấy được vị trí khi đang mở trên màn hình, không theo dõi ngầm.
- Không lưu tọa độ, chỉ lưu thời điểm có mặt ở trường.

## Quyền riêng tư

- Repo **không** chứa dữ liệu cá nhân nào.
- Dữ liệu lịch được chuyển từ tab FAP sang app qua phần `#` của đường dẫn, rồi lưu trong `localStorage`. Khi bật đồng bộ, chỉ bản đã mã hóa được gửi lên máy chủ.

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
| `api/sync.js` | API đồng bộ (Vercel Function + Upstash Redis), chỉ lưu dữ liệu đã mã hóa |
| `vercel.json` | Header cache cho Vercel |

Khi FAP đổi cấu trúc trang, chỉ cần sửa hàm `SCRAPER` trong `app.js`. Hàm này được chuyển thành bookmarklet nên không dùng biến ngoài, không dùng ký tự `%`, và mỗi lệnh kết thúc bằng `;`. Sau khi sửa, bấm **Cập nhật** trong app để lấy lại dấu trang mới.
