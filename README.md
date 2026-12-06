# S-STORES

Nền tảng bán hàng online miễn phí cho mọi người. Mỗi người tạo một cửa hàng riêng, quản lý sản phẩm và đơn hàng, rồi gửi link cho khách đặt hàng. Chạy như web app (PWA), cài được lên điện thoại.

Demo: https://s-stores.vercel.app

## Tính năng

**Người bán (`dashboard.html`)**
- Mọi ô upload đều kéo thả hoặc click chọn file
- Quản lý sản phẩm: giá nhập, giá bán, lợi nhuận, tồn kho, ảnh, thuộc tính phân loại (màu, size, dung lượng...)
- Combo sản phẩm, nhập hàng và lịch sử nhập
- Hóa đơn giấy khi nhập hàng (không bắt buộc): lưu trên Firebase Storage, xem phóng to, tải về hoặc xóa ngay trong lịch sử nhập
- Quản lý đơn hàng, xem biên lai chuyển khoản, biểu đồ thống kê bán hàng
- Chat trực tiếp với khách
- Quản lý cửa hàng: tên, logo, liên hệ, mạng xã hội, ngân hàng, trạng thái (mở / tạm nghỉ / đóng hẳn)
- Xóa tài khoản vĩnh viễn (xem bên dưới)

**Người mua (`store.html`)**
- Xem sản phẩm và combo, tìm kiếm
- Giỏ hàng, đặt hàng, theo dõi đơn theo trạng thái (Đã đặt, Chờ, Đã xác nhận, Giao, Xong, Hủy)
- Chat với cửa hàng

## Cấu trúc thư mục

| File | Vai trò |
|---|---|
| `index.html` | Trang chủ, banner cài PWA |
| `register.html` | Đăng ký / đăng nhập người bán |
| `dashboard.html` | Trang quản lý cửa hàng |
| `store.html` | Trang cửa hàng cho khách mua |
| `theme.css` | Giao diện dùng chung cho cả 4 trang (bản nhẹ cho mobile) |
| `manifest.json` | Cấu hình PWA |
| `sw.js` | Service worker: cache tài nguyên, ảnh và dữ liệu Firebase, push notification |
| `vercel.json` | Rewrite cho link ngắn |

## Link cửa hàng

Link ngắn có tên cửa hàng:

```
https://s-stores.vercel.app/ca-phe-x7k2
```

`vercel.json` chuyển `/<ma-cua-hang>` sang `store.html?store=<ma-cua-hang>`. Link cũ dạng `store.html?store=...` vẫn dùng được.

Mã cửa hàng (`storeId`) được tạo lúc đăng ký từ tên cửa hàng (bỏ dấu tiếng Việt) cộng 4 ký tự ngẫu nhiên. Mã này là khóa dữ liệu nên **không đổi** khi bạn đổi tên cửa hàng.

## Dữ liệu trên Firebase Realtime Database

| Đường dẫn | Nội dung |
|---|---|
| `users/{userId}` | Tài khoản: email hoặc SĐT đăng nhập, mật khẩu, `storeId`, `storeName` |
| `stores/{storeId}` | `products`, `combos`, `orders`, `importHistory`, `storeInfo` |
| `invoices/{storeId}/*` (Storage) | Ảnh hóa đơn giấy nhập hàng; nếu Storage từ chối thì ảnh nén được lưu thẳng trong `importHistory` |
| `chats/{storeId}_{sdtKhach}` | Tin nhắn và `lastMessage`, `unreadCount` của từng khách |

Tên cửa hàng hiển thị lấy từ `stores/{storeId}/storeInfo/storeName`. Khi đổi tên, hệ thống đồng bộ lại header, `localStorage` và `users/{userId}/storeName`.

## Xóa tài khoản vĩnh viễn

Vào **Quản lý cửa hàng**, mục **Vùng nguy hiểm**, bấm **Xóa tài khoản vĩnh viễn**, nhập mật khẩu và gõ `XOA`. Hệ thống xóa:

- `users/*` của tài khoản (email/SĐT đăng nhập được giải phóng để đăng ký lại)
- `stores/{storeId}`
- toàn bộ `chats/{storeId}_*`
- `localStorage`, `sessionStorage` và cache dữ liệu của service worker trên thiết bị

Ảnh hóa đơn trên Storage chỉ bị xóa khi xóa từng dòng hoặc toàn bộ lịch sử nhập, chưa xóa khi xóa tài khoản.

Thao tác này không thể khôi phục.

## Triển khai

1. Đẩy toàn bộ file lên GitHub.
2. Import repo vào [Vercel](https://vercel.com), không cần build (site tĩnh).
3. Đảm bảo `vercel.json` nằm ở thư mục gốc. Nếu đã có sẵn, gộp mục `rewrites` vào.
4. Cấu hình Firebase (`firebaseConfig`) trong các file HTML cho đúng project của bạn.

## Công nghệ

HTML, JavaScript, Tailwind CSS (CDN), Font Awesome, Firebase 8.10.1 (Realtime Database, Storage), PWA (manifest + service worker), Vercel.

## Lưu ý bảo mật

- Mật khẩu hiện đang lưu dạng văn bản thường trong `users`. Nên chuyển sang Firebase Authentication.
- Cần viết Firebase Security Rules chặt chẽ. Nếu rules đang mở, bất kỳ ai cũng có thể đọc, ghi hoặc xóa dữ liệu.

## Ý tưởng phát triển

- Đổi mã cửa hàng (chuyển dữ liệu sang mã mới, mã cũ chuyển hướng)
- Đăng nhập bằng Firebase Authentication
- Xóa dữ liệu ảnh (kể cả hóa đơn) đã tải lên Firebase Storage khi xóa tài khoản
- Thêm chế độ sáng và công tắc đổi giao diện
