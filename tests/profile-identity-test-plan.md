# Kế hoạch Kiểm thử — Cập nhật Tên & Ảnh đại diện (Profile Identity)

## Mục lục

1. [Phạm vi kiểm thử](#1-phạm-vi-kiểm-thử)
2. [Kịch bản kiểm thử Server Actions](#2-kịch-bản-kiểm-thử-server-actions)
3. [Kịch bản kiểm thử Giao diện (UI Components)](#3-kịch-bản-kiểm-thử-giao-diện-ui-components)
4. [Lệnh chạy kiểm thử](#4-lệnh-chạy-kiểm-thử)

## 1. Phạm vi kiểm thử

Kiểm thử luồng cập nhật họ tên hiển thị (`fullName`) và ảnh đại diện (`avatarUrl`) từ trang `/settings` thông qua 2 RPC của `ProfileService`:

- `ProfileService.CreateProfileImageUpload`: xin presigned URL để upload ảnh trực tiếp lên S3 (`PUT`).
- `ProfileService.UpdateIdentity`: lưu `fullName` và/hoặc `avatarUrl` mới vào hồ sơ người dùng.

## 2. Kịch bản kiểm thử Server Actions

File kiểm thử: `tests/unit/profile/profile-actions.test.ts`

| STT | Kịch bản                                          | Đầu vào                                                                               | Kết quả mong đợi                                                                                                                          |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Cập nhật tên hiển thị và avatar thành công        | `fullName: "  Minh Tran  "`, `avatarUrl: "https://cdn.fitai.io/avatars/usr-123.webp"` | Tự động trim khoảng trắng, gọi `client.updateIdentity` với dữ liệu chuẩn hóa và trả về `{ success: true, fullName, avatarUrl, message }`. |
| 2   | Từ chối tên hiển thị rỗng / chỉ chứa khoảng trắng | `fullName: "   "`                                                                     | Trả về `{ success: false, message: "Display name cannot be empty." }` và **không** gọi gRPC backend.                                      |
| 3   | Xin presigned URL upload ảnh hợp lệ               | `fileName: "photo.png"`, `contentType: "image/png"`                                   | Gọi `client.createProfileImageUpload` và trả về `{ success: true, uploadUrl, publicUrl }`.                                                |
| 4   | Từ chối định dạng ảnh không được hỗ trợ           | `fileName: "animated.gif"`, `contentType: "image/gif"`                                | Trả về `{ success: false }` kèm thông báo định dạng không hợp lệ (chỉ chấp nhận JPEG, PNG, WebP) và **không** gọi gRPC backend.           |

## 3. Kịch bản kiểm thử Giao diện (UI Components)

File kiểm thử: `tests/unit/profile/profile-components.test.tsx`

| STT | Kịch bản                           | Thao tác                                                                            | Kết quả mong đợi                                                                                                                                                                    |
| --- | ---------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Hiển thị mục mới trong `/settings` | Render `ProfileSettingsView`                                                        | Hiển thị nhóm **Public Profile**, dòng **Name & Avatar** cùng tên hiển thị hiện tại của người dùng.                                                                                 |
| 2   | Cập nhật tên hiển thị qua modal    | Nhấn **Name & Avatar**, nhập tên mới `"Emma Tran"`, nhấn **Save Changes**           | Gọi `updateIdentityServerAction({ fullName: "Emma Tran" })`, đóng modal và cập nhật tên mới ngay trên trang `/settings`.                                                            |
| 3   | Upload ảnh đại diện mới và lưu     | Nhấn **Name & Avatar**, chọn file `avatar.png` (`image/png`), nhấn **Save Changes** | Gọi `createProfileImageUploadServerAction` lấy `uploadUrl` + `publicUrl`, gửi `PUT` binary file lên `uploadUrl`, sau đó gọi `updateIdentityServerAction({ avatarUrl: publicUrl })`. |

## 4. Lệnh chạy kiểm thử

```bash
pnpm vitest run tests/unit/profile/profile-actions.test.ts tests/unit/profile/profile-components.test.tsx
pnpm audit:skills
pnpm typecheck
```
