import { useState } from 'react';
import { Button, Checkbox, Drawer, message } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi } from '@/apis/handleApi';
import { ApiRouters } from '@/constants/api-routes';

type Addition = { id: number; word: string; meaning: string; imageUrl?: string };
const base = ApiRouters.FLASHCARD.LIBRARY;

export function DeckUpdates({ deckId }: { deckId: string }) {
    const client = useQueryClient();
    const [selected, select] = useState<number[]>();
    const pending = useQuery({
        queryKey: ['flashcards', 'pending', localStorage.getItem('userId')],
        queryFn: () => callApi<Record<string, Addition[]>>(base + '/pending', undefined, 'get'),
        staleTime: 15000,
    });
    const words = pending.data?.[deckId] ?? [];
    const all = words.map(w => w.id);
    const sync = useMutation({
        mutationFn: (ids: number[]) => callApi<{ count: number }>(base + '/sync/' + deckId, ids, 'post'),
        onSuccess: async result => {
            select(undefined);
            message.success('Đã thêm ' + result.count + ' từ vào bộ thẻ');
            await client.invalidateQueries({ queryKey: ['flashcards'] });
        },
        onError: () => message.error('Chưa thể đồng bộ. Hãy thử lại.'),
    });
    if (pending.isError) return <Button type="link" onClick={() => pending.refetch()}>Kiểm tra lại từ mới</Button>;
    if (!words.length) return null;
    return <>
        <div className="my-2 flex flex-wrap items-center gap-2 rounded-xl bg-blue-50 p-2">
            <Button size="small" type="link" onClick={() => select(all)}>Xem {words.length} từ mới</Button>
            <Button size="small" loading={sync.isPending} onClick={() => sync.mutate(all)}>Đồng bộ tất cả</Button>
        </div>
        <Drawer title="Từ mới từ thư viện" open={!!selected} onClose={() => select(undefined)}
            footer={<div className="flex justify-end gap-2">
                <Button onClick={() => select(undefined)}>Để sau</Button>
                <Button type="primary" loading={sync.isPending} disabled={!selected?.length}
                    onClick={() => sync.mutate(selected ?? [])}>Đồng bộ {selected?.length} từ</Button>
            </div>}>
            <Checkbox checked={selected?.length === words.length} indeterminate={!!selected?.length && selected.length < words.length}
                onChange={e => select(e.target.checked ? all : [])}>Chọn tất cả</Checkbox>
            {words.map(w => <div className="border-b border-slate-100 py-3" key={w.id}>
                <Checkbox checked={selected?.includes(w.id)} onChange={e => select(e.target.checked ?
                    [...selected ?? [], w.id] : selected?.filter(id => id !== w.id))}>
                    <span className="inline-flex items-center gap-3 align-middle">
                        {w.imageUrl && <img src={w.imageUrl} width={40} alt="" loading="lazy" />}
                        <span><strong>{w.word}</strong><br />{w.meaning}</span>
                    </span>
                </Checkbox>
            </div>)}
        </Drawer>
    </>;
}
