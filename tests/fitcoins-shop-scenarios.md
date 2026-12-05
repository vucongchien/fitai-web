# FitCoins Shop

1. [Mua và đồng bộ giữa hai phiên](#mua-và-đồng-bộ-giữa-hai-phiên)
2. [Áp dụng phiên bản khung](#áp-dụng-phiên-bản-khung)
3. [Làm mới tồn khiên](#làm-mới-tồn-khiên)
4. [Kiểm tra contract cục bộ](#kiểm-tra-contract-cục-bộ)

## Mua và đồng bộ giữa hai phiên

Chạy fixture `TestShopBrowserFixture` của `gym-companion` với
`FITAI_SHOP_TEST_POSTGRES` trỏ tới PostgreSQL test và `FITAI_SHOP_BROWSER_PORT`
là cổng loopback. Đặt `FITAI_RPC_URL` của Next dev trỏ vào fixture rồi truyền ID
`FITAI_SHOP_AUTHOR` và `FITAI_SHOP_VIEWER` từ output fixture khi chạy
`pnpm test:e2e tests/e2e/fitcoins-shop.spec.ts --project=chromium`.
Fixture cấp sẵn 100 FitCoins cho người mua và chỉ dành cho một lượt chạy.

Kiểm tra lối vào từ Home, xác nhận đổi, trang bị, thẻ bài Community đang mở trong
phiên khác, hồ sơ công khai, kết quả Solo, tháo khung và số dư sau khi đổi khiên.
Trình duyệt chủ động hủy phản hồi sau lượt đổi đầu đã commit, sau đó tải lại
trang và kiểm tra cùng mã yêu cầu để đối chiếu không trừ coin lần hai.
Shop và dữ liệu quyền sở hữu đi qua PostgreSQL thật. Bài đăng và trận Solo là
dữ liệu fixture cố định.

## Áp dụng phiên bản khung

Chạy `pnpm test tests/unit/avatar-appearances.test.ts`. Phản hồi cũ có khung
không được ghi đè một lượt tháo đã được xác nhận. Phản hồi của một tác giả không
được thay đổi khung của người dùng khác.

## Làm mới tồn khiên

Mở shop ở hai tab cùng tài khoản và đổi khiên ở một tab. Tab còn lại cập nhật
kho và số dư khi quay lại tab. Chạy `pnpm test tests/unit/shop-snapshot.test.ts`
để kiểm tra lượt đọc định kỳ sau khi khiên được tiêu và phản hồi cũ đến sau
một lượt làm mới mới hơn.

## Kiểm tra contract cục bộ

Khi proto FitCoins chưa có revision trên GitHub, tạo worktree backend từ
revision trong `contracts.lock.json` và đưa hai file proto FitCoins vào đó. Trỏ
`FITAI_BACKEND_DIR` vào worktree rồi chạy `pnpm proto:check --local` để đối chiếu
toàn bộ file sinh. CI dùng `pnpm proto:check` và cần revision backend trên GitHub
có chứa bản proto mới.
