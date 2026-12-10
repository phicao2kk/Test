# S-STORES

Nền tảng bán hàng online miễn phí cho mọi người. Mỗi người tạo một cửa hàng riêng, quản lý sản phẩm và đơn hàng, rồi gửi link cho khách đặt hàng. Chạy như web app (PWA), cài được lên điện thoại.

Demo: https://s-stores.vercel.app

## Tính năng

**Người bán (`dashboard.html`)**
- Quản lý sản phẩm: giá nhập, giá bán, lợi nhuận, tồn kho, ảnh, thuộc tính phân loại (màu, size, dung lượng...)
- Combo sản phẩm, nhập hàng và lịch sử nhập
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
| `manifest.json` | Cấu hình PWA |
| `ux-dialog.js` | Hộp thoại xác nhận / thông báo hiện đại |
| `ux-ship.js` | Tính phí vận chuyển dùng chung |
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
| `chats/{storeId}_{sdtKhach}` | Tin nhắn và `lastMessage`, `unreadCount` của từng khách |

Tên cửa hàng hiển thị lấy từ `stores/{storeId}/storeInfo/storeName`. Khi đổi tên, hệ thống đồng bộ lại header, `localStorage` và `users/{userId}/storeName`.

## Xóa tài khoản vĩnh viễn

Vào **Quản lý cửa hàng**, mục **Vùng nguy hiểm**, bấm **Xóa tài khoản vĩnh viễn**, nhập mật khẩu và gõ `XOA`. Hệ thống xóa:

- `users/*` của tài khoản (email/SĐT đăng nhập được giải phóng để đăng ký lại)
- `stores/{storeId}`
- toàn bộ `chats/{storeId}_*`
- `localStorage`, `sessionStorage` và cache dữ liệu của service worker trên thiết bị

Thao tác này không thể khôi phục.

## Vận chuyển

Vào **Quản lý cửa hàng → Quản lý vận chuyển** để chọn một trong ba cách:

| Chế độ | Cách tính |
|---|---|
| Tính phí ship | Đồ ăn: giá mỗi km (mặc định 8.000đ/km). Hàng hóa: phí khởi điểm theo vùng (nội tỉnh 20.000đ, liên tỉnh gần 30.000đ, đường dài 40.000đ) + 5.000đ cho mỗi 0,5 kg vượt mức khởi điểm. Mọi mức đều chỉnh được. |
| Phí cố định | Một mức phí cho mọi đơn giao tận nơi. |
| Miễn phí ship | Dành cho bán đồ thiện nguyện hoặc shop hỗ trợ ship. |

- Mỗi sản phẩm chọn **loại hàng** (đồ ăn / hàng hóa) và **cân nặng**. Giỏ hàng lẫn hai loại thì lấy mức phí cao hơn.
- Khoảng cách = quãng đường lái xe thực tế giữa vị trí shop và vị trí khách (GPS hoặc tìm theo địa chỉ). Không tính được thì dùng đường chim bay x 1,3 (số ước tính). Nguồn dữ liệu xem mục **Định vị & khoảng cách** bên dưới.
- Shop chưa đặt vị trí hoặc khách không xác định được vị trí: đơn vẫn đặt được, phí ship ghi "shop báo sau".
- Đơn lưu thêm `shippingFee`, `total` (= hàng + ship) và `shipping`. `subtotal` vẫn là tiền hàng nên doanh thu không bị cộng phí ship.

## Định vị & khoảng cách (Goong, tự dự phòng OpenStreetMap)

`ux-ship.js` xử lý tìm địa chỉ, tỉnh của một điểm và quãng đường, theo thứ tự:

| Việc | Ưu tiên | Dự phòng tự động |
|---|---|---|
| Địa chỉ -> tọa độ | Goong `/Geocode` | OpenStreetMap Nominatim |
| Tọa độ -> tỉnh | Goong `/Geocode?latlng=` | Nominatim reverse |
| Quãng đường | Goong `/DistanceMatrix` (xe máy `bike`) | Google Maps (nếu có key) rồi OSRM, cuối cùng đường chim bay x 1,3 |

- Chuyển dự phòng khi: hết hạn mức (HTTP 429 hoặc `OVER_QUERY_LIMIT`), key sai hoặc bị chặn (401/403), lỗi máy chủ 5xx, mất mạng hoặc quá 5 giây. Yêu cầu đó được làm lại ngay bằng OSM/OSRM nên khách không thấy lỗi.
- Sau lỗi, hệ thống tạm ngừng gọi Goong để khỏi chờ timeout ở mỗi lần bấm: hết hạn mức 5 phút, tăng gấp đôi mỗi lần còn lỗi, tối đa 6 giờ; key lỗi 6 giờ; lỗi mạng/máy chủ 1 phút. Hết thời gian tự thử lại. Trạng thái lưu ở `localStorage` (`ux_goong_off`).
- Kết quả Goong được nhớ 30 ngày (tối đa 80 mục, `ux_geo_cache`) để tiết kiệm hạn mức miễn phí.
- Không có key thì chạy như trước (chỉ OSM/OSRM).
- Đặt key: sửa `GOONG_KEY` đầu khối Goong trong `ux-ship.js`, hoặc đặt `window.UX_GOONG_KEY` trước khi tải file, hoặc gọi `UXShip.setGoongKey('...')`. Đổi loại xe bằng `GOONG_VEHICLE` (`car`, `bike`, `taxi`, `truck`, `hd`).
- Kiểm tra: mở console gõ `UXShip.goongStatus()` để xem Goong đang chạy hay tạm ngừng và nguồn của lần gọi gần nhất.
- Key Goong nằm trong mã phía trình duyệt nên ai cũng xem được. Hãy vào trang quản lý key của Goong, thêm giới hạn URL cho tên miền của bạn (ví dụ `s-stores.vercel.app`).
- Bản đồ chọn ghim: dùng **Goong Map** (goong-js, vector/WebGL, Maptiles key riêng `GOONG_MAPTILES_KEY` trong `ux-ship.js`). Tự chuyển sang Leaflet + OpenStreetMap, rồi Esri, rồi CARTO khi: không tải được goong-js, máy không có WebGL, bản đồ không lên sau 9 giây, hết hạn mức (429), key sai (401/403) hoặc ô bản đồ lỗi liên tục (kể cả giữa lúc đang dùng, vị trí và ghim được giữ nguyên). Lỗi thì tạm ngừng Goong Map (`ux_gmap_off`): hết hạn mức 5 phút tăng gấp đôi tối đa 6 giờ, key lỗi 6 giờ, lỗi mạng 1 phút. Lớp vệ tinh luôn dùng ảnh Esri. Đổi key: `UXShip.setGoongMapKey('...')`; xem `UXShip.goongStatus().map`.

## Hộp thoại

`ux-dialog.js` cung cấp `UXDialog.confirm()` và `UXDialog.alert()` thay cho hộp thoại của trình duyệt, tự vừa khung hình và theo theme.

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
- Xóa dữ liệu ảnh đã tải lên Firebase Storage khi xóa tài khoản
