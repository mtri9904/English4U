# Dịch tin tức

Chạy từ thư mục `english4u-backend` với .NET SDK 9.

```sh
dotnet run --project NewsTranslation.Tests
```

Bộ kiểm thử dùng SQLite tạm và mô phỏng phản hồi bên ngoài. Thêm
`-- --live-gtx` để gửi một nhóm gồm hai câu tự viết tới Google GTX.
Các bài kiểm tra AI chỉ kiểm tra giao thức và cách lưu kết quả, không gọi model thật.

## Cấu hình backend

Cấu hình trong `EnglishExamApp.API/appsettings.json` hoặc dùng biến môi trường.
Khởi động lại API để áp dụng thay đổi.

| Biến | Mặc định | Chức năng |
| --- | --- | --- |
| `NewsTranslation__BackgroundEnabled` | `true` | Khi tắt, chỉ gửi các đoạn được yêu cầu đến GTX. Khi bật, lần đồng bộ tiếp theo sẽ đưa các bài vào hàng đợi và tiếp tục dịch các đoạn còn thiếu. |
| `NewsTranslation__ReviewEnabled` | `true` | Chỉ chạy khi bật dịch nền. Sau khi có đủ bản dịch, gửi ngữ cảnh và các đoạn cần kiểm tra đến model. |
| `NewsTranslation__ReviewModel` | `gemma-4-31b-it` | Model mặc định khi chưa lưu cấu hình trong Admin. |
| `NewsTranslation__Database` | `App_Data/news-translations.db` | Đường dẫn SQLite tính từ thư mục chạy API. Cần cấp quyền ghi và lưu thư mục này trên ổ đĩa bền vững. |

Xác nhận quyền lưu, dịch và gửi nội dung tới nhà cung cấp trước khi sử dụng với nguồn tin.
GTX là endpoint không chính thức. Việc rà soát dùng hạn mức của dịch vụ AI đã cấu hình.
Khi bấm dịch thủ công, hàng đợi cũng lưu văn bản các đoạn của bài để kiểm tra phiên bản.
Dữ liệu hết hạn sau 24 giờ tính từ lúc tạo hoặc đồng bộ lại. Worker dọn bản ghi hết hạn mỗi 5 phút.
Chỉ những tiến trình dùng chung tệp SQLite trên cùng máy mới dùng chung khóa xử lý.

Trong Admin → Cấu hình AI & Quota → Tạo nội dung & Học liệu, mục **Rà soát bản dịch tin tức** dùng khóa `news_translation_review`. Mỗi nhóm tối đa 8 đoạn lấy cấu hình mới nhất. Mặc định thử Gemma 31B, Gemma 26B rồi Gemini 3.1 Flash Lite. Thời gian chờ mỗi lần là 30 giây, tổng tối đa 110 giây. Lỗi xác thực 401/403 dừng nhóm. Khi hết lựa chọn, bản nháp được giữ để thử lại.

Thống kê đếm lượt gọi hoàn tất theo model trong ngày UTC+7. Một lượt hợp lệ phải qua kiểm tra phản hồi và ID. Lượt gọi được lưu 30 ngày trong SQLite, độc lập với hạn mức do Google công bố.

## Lưu bài và thời hạn

- SQLite trong cùng tệp lưu nội dung bài ở bảng `Articles`, thứ tự danh sách ở `FeedEntries` và bản dịch, hàng đợi, hạn dùng ở `Documents`. Khi nâng cấp, các bản dịch cũ được giữ lại. Nội dung HTML đầy đủ được bổ sung khi đồng bộ lại.
- Danh sách được dùng trong 25 phút. Nếu dịch vụ nguồn lỗi hoặc hết hạn mức, API có thể trả danh sách cũ với các bài còn hạn. Bộ nhớ đệm chỉ giữ tối đa 150 bài và kiểm tra phiên bản, hạn dùng trong SQLite mỗi lần đọc.
- Lần tải thành công từ nguồn gia hạn bài thêm 24 giờ. Đọc từ SQLite, RAM hay dịch không gia hạn. Bài rời chuyên mục không còn trong danh sách mới nhưng có thể còn ở chuyên mục khác.
- Sau hạn dùng, truy vấn bỏ qua bài ngay cả khi chưa dọn ổ đĩa. Khi dọn, khóa ngoại tự xóa bài và mục danh sách cùng bản ghi dịch. Kết quả đang xử lý chỉ được ghi nếu bản ghi còn hạn, cùng phiên bản và cùng lần tạo.

## Luồng xử lý

- POST `/api/news/translate` yêu cầu đăng nhập. Truyền `articleId`, `paragraphIndex` bắt đầu từ 1 và `text`. Server đối chiếu nội dung bài đang có trong bộ nhớ.
- Nếu nhận 202, dùng GET `/api/news/translate/status` với `articleId`, `paragraphIndex`, `version` từ phản hồi. Giao diện kiểm tra mỗi 2 giây trong khoảng 30 giây. Trạng thái `stale` yêu cầu tải lại bài.
- Một worker GTX xử lý tối đa 10 đoạn và 2.000 ký tự mỗi lượt. Nếu ID bị mất hoặc đảo thứ tự, worker thử lại từng đoạn. Khi gặp HTTP 429, worker chờ ít nhất 60 giây và tôn trọng Retry-After.
- Bản dịch nháp đọc được ngay trong lúc AI rà soát. Mở lại đoạn để lấy bản sửa. Bài dài được chia nhóm, kèm tiêu đề và các đoạn lân cận.
- Khi một tiến trình ngừng giữa chừng, khóa GTX hết hạn sau 45 giây và khóa AI sau 150 giây. Nếu nhà cung cấp đã nhận request trước khi worker dừng, một lần thử lại có thể gọi lại nhà cung cấp.
