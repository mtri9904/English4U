import { LegalPage } from '../components/LegalPage'

export function TermsOfServicePage() {
    return (
        <LegalPage
            title="Điều khoản dịch vụ"
            subtitle="Terms of Service"
            intro={<p>
                Quy định sử dụng dịch vụ trên nền tảng luyện thi IELTS thông minh <strong>English4U</strong> (Website: <a href="https://www.english4you.id.vn" target="_blank" rel="noreferrer">https://www.english4you.id.vn</a>).<br />
                <span>Phiên bản áp dụng: Ngày 15 tháng 10 năm 2026</span>
            </p>}
            sections={[
                {
                    title: 'Chấp thuận các điều khoản',
                    translation: 'Acceptance of Terms',
                    content: (<>
                            <p>
                                Bằng việc truy cập, đăng ký tài khoản hoặc sử dụng bất kỳ tính năng nào trên nền tảng <strong>English4U</strong> (bao gồm cả hình thức đăng nhập bằng tài khoản Google hoặc tài khoản thông thường), bạn đồng ý tuân thủ toàn bộ các Điều khoản Dịch vụ này cùng với <a href="/privacy-policy">Chính sách Quyền riêng tư (Privacy Policy)</a> của chúng tôi.
                            </p>
                            <p>
                                Nếu bạn không đồng ý với bất kỳ phần nào của điều khoản, vui lòng ngừng sử dụng dịch vụ của English4U.
                            </p>
                    </>),
                },
                {
                    title: 'Mô tả dịch vụ',
                    translation: 'Service Description',
                    content: (<>
                            <p>English4U cung cấp hệ sinh thái học tập và luyện thi IELTS trực tuyến bao gồm:</p>
                            <ul>
                                <li>Kho đề thi thử IELTS 4 kỹ năng (Listening, Reading, Writing, Speaking) chuẩn format đề thi thực tế.</li>
                                <li>Hệ thống chấm điểm tự động và tính toán IELTS Band Score cho từng bài làm.</li>
                                <li>Công nghệ AI hỗ trợ phản hồi phát âm, chấm bài luận Writing và phân tích lỗi ngữ pháp.</li>
                                <li>Bảng thống kê và theo dõi tiến độ luyện tập cá nhân hóa.</li>
                            </ul>
                    </>),
                },
                {
                    title: 'Đăng ký tài khoản và Trách nhiệm người dùng',
                    translation: 'Account & Responsibilities',
                    content: (<>
                            <p>
                                Khi đăng ký tài khoản tại English4U (qua Google Sign-In hoặc Email):
                            </p>
                            <ul>
                                <li>Bạn cam kết cung cấp thông tin chính xác, trung thực và cập nhật khi được yêu cầu.</li>
                                <li>Bạn có trách nhiệm tự bảo mật thông tin tài khoản và mật khẩu của mình. Bạn hoàn toàn chịu trách nhiệm về mọi hoạt động diễn ra dưới tài khoản của mình.</li>
                                <li>Bạn không được phép chia sẻ tài khoản cho người khác sử dụng chung hoặc bán lại tài khoản cho bên thứ ba.</li>
                                <li>Nghiêm cấm các hành vi gian lận, phá hoại hạ tầng mạng, phát tán mã độc hoặc can thiệp trái phép vào hệ thống của English4U.</li>
                            </ul>
                    </>),
                },
                {
                    title: 'Quyền sở hữu trí tuệ',
                    translation: 'Intellectual Property',
                    content: (<>
                            <p>
                                Toàn bộ giao diện, thiết kế, mã nguồn, tài liệu hướng dẫn và nội dung đề thi thuộc quyền sở hữu của English4U hoặc các đối tác cấp phép. Người dùng chỉ được cấp quyền sử dụng cho mục đích học tập cá nhân phi thương mại. Nghiêm cấm sao chép, trích xuất dữ liệu tự động (scraping) hoặc phân phối lại nội dung khi chưa có sự cho phép bằng văn bản từ English4U.
                            </p>
                    </>),
                },
                {
                    title: 'Chấm dứt dịch vụ & Quyền xóa tài khoản',
                    translation: 'Termination & Deletion',
                    content: (<>
                            <p>
                                Bạn có quyền dừng sử dụng dịch vụ và yêu cầu xóa vĩnh viễn tài khoản cũng như dữ liệu cá nhân bất kỳ lúc nào theo hướng dẫn tại <a href="/privacy-policy">Chính sách Quyền riêng tư</a> bằng cách gửi email tới: <a href="mailto:minhtritamm@gmail.com">minhtritamm@gmail.com</a>.
                            </p>
                            <p>
                                English4U bảo lưu quyền tạm khóa hoặc chấm dứt vĩnh viễn tài khoản của người dùng nếu phát hiện vi phạm nghiêm trọng các điều khoản sử dụng hoặc có hành vi gây ảnh hưởng đến an ninh hệ thống.
                            </p>
                    </>),
                },
                {
                    title: 'Thông tin liên hệ hỗ trợ',
                    translation: 'Contact',
                    content: (<>
                            <p>Nếu bạn có bất kỳ câu hỏi hoặc thắc mắc nào liên quan đến Điều khoản Dịch vụ của English4U, xin vui lòng liên hệ:</p>
                            <div>
                                <div><strong>Nền tảng:</strong> English4U — Nền tảng luyện thi IELTS thông minh</div>
                                <div><strong>Trang web:</strong> <a href="https://www.english4you.id.vn" target="_blank" rel="noreferrer">https://www.english4you.id.vn</a></div>
                                <div><strong>Email hỗ trợ:</strong> <a href="mailto:minhtritamm@gmail.com">minhtritamm@gmail.com</a></div>
                                <div><strong>Địa chỉ:</strong> 10/80c Song Hành Xa Lộ Hà Nội, Phường Tân Phú, TP. Thủ Đức, TP. Hồ Chí Minh, Việt Nam</div>
                            </div>
                    </>),
                },
            ]}
        />
    )
}
