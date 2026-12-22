import { ArrowRightOutlined, ReadOutlined } from '@ant-design/icons'
import type { NewsItem } from '../types/news.types'

export interface NewsCardProps {
    item: NewsItem
    onSelect: (item: NewsItem) => void
    featured?: boolean
}

export function NewsCard({ item, onSelect, featured }: NewsCardProps) {
    const image = featured ? item.mainImageUrl || item.thumbnail : item.thumbnail || item.mainImageUrl
    const date = new Date(item.publishDate ?? item.pubDate ?? '')
    const Heading = featured ? 'h2' : 'h3'

    return (
        <article className={featured ? 'news-story news-lead' : 'news-story'}>
            <div className="news-photo">
                <ReadOutlined />
                {image && <img src={image} alt="" loading={featured ? 'eager' : 'lazy'}
                    onError={e => {
                        const img = e.currentTarget
                        if (item.thumbnail && img.getAttribute('src') !== item.thumbnail) img.src = item.thumbnail
                        else img.hidden = true
                    }} />}
            </div>
            <div>
                <div className="news-byline">
                    <strong>{item.category === 'all' ? 'The Guardian' : item.categoryLabel}</strong>
                    {Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{date.toLocaleDateString('vi-VN')}</time>}
                    {item.readingTime > 0 && <span>{item.readingTime} phút đọc</span>}
                </div>
                <Heading><button lang="en" onClick={() => onSelect(item)}>{item.title}</button></Heading>
                <p lang="en">{item.description}</p>
                {featured && <span className="news-read">Đọc bài <ArrowRightOutlined /></span>}
            </div>
        </article>
    )
}
