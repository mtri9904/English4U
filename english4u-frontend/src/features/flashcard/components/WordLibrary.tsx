import { LoadMore } from '../../../components/LoadMore';
import { useMemo, useState } from 'react';
import { TopicStrip } from './TopicStrip';
import { Button, Input, Select, Spin, message } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { flashcardService } from '../services/flashcard.service';
import { flashcardQueryKeys } from '../hooks/useFlashcardQueries';
import { SearchOutlined } from '@ant-design/icons';

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
const size = 24;

export function WordLibrary() {
    const navigate = useNavigate();
    const client = useQueryClient();
    const library = useQuery({ queryKey: ['flashcard-library'], queryFn: flashcardService.library });
    const entries = library.data ?? [];
    const topics = useMemo(() => {
        const groups = new Map<string, { name: string; count: number; image?: string }>();
        for (const item of library.data ?? []) {
            const group = groups.get(item.topic) ?? { name: item.topic, count: 0 };
            group.count++;
            if (!group.image) group.image = item.topicImage || item.imageUrl || undefined;
            groups.set(item.topic, group);
        }
        return [{ name: '', count: library.data?.length ?? 0 }, ...groups.values()];
    }, [library.data]);
    const study = useMutation({
        mutationFn: flashcardService.studyTopic,
        onSuccess: ({ id }) => {
            void client.invalidateQueries({ queryKey: flashcardQueryKeys.decks() });
            navigate('/app/flashcards/' + id + '/study');
        },
        onError: () => message.error('Chưa mở được bộ thẻ. Hãy thử lại.'),
    });
    const [topic, setTopic] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const chooseTopic = (value: string) => {
        setTopic(value);
        setPage(1);
    };
    const needle = normalize(query);
    const results = entries.filter(item => (!topic || item.topic === topic) &&
        [item.word, item.meaning, item.phrase ?? '', item.translation ?? ''].some(text => normalize(text).includes(needle)));

    if (library.isLoading) return <Spin aria-label="Đang tải thư viện" />;
    if (library.isError) return <Button onClick={() => library.refetch()}>Tải lại thư viện</Button>;
    return <section className="@container">
        <p className="mb-3 text-slate-600">Chọn một chủ đề để học. Lần đầu học, chủ đề sẽ được lưu vào bộ thẻ của bạn.</p>
        <div className="mb-5 flex flex-wrap items-center gap-3">
            <Input size="large" prefix={<SearchOutlined />} allowClear aria-label="Tìm từ và cụm từ"
                placeholder="Tìm bằng tiếng Anh hoặc tiếng Việt" style={{ flex: '1 1 280px', minWidth: 0 }}
                value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
            <Select showSearch filterOption={(input, option) => normalize(option?.label ?? '').includes(normalize(input))}
                size="large" aria-label="Chọn chủ đề" style={{ flex: '0 1 240px', maxWidth: '100%' }}
                value={topic} onChange={chooseTopic}
                options={topics.map(({ name }) => ({ value: name, label: name || 'Tất cả chủ đề (' + (topics.length - 1) + ')' }))} />
            <Button size="large" type="primary" disabled={!topic} loading={study.isPending}
                onClick={() => study.mutate(topic)}>Học chủ đề{topic && ' (' + entries.filter(x => x.topic === topic).length + ' thẻ)'}</Button>
        </div>
        <TopicStrip topics={topics} value={topic} onChange={chooseTopic} />
        <p role="status" className="mb-4 text-sm text-slate-600">
            {results.length ? results.length.toLocaleString('vi-VN') + ' thẻ' : 'Chưa tìm thấy từ phù hợp. Hãy thử từ khác hoặc chọn tất cả chủ đề.'}
        </p>
        <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
            {results.slice(0, page * size).map(item =>
                <article key={item.id} style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 216px' }} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#dae5f3] bg-[#eff6ff]">
                    <div className="flex grow items-center gap-4 p-4">
                        {item.imageUrl && <img src={item.imageUrl} width={76} height={76} alt={item.meaning} loading="lazy" className="h-20 w-1/3 max-w-20 shrink-0 object-contain" />}
                        <div className="min-w-0">
                            <p title={item.topic} className="truncate text-xs font-semibold text-blue-700">{item.topic}</p>
                            <h3 title={item.word} className="my-1 truncate text-xl font-bold text-[#102448]">{item.word}</h3>
                            {item.phonetic && <p title={item.phonetic} className="mb-1 truncate text-sm text-blue-800" lang="en-US" aria-label={'Phiên âm Mỹ ' + item.phonetic}>{item.phonetic}</p>}
                            <p title={item.meaning} className="truncate text-slate-700">{item.meaning}</p>
                        </div>
                    </div>
                    {item.phrase && <div className="bg-white p-4">
                        <p title={item.phrase} className="truncate font-semibold text-[#102448]" lang="en">{item.phrase}</p>
                        <p title={item.translation ?? undefined} className="mt-1 truncate text-slate-600">{item.translation}</p>
                    </div>}
                </article>)}
        </div>
        <div className="flex justify-center">
            <LoadMore auto rootMargin="400px 0px" hasMore={page * size < results.length}
                loading={false} failed={false} loadingText="Đang tải thêm thẻ" errorText="Chưa tải được thẻ"
                onLoad={async () => setPage(page + 1)} />
        </div>
        <p className="mt-6 text-center text-xs text-slate-600">
            Nghĩa từ <a href="https://github.com/omwn/omw-data/tree/main/wns/wikt">Wiktionary qua OMW</a> (đã biên tập, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</a>), WordNet và Unicode CLDR · Minh họa <a href="https://github.com/twitter/twemoji">Twemoji</a> của Twitter và cộng đồng · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
        </p>
    </section>;
}
