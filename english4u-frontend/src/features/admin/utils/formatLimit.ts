export function formatLimit(value?: number | null) {
    return value == null ? '—' : value === -1 ? 'Không giới hạn' : value.toLocaleString('vi-VN');
}
