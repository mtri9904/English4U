import './vocabulary.css';
import { AppPagination, createTablePagination } from '@/components/AppPagination';
import { ReadOutlined, AppstoreOutlined, CheckCircleOutlined, FormOutlined, ImportOutlined, EditOutlined, ClearOutlined, PictureOutlined } from '@ant-design/icons';
import { Empty } from 'antd';
import { useState, useEffect, useRef } from 'react';
import { Button, Drawer, Form, Input, InputNumber, Select, Switch, Table, Tabs, Tag, message, Spin } from 'antd';
import { CheckOutlined, LinkOutlined, MessageOutlined, UploadOutlined, PlusOutlined, SearchOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi } from '@/apis/handleApi';
import { ApiRouters } from '@/constants/api-routes';
import { uploadToCloudinary } from '@/shared/lib/cloudinary';
import { flashcardService } from '../services/flashcard.service';

type Row = {
    id: number; hidden: boolean; imageUrl?: string; imageSource?: string;
    name?: string; sortOrder?: number; topicId?: number; word?: string; meaning?: string;
    phonetic?: string; partOfSpeech?: string; level?: string; definitionEn?: string;
    phrase?: string; translation?: string; exampleSentence?: string; exampleSentenceVi?: string;
};
const base = ApiRouters.FLASHCARD.LIBRARY;
const normalize = (s = '') => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();

async function compress(file: File) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.84));
    if (!blob) throw new Error();
    return new File([blob], 'vocabulary.webp', { type: blob.type });
}

const levels = ['A1','A2','B1','B2','C1','C2'];
const fields = { phonetic:'IPA', definitionEn:'định nghĩa', partOfSpeech:'loại từ', level:'trình độ',
    phrase:'cụm từ', translation:'dịch cụm từ', exampleSentence:'ví dụ', exampleSentenceVi:'dịch ví dụ', imageUrl:'ảnh' };
function missing(row: Row) {
    return (Object.keys(fields) as (keyof typeof fields)[]).filter(k => !row[k]?.trim()).map(k => fields[k]);
}

export function VocabularyPage() {
    const client = useQueryClient();
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [tab, setTab] = useState('words');
    const [level, setLevel] = useState<string>();
    const [status, setStatus] = useState<string>();
    const [detail, inspect] = useState<Row>();
    const topicsMode = tab === 'topics';
    const [filter, setFilter] = useState<number>();
    const [search, setSearch] = useState('');
    const [editing, edit] = useState<Row>();
    const [batch, setBatch] = useState('');
    const [file, setFile] = useState<File>();
    const [preparing, setPreparing] = useState(false);
    const [preview, setPreview] = useState('');
    const [form] = Form.useForm<Row>();
    const url = Form.useWatch('imageUrl', form);
    const picker = useRef<HTMLInputElement>(null);
    const [failedSrc, setFailedSrc] = useState('');
    const imageSrc = preview || (url?.startsWith('https://') ? url : '');
    const catalog = useQuery({ queryKey: ['admin-vocabulary'],
        queryFn: () => callApi<{ words: Row[]; topics: Row[] }>(base + '/admin') });
    const { words = [], topics = [] } = catalog.data ?? {};
    const names = new Map(topics.map(t => [t.id, t.name]));
    const options = topics.map(t => ({ value: t.id, label: t.name }));
    const counts = new Map<number, number>();
    for (const w of words) counts.set(w.topicId!, (counts.get(w.topicId!) ?? 0) + 1);
    const hidden = new Set(topics.filter(t => t.hidden).map(t => t.id));
    const isHidden = (r:Row) => r.hidden || hidden.has(r.topicId!);
    const panel = useRef<HTMLElement>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        if (!panel.current) return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(panel.current);
        return () => observer.disconnect();
    }, [catalog.isSuccess]);
    const visible = (topicsMode ? topics : words).filter(r =>
        (topicsMode || !filter || r.topicId === filter) &&
        (!level || r.level === level) &&
        (!status || (status === 'missing' ? missing(r).length > 0 : isHidden(r) === (status === 'hidden'))) &&
        normalize([r.name, r.word, r.meaning, r.phrase, r.translation].join(' ')).includes(normalize(search)));

    function open(row?: Row) {
        const data = row ?? { id: 0, topicId: filter, sortOrder: topics.length, hidden: false };
        form.resetFields();
        form.setFieldsValue(data);
        setFile(undefined);
        setPreview('');
        setFailedSrc('');
        edit(data);
    }
    const save = useMutation({
        mutationFn: async (rows: Row[]) => {
            if (file && editing) {
                rows[0].imageUrl = await uploadToCloudinary(file, 'image', 'vocabulary');
                rows[0].imageSource = 'upload';
            }
            return callApi(base + (topicsMode ? '/topics' : '/words'), topicsMode ? rows[0] : rows, 'post');
        },
        onSuccess: async () => {
            edit(undefined);
            setFile(undefined);
            setBatch('');
            setPage(1);
            message.success('Đã lưu vào thư viện');
            await Promise.all(['admin-vocabulary','flashcard-library','flashcards'].map(key =>
                client.invalidateQueries({ queryKey: [key] })));
        },
        onError: () => message.error('Chưa lưu được. Hãy kiểm tra dữ liệu trùng và ảnh minh họa.'),
    });
    const ai = useMutation({
        mutationFn: async () => {
            const { word } = await form.validateFields(['word']);
            return flashcardService.enrichWord(word!);
        },
        onSuccess: r => {
            const fields = { phonetic:r.phonetic, meaning:r.meaningVi, definitionEn:r.definitionEn,
                partOfSpeech:r.partOfSpeech, phrase:r.collocations, exampleSentence:r.exampleSentence,
                exampleSentenceVi:r.exampleSentenceVi };
            for (const [key,value] of Object.entries(fields)) if (!form.getFieldValue(key)) form.setFieldValue(key,value);
        },
        onError: () => message.error('Nhập từ tiếng Anh rồi thử lại.'),
    });

    if (catalog.isLoading) return <Spin aria-label="Đang tải thư viện" />;
    if (catalog.isError) return <Button onClick={() => catalog.refetch()}>Tải lại thư viện</Button>;
    const imports = batch.trim() ? batch.trim().split(/\r?\n/).map((line,i) => {
        const [word, meaning, phonetic, exampleSentence, exampleSentenceVi, imageUrl] = line.split('\t').map(s => s.trim());
        return { id:0, key:i, topicId:filter, word, meaning, phonetic, exampleSentence, exampleSentenceVi,
            imageUrl, imageSource:imageUrl ? 'url' : undefined, hidden:true };
    }) : [];
    const total = tab === 'import' ? imports.length : visible.length;
    const current = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
    const pagination = {
        variant: 'admin' as const, current, pageSize, total,
        entityLabel: topicsMode ? 'chủ đề' : tab === 'import' ? 'dòng' : 'thẻ',
        onChange: (next: number, size: number) => {
            setPage(size === pageSize ? next : 1);
            setPageSize(size);
            panel.current?.scrollIntoView({ block: 'start' });
        },
    };
    const seen = new Set(words.filter(w => w.topicId === filter).map(w => normalize(w.word)));
    const invalid = imports.some(r => {
        const key = normalize(r.word);
        if (!key || !r.meaning || seen.has(key) || (r.imageUrl && !r.imageUrl.startsWith('https://'))) return true;
        seen.add(key);
        return false;
    });
    const topicSelect = <Select className="w-full sm:max-w-64" allowClear showSearch optionFilterProp="label"
        placeholder="Chọn chủ đề" options={options} value={filter} onChange={value => { setFilter(value); setPage(1); }} />;
    const publicCount = words.filter(w => !isHidden(w)).length;
    const missingCount = words.filter(w => missing(w).length).length;
    const reset = () => { setPage(1); setSearch(''); setFilter(undefined); setLevel(undefined); setStatus(undefined); };
    const chooseTab = (key: string) => { setTab(key); reset(); };
    const state = (r: Row) => isHidden(r) ? <Tag>Đã ẩn</Tag> : <Tag color="green">Công khai</Tag>;
    const thumbnail = (r: Row) => <span className="voc-art">{r.imageUrl
        ? <img alt="" referrerPolicy="no-referrer" loading="lazy" src={r.imageUrl} />
        : <PictureOutlined />}</span>;
    return <main className="voc-admin">
        <header>
            <div className="voc-banner">
                <div><h1>Thư viện từ vựng</h1><p>Quản lý thẻ và chủ đề học viên có thể thêm vào bộ thẻ.</p></div>
                <svg viewBox="0 0 205 132" aria-hidden="true">
                    <circle cx="102" cy="92" r="88" fill="#2558aa"/>
                    <g transform="rotate(-14 100 75)">
                        <rect x="36" y="22" width="84" height="110" rx="10" fill="#62d8c2"/>
                        <path d="M52 42h32M52 54h26" stroke="#0f6982" strokeWidth="5" strokeLinecap="round"/>
                    </g>
                    <g transform="rotate(10 120 80)">
                        <rect x="76" y="15" width="91" height="120" rx="10" fill="#fff"/>
                        <path d="M98 97h47M98 109h32" stroke="#a5c6fc" strokeWidth="6" strokeLinecap="round"/>
                        <text x="92" y="75" fill="#17448d" fontSize="43" fontWeight="bold">Aa</text>
                        <path d="M131 15h19v26l-9-6-10 6z" fill="#ffb83e"/>
                    </g>
                </svg>
                {tab !== 'import' && <Button size="large" icon={<PlusOutlined />} onClick={() => open()}>
                    {topicsMode ? 'Thêm chủ đề' : 'Thêm từ'}</Button>}
            </div>
            <div className="voc-stats">
                {[
                    { title:'Tổng số thẻ', value:words.length, icon:<ReadOutlined /> },
                    { title:'Chủ đề', value:topics.length, icon:<AppstoreOutlined />, target:'topics' },
                    { title:'Đang công khai', value:publicCount, icon:<CheckCircleOutlined />, mode:'public' },
                    { title:'Thiếu dữ liệu', value:missingCount, icon:<FormOutlined />, mode:'missing' },
                ].map(x => <button key={x.title} onClick={() => { chooseTab(x.target ?? 'words'); setStatus(x.mode); }}>
                    {x.icon}<span>{x.title}<strong>{x.value.toLocaleString('vi')}</strong></span>
                </button>)}
            </div>
        </header>
        <section ref={panel} className="voc-panel">
            <Tabs activeKey={tab} onChange={chooseTab}
                items={[{key:'words',label:'Từ vựng',icon:<ReadOutlined />},{key:'topics',label:'Chủ đề',icon:<AppstoreOutlined />},{key:'import',label:'Nhập nhiều từ',icon:<ImportOutlined />}]} />
            {tab === 'import' ? <div className="grid gap-4">
                {topicSelect}
                <p>Sao chép tối đa 500 dòng từ Excel, mỗi cột cách nhau bằng phím Tab. Hai cột đầu bắt buộc. Các từ nhập vào sẽ ở trạng thái ẩn để bạn kiểm tra.</p>
                <Input.TextArea value={batch} rows={6} onChange={e => { setBatch(e.target.value); setPage(1); }}
                    placeholder="Từ tiếng Anh · Nghĩa · IPA · Ví dụ · Dịch ví dụ · URL ảnh" />
                {invalid && <p role="alert">Kiểm tra dòng thiếu từ, thiếu nghĩa, trùng từ hoặc URL ảnh chưa dùng HTTPS.</p>}
                <Table dataSource={imports} pagination={createTablePagination(pagination)} tableLayout="fixed" size="small" columns={[{title:'Từ',dataIndex:'word'},{title:'Nghĩa',dataIndex:'meaning'},{title:'Ví dụ',dataIndex:'exampleSentence'}]} />
                <Button type="primary" disabled={!filter || invalid || !imports.length || imports.length > 500}
                    loading={save.isPending} onClick={() => save.mutate(imports)}>Nhập {imports.length} từ</Button>
            </div> : <>
                <div className="voc-filters">
                    <Input allowClear prefix={<SearchOutlined />} placeholder={topicsMode ? 'Tìm chủ đề' : 'Tìm từ, nghĩa hoặc cụm từ'}
                        value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
                    {!topicsMode && topicSelect}
                    {!topicsMode && <Select allowClear placeholder="Trình độ" value={level} onChange={value => { setLevel(value); setPage(1); }}
                        options={levels.map(value => ({value}))} />}
                    <Select allowClear placeholder="Trạng thái" value={status} onChange={value => { setStatus(value); setPage(1); }}
                        options={[{value:'public',label:'Công khai'},{value:'hidden',label:'Đã ẩn'},
                            ...topicsMode ? [] : [{value:'missing',label:'Thiếu dữ liệu'}]]} />
                    <Button icon={<ClearOutlined />} onClick={reset}>Xóa lọc</Button>
                </div>
                <div className="voc-meta"><strong>{visible.length.toLocaleString('vi')} {topicsMode ? 'chủ đề' : 'thẻ'}</strong>
                    {!topicsMode && <span>Trình độ gợi ý theo CEFR</span>}</div>
                {!visible.length ? <Empty description="Không tìm thấy kết quả"><Button onClick={reset}>Xóa bộ lọc</Button></Empty>
                : topicsMode ? <><div className="voc-topics">{visible.slice((current - 1) * pageSize, current * pageSize).map(r => <article key={r.id}>
                    {thumbnail(r)}
                    <button onClick={() => { chooseTab('words'); setFilter(r.id); }}>
                        <strong>{r.name}</strong><span>{counts.get(r.id) ?? 0} thẻ · {r.hidden ? 'Đã ẩn' : 'Công khai'}</span>
                    </button>
                    <Button type="text" aria-label={'Sửa ' + r.name} icon={<EditOutlined />} onClick={() => open(r)} />
                </article>)}</div>
                <AppPagination {...pagination} /></> :
                <Table<Row> rowKey="id" dataSource={visible} tableLayout="fixed"
                    pagination={createTablePagination(pagination)}
                    columns={[
                        { title:'Từ vựng', render: (_,r) => <div className="voc-word">
                            {thumbnail(r)}
                            <div><button onClick={() => inspect(r)}>{r.word}</button>
                            <div>{r.meaning}</div>
                            <small>{[r.phonetic,r.partOfSpeech].filter(Boolean).join(' · ')}</small>
                            {width < 690 && <div className="voc-mobile">{names.get(r.topicId!)} · {r.level} {state(r)}</div>}
                            {!!missing(r).length && <small className="voc-warning">Thiếu {missing(r).join(', ')}</small>}</div></div> },
                        { title:'Chủ đề', width:'19%', hidden:width < 690, render: (_,r) => names.get(r.topicId!) },
                        { title:'Cụm từ', width:'23%', hidden:width < 935, render: (_,r) => <>{r.phrase}<div className="text-slate-500">{r.translation}</div></> },
                        { title:'Trình độ', width:94, hidden:width < 690, render: (_,r) => r.level && <Tag color={r.level.startsWith('A') ? 'cyan' : r.level.startsWith('B') ? 'blue' : 'purple'}>{r.level}</Tag> },
                        { title:'Hiển thị', width:118, hidden:width < 690, render: (_,r) => state(r) },
                        { title:'', width:64, render: (_,r) => <Button aria-label={'Sửa ' + r.word} icon={<EditOutlined />} onClick={() => open(r)} /> }
                    ]} />}
            </>}
        </section>
        <Drawer zIndex={1010} rootClassName="voc-drawer" title={<span className="voc-heading"><ReadOutlined /> Xem nhanh thẻ</span>}
            width={520} open={!!detail} onClose={() => inspect(undefined)}
            footer={<Button block size="large" type="primary" icon={<EditOutlined />}
                onClick={() => { open(detail); inspect(undefined); }}>Chỉnh sửa thẻ</Button>}>
            {detail && <div className="voc-detail">
                <div className="voc-cover">
                    <div className="voc-context"><span>{names.get(detail.topicId!)}</span>{state(detail)}</div>
                    {thumbnail(detail)}
                    <h2 lang="en">{detail.word}</h2>
                    <div className="voc-pronunciation">{detail.phonetic}
                        {detail.partOfSpeech && <Tag>{detail.partOfSpeech}</Tag>}
                        {detail.level && <Tag color="blue">{detail.level}</Tag>}
                    </div>
                    <strong>{detail.meaning}</strong>
                </div>
                <section><h3><ReadOutlined /> Định nghĩa tiếng Anh</h3>
                    <p lang="en">{detail.definitionEn || 'Chưa có định nghĩa'}</p>
                </section>
                <section><h3><LinkOutlined /> Cụm từ</h3>
                    <p lang="en">{detail.phrase || 'Chưa có cụm từ'}</p>
                    {detail.translation && <p>{detail.translation}</p>}
                </section>
                <section><h3><MessageOutlined /> Ví dụ</h3>
                    <blockquote><p lang="en">{detail.exampleSentence || 'Chưa có ví dụ'}</p>
                        {detail.exampleSentenceVi && <p>{detail.exampleSentenceVi}</p>}
                    </blockquote>
                </section>
            </div>}
        </Drawer>
        <Drawer zIndex={1010} rootClassName="voc-drawer" width={topicsMode ? 540 : 660}
            title={<span className="voc-heading">{topicsMode ? <AppstoreOutlined /> : <FormOutlined />}
                {(editing?.id ? 'Chỉnh sửa ' : 'Thêm ') + (topicsMode ? 'chủ đề' : 'từ vựng')}
            </span>}
            open={!!editing} forceRender onClose={() => !preparing && !ai.isPending && !save.isPending && edit(undefined)}
            footer={<div className="flex justify-end gap-3">
                <Button size="large" disabled={preparing || ai.isPending || save.isPending} onClick={() => edit(undefined)}>Hủy</Button>
                <Button size="large" type="primary" icon={<CheckOutlined />} disabled={preparing || ai.isPending}
                    loading={save.isPending} onClick={() => form.submit()}>Lưu thay đổi</Button>
            </div>}>
            <Form className="voc-editor" form={form} layout="vertical" scrollToFirstError={{block:'center'}}
                validateMessages={{required:'Vui lòng nhập ${label}', whitespace:'Vui lòng nhập ${label}'}}
                disabled={save.isPending} onFinish={values => {
                    if (preparing || ai.isPending || save.isPending) return;
                    const data = { ...editing!, ...values };
                    if (data.imageUrl !== editing?.imageUrl) data.imageSource = data.imageUrl ? 'url' : undefined;
                    save.mutate([data]);
                }}>
                {topicsMode ? <section>
                    <h3><AppstoreOutlined /> Thông tin chủ đề</h3>
                    <div className="voc-topic-fields">
                        <Form.Item name="name" label="Tên chủ đề" rules={[{required:true, whitespace:true}]}>
                            <Input placeholder="Ví dụ: Du lịch" maxLength={120} />
                        </Form.Item>
                        <Form.Item name="sortOrder" label="Thứ tự"><InputNumber min={0} precision={0} /></Form.Item>
                    </div>
                </section> : <>
                    <section>
                        <h3><ReadOutlined /> Thông tin từ vựng</h3>
                        <div className="voc-pair">
                            <Form.Item name="word" label="Từ hoặc cụm từ tiếng Anh" rules={[{required:true, whitespace:true}]}>
                                <Input maxLength={180} placeholder="Ví dụ: apple" disabled={ai.isPending} />
                            </Form.Item>
                            <Form.Item name="topicId" label="Chủ đề" rules={[{required:true, message:'Vui lòng chọn chủ đề'}]}>
                                <Select placeholder="Chọn chủ đề" showSearch optionFilterProp="label" options={options} disabled={!!editing?.id} />
                            </Form.Item>
                        </div>
                        <div className="voc-assist">
                            <Button icon={<ThunderboltOutlined />} loading={ai.isPending} onClick={() => ai.mutate()}>Điền bằng AI</Button>
                            <span>AI chỉ bổ sung các ô còn trống. Hãy kiểm tra trước khi lưu.</span>
                        </div>
                        <Form.Item name="meaning" label="Nghĩa tiếng Việt" rules={[{required:true, whitespace:true}]}>
                            <Input maxLength={1000} placeholder="Ví dụ: quả táo" />
                        </Form.Item>
                        <div className="voc-language">
                            <Form.Item name="phonetic" label="Phiên âm IPA"><Input placeholder="/ˈæp.əl/" /></Form.Item>
                            <Form.Item name="partOfSpeech" label="Loại từ"><Input placeholder="noun" /></Form.Item>
                            <Form.Item name="level" label="Trình độ"><Select placeholder="CEFR" allowClear options={levels.map(value => ({value}))} /></Form.Item>
                        </div>
                    </section>
                    <section>
                        <h3><MessageOutlined /> Nội dung học</h3>
                        <Form.Item name="definitionEn" label="Định nghĩa tiếng Anh"><Input.TextArea autoSize={{minRows:2,maxRows:6}} /></Form.Item>
                        <div className="voc-pair">
                            <Form.Item name="phrase" label="Cụm từ"><Input placeholder="a red apple" /></Form.Item>
                            <Form.Item name="translation" label="Nghĩa cụm từ"><Input placeholder="một quả táo đỏ" /></Form.Item>
                            <Form.Item name="exampleSentence" label="Ví dụ tiếng Anh"><Input.TextArea autoSize={{minRows:3,maxRows:8}} /></Form.Item>
                            <Form.Item name="exampleSentenceVi" label="Dịch ví dụ"><Input.TextArea autoSize={{minRows:3,maxRows:8}} /></Form.Item>
                        </div>
                    </section>
                </>}
                <section>
                    <h3><PictureOutlined /> {topicsMode ? 'Ảnh đại diện chủ đề' : 'Ảnh minh họa'}</h3>
                    <div className="voc-media">
                        <div className="voc-preview">
                            {imageSrc && failedSrc !== imageSrc
                                ? <img alt="Xem trước ảnh" src={imageSrc} referrerPolicy="no-referrer" onError={() => setFailedSrc(imageSrc)} />
                                : <><PictureOutlined /><span>{imageSrc ? 'Lỗi tải ảnh' : 'Chưa có ảnh'}</span></>}
                        </div>
                        <div>
                            <Form.Item name="imageUrl" label="Đường dẫn ảnh" rules={[{pattern:/^https:\/\/\S+$/, message:'Nhập liên kết HTTPS.'}]}>
                                <Input prefix={<LinkOutlined />} placeholder="https://…" allowClear disabled={!!file} maxLength={2048} />
                            </Form.Item>
                            <div className="voc-file">
                                {file ? <Button disabled={preparing} onClick={() => { setFile(undefined); setPreview(''); }}>Bỏ ảnh đã chọn</Button>
                                    : <Button icon={<UploadOutlined />} loading={preparing} onClick={() => picker.current?.click()}>Chọn ảnh</Button>}
                                <span>PNG, JPEG, WebP · Tối đa 5 MB</span>
                            </div>
                            <input hidden ref={picker} type="file" aria-label="Chọn ảnh từ máy"
                                disabled={preparing || save.isPending}
                                accept="image/png,image/jpeg,image/webp" onChange={async e => {
                                    const input = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!input) return;
                                    if (input.size > 5242880 || !/^image\/(png|jpeg|webp)$/.test(input.type)) {
                                        message.error('Chọn PNG, JPEG hoặc WebP tối đa 5 MB.');
                                        return;
                                    }
                                    try {
                                        setPreparing(true);
                                        const image = await compress(input);
                                        const reader = new FileReader();
                                        reader.onloadend = () => setPreparing(false);
                                        reader.onload = () => { setFile(image); setPreview(String(reader.result)); };
                                        reader.onerror = () => message.error('Không đọc được ảnh.');
                                        reader.readAsDataURL(image);
                                    } catch { setPreparing(false); message.error('Không đọc được ảnh.'); }
                                }} />
                        </div>
                    </div>
                </section>
                <div className="voc-visibility">
                    <div><strong>Ẩn khỏi thư viện học viên</strong>
                        <p>{topicsMode ? 'Áp dụng cho tất cả thẻ trong chủ đề.' : 'Học viên đã lưu thẻ vẫn giữ được tiến độ.'}</p>
                    </div>
                    <Form.Item name="hidden" noStyle valuePropName="checked"><Switch aria-label="Ẩn khỏi thư viện học viên" /></Form.Item>
                </div>
            </Form>
        </Drawer>
    </main>;
}
